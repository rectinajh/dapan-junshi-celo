#!/usr/bin/env node
/**
 * Altana on Celo mainnet: create Smart Agentic Wallet → grantSession → revokeSession.
 * Reads PRIVATE_KEY / ATTRIBUTION_TAG from env (.env). Never prints the private key.
 *
 *   set -a && source .env && set +a
 *   CELO_RPC_URL=https://rpc.ankr.com/celo node scripts/altana-grant-revoke.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generatePrivateKey } from 'viem/accounts'
import { createClient, CELO, signerFromPrivateKey, serializeSession } from '@altananetwork/sdk'
import { createWalletClient, createPublicClient, http, parseEther, formatEther } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'
import { withAttribution } from '@celo/attribution-tags'
import { pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const USDT = /** @type {`0x${string}`} */ (
  process.env.USDT_ADDRESS || '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e'
)
const RPC = process.env.CELO_RPC_URL || 'https://rpc.ankr.com/celo'
const TAG = process.env.ATTRIBUTION_TAG || ''
const FUND_CELO = process.env.ALTANA_FUND_CELO || '0.3'
const SPEND_USDT = BigInt(process.env.ALTANA_SPEND_USDT_UNITS || '1000000') // 1 USDT (6 decimals)
const EXPIRY_DAYS = Number(process.env.ALTANA_EXPIRY_DAYS || 10)

let key = process.env.PRIVATE_KEY || ''
if (!key) {
  console.error('PRIVATE_KEY required')
  process.exit(1)
}
if (!key.startsWith('0x')) key = '0x' + key

const account = privateKeyToAccount(/** @type {`0x${string}`} */ (key))
const publicClient = createPublicClient({ chain: celo, transport: http(RPC, { timeout: 60_000 }) })
let eoaClient = createWalletClient({ account, chain: celo, transport: http(RPC, { timeout: 60_000 }) })
if (TAG) eoaClient = eoaClient.extend(withAttribution(TAG))

const appCode = (TAG || 'counselors_table').replace(/[^a-z0-9_]/gi, '_').toLowerCase().slice(0, 32)

console.log('admin EOA', account.address)
console.log('appCode', appCode)
console.log('rpc', RPC)

// CELO defaults to provisionAlso:[ETHEREUM]. That second upgrade signs an
// EIP-7702 auth with *Ethereum* nonce and overwrites the relay's stored auth
// for this EOA — then Celo grantSession fails with
// "invalid auth item nonce, expected <celoNonce>, got <ethNonce>".
// Strip provisionAlso so we only register the Celo auth (nonce must match Celo).
const celoOnly = { ...CELO, provisionAlso: [] }

const client = createClient({
  chains: [celoOnly],
  defaultChainId: 42220,
  appCode,
  agentIdentity: false, // already registered ERC-8004 #10267 outside Altana
})

const admin = signerFromPrivateKey(/** @type {`0x${string}`} */ (key))
const wallet = await client.createWallet({ signer: admin })
console.log('altanaWallet', wallet.address)

// Belt-and-suspenders: re-sign Celo upgrade auth after createWallet in case a
// prior run left an Ethereum-nonce auth on the relay for this address.
const sdkRoot = join(root, 'node_modules/@altananetwork/sdk')
const relayMod = await import(pathToFileURL(join(sdkRoot, 'dist/internal/relay.js')).href)
await relayMod.provisionAccount(relayMod.buildRelayClient(celoOnly), relayMod.planAccountProvisioning(admin))
console.log('re-provisioned Celo EIP-7702 auth (nonce must equal Celo EOA nonce)')

const eoaBal = await publicClient.getBalance({ address: account.address })
const smartBal = await publicClient.getBalance({ address: wallet.address })
console.log('eoaBalanceCELO', formatEther(eoaBal))
console.log('smartBalanceCELO', formatEther(smartBal))

