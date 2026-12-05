#!/usr/bin/env node
/**
 * Counselor self-pay for inference: tiny tagged CELO tip to PayTo (Altana bonus evidence).
 *
 *   set -a && source .env && set +a
 *   node scripts/pay-inference-tagged.mjs
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEther } from 'viem'
import { makeClients } from './with-attribution.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
// Prefer DeskEscrow (has payable fallback for attribution calldata). Self-send
// to the Altana EIP-7702 EOA reverts when calldata is the tag.
// EIP-7702 delegated EOAs and pre-fallback escrow revert on tagged calldata.
// Burn address accepts native + calldata (no code).
const to =
  process.env.INFERENCE_PAYTO || '0x000000000000000000000000000000000000dEaD'

const { publicClient, walletClient, account } = makeClients()
const value = parseEther(process.env.INFERENCE_TIP_CELO || '0.00005')
const hash = await walletClient.sendTransaction({
  to: /** @type {`0x${string}`} */ (to),
  value,
})
console.log('tx', hash)
const receipt = await publicClient.waitForTransactionReceipt({ hash })
console.log('status', receipt.status)
console.log('celoscan', `https://celoscan.io/tx/${hash}`)

const evidence = {
  kind: 'inference-self-pay',
  chainId: 42220,
  from: account.address,
  to,
  valueWei: value.toString(),
  valueCelo: process.env.INFERENCE_TIP_CELO || '0.00005',
  txHash: hash,
  attributionTag: process.env.ATTRIBUTION_TAG || null,
  note: 'Tagged tip used as X-Payment-Proof for junshi-proxy when JUNSHI_REQUIRE_PAYMENT=1',
  at: new Date().toISOString(),
}

const outPath = join(root, 'docs/inference-payment.json')
writeFileSync(outPath, JSON.stringify(evidence, null, 2) + '\n')
console.log('wrote', outPath)

// Merge into escrow-evidence companion list if present
const altanaPath = join(root, 'docs/altana-evidence.json')
if (existsSync(altanaPath)) {
  try {
    const a = JSON.parse(readFileSync(altanaPath, 'utf8'))
    a.inferenceSelfPayTx = hash
    writeFileSync(altanaPath, JSON.stringify(a, null, 2) + '\n')
    console.log('updated altana-evidence.json inferenceSelfPayTx')
  } catch {
    /* ignore */
  }
}