const need = parseEther(FUND_CELO)
if (smartBal < need / 2n) {
  console.log('funding smart wallet with', FUND_CELO, 'CELO…')
  const fundHash = await eoaClient.sendTransaction({
    to: wallet.address,
    value: need,
    account,
    chain: celo,
  })
  console.log('fundTx', fundHash)
  await publicClient.waitForTransactionReceipt({ hash: fundHash })
  console.log('smartBalanceCELO', formatEther(await publicClient.getBalance({ address: wallet.address })))
}

const expiry = Math.floor(Date.now() / 1000) + EXPIRY_DAYS * 24 * 60 * 60
const permissions = {
  calls: [{ to: USDT }],
  spend: [{ limit: SPEND_USDT, period: /** @type {const} */ ('day'), token: USDT }],
}

const sessionKey = generatePrivateKey()
const sessionSigner = signerFromPrivateKey(sessionKey)
mkdirSync(join(root, '.altana'), { recursive: true })
writeFileSync(join(root, '.altana/session.key'), sessionKey + '\n', { mode: 0o600 })
console.log('sessionSigner persisted under .altana/session.key (gitignored)')

console.log('grantSession…', {
  spendUsdtPerDay: Number(SPEND_USDT) / 1e6,
  allowlist: [USDT],
  expiryIso: new Date(expiry * 1000).toISOString(),
})

async function withRetry(label, fn, tries = 4) {
  let last
  for (let i = 1; i <= tries; i++) {
    try {
      return await fn()
    } catch (e) {
      last = e
      const msg = e instanceof Error ? e.message : String(e)
      console.warn(`${label} attempt ${i}/${tries} failed:`, msg.slice(0, 160))
      if (i < tries) await new Promise((r) => setTimeout(r, 2500 * i))
    }
  }
  throw last
}

const session = await withRetry('grantSession', () =>
  client.grantSession({
    wallet,
    signer: admin,
    sessionSigner,
    permissions,
    expiry,
    chainId: 42220,
    agentIdentity: false,
  }),
)

console.log('grantStatus', session.status)
console.log('grantTx', session.transactionHash)
console.log('sessionPublicKey', session.publicKey)
if (session.status !== 'granted') {
  console.error('grant legs', JSON.stringify(session.legs, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2))
  process.exit(1)
}

try {
  const snap = serializeSession(session)
  writeFileSync(
    join(root, '.altana/session.json'),
    JSON.stringify(snap, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2) + '\n',
    { mode: 0o600 },
  )
} catch (e) {
  console.warn('serializeSession skipped:', e instanceof Error ? e.message : e)
}

console.log('revokeSession…')
const revoked = await withRetry('revokeSession', () =>
  client.revokeSession({
    wallet,
    signer: admin,
    session,
    chainId: 42220,
  }),
)
console.log('revokeStatus', revoked.status)
console.log('revokeTx', revoked.transactionHash)

const evidence = {
  chainId: 42220,
  adminEoa: account.address,
  altanaWallet: wallet.address,
  attributionTag: TAG || null,
  appCode,
  session: {
    spendCap: `${Number(SPEND_USDT) / 1e6} USD₮ / day`,
    allowlist: [USDT],
    expiryUnix: expiry,
    expiryIso: new Date(expiry * 1000).toISOString(),
    publicKey: session.publicKey,
    grantTx: session.transactionHash,
    grantLegs: session.legs,
  },
  revokeTx: revoked.transactionHash,
  revokeStatus: revoked.status,
  notes: 'agentIdentity:false — ERC-8004 agentId 10267 already registered separately',
}

const outPath = join(root, 'docs/altana-evidence.json')
writeFileSync(outPath, JSON.stringify(evidence, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2) + '\n')
console.log('wrote', outPath)
console.log('DONE')
console.log(
  JSON.stringify(
    {
      altanaWallet: evidence.altanaWallet,
      grantTx: evidence.session.grantTx,
      revokeTx: evidence.revokeTx,
      spendCap: evidence.session.spendCap,
      expiryIso: evidence.session.expiryIso,
    },
    null,
    2,
  ),
)
