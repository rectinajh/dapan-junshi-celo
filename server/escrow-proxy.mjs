#!/usr/bin/env node
/**
 * DeskEscrow oracle helper (zero-deps HTTP + viem via dynamic import of scripts).
 * - GET  /config
 * - POST /settle-intent  → EIP-712 signature for settle (does not broadcast)
 * - POST /submit-settle  → sign + broadcast settle (demo; needs ORACLE_PRIVATE_KEY / PRIVATE_KEY)
 * - POST /approve        → owner approveSettlement when over limit
 *
 * Secrets stay on the host (.env). Never expose private keys to the browser.
 */
import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWalletClient, createPublicClient, http as viemHttp, encodeFunctionData } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'
import { withAttribution } from '@celo/attribution-tags'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.ESCROW_PORT || 18092)
const HOST = process.env.HOST || '127.0.0.1'
const RPC = process.env.CELO_RPC_URL || 'https://rpc.ankr.com/celo'

function loadEscrowAddress() {
  if (process.env.ESCROW_ADDRESS) return process.env.ESCROW_ADDRESS
  const p = join(root, 'docs/escrow-address.json')
  if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')).address
  return ''
}

const ESCROW = loadEscrowAddress()
const art = JSON.parse(readFileSync(join(root, 'scripts/DeskEscrow.artifact.json'), 'utf8'))
const ABI = art.abi

let key = process.env.ORACLE_PRIVATE_KEY || process.env.PRIVATE_KEY || ''
if (key && !key.startsWith('0x')) key = '0x' + key

const ORIGIN_OK = [
  /^https:\/\/www\.sanguoxiangqi\.cn$/,
  /^https:\/\/([a-z0-9-]+\.)*qmuse\.pub$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
]

function cors(req, res) {
  const origin = req.headers.origin || ''
  if (ORIGIN_OK.some((re) => re.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(obj))
}

async function readBody(req) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

function clients() {
  if (!key) throw new Error('ORACLE_PRIVATE_KEY / PRIVATE_KEY not set')
  const account = privateKeyToAccount(/** @type {`0x${string}`} */ (key))
  const publicClient = createPublicClient({ chain: celo, transport: viemHttp(RPC, { timeout: 90_000 }) })
  let walletClient = createWalletClient({
    account,
    chain: celo,
    transport: viemHttp(RPC, { timeout: 90_000 }),
  })
  const tag = process.env.ATTRIBUTION_TAG || ''
  if (tag) walletClient = walletClient.extend(withAttribution(tag))
  return { account, publicClient, walletClient }
}

async function signSettleIntent(body) {
  const { account } = clients()
  const tableId = body.tableId
  const boardHash = body.boardHash
  const winner = body.winner
  const eliminated = body.eliminated || [false, false, false]
  const reason = Number(body.reason ?? 0)
  const deadline = BigInt(body.deadline || Math.floor(Date.now() / 1000) + 3600)
  if (!ESCROW) throw new Error('ESCROW_ADDRESS missing')
  if (!tableId || !boardHash || !winner) throw new Error('tableId, boardHash, winner required')

  const signature = await account.signTypedData({
    domain: {
      name: 'DeskEscrow',
      version: '1',
      chainId: 42220,
      verifyingContract: /** @type {`0x${string}`} */ (ESCROW),
    },
    types: {
      Settle: [
        { name: 'tableId', type: 'bytes32' },
        { name: 'boardHash', type: 'bytes32' },
        { name: 'winner', type: 'address' },
        { name: 'elim0', type: 'bool' },
        { name: 'elim1', type: 'bool' },
        { name: 'elim2', type: 'bool' },
        { name: 'reason', type: 'uint8' },
        { name: 'deadline', type: 'uint256' },
      ],
    },
    primaryType: 'Settle',
    message: {
      tableId,
      boardHash,
      winner,
      elim0: !!eliminated[0],
      elim1: !!eliminated[1],
      elim2: !!eliminated[2],
      reason,
      deadline,
    },
  })

  return {
    escrow: ESCROW,
    tableId,
    boardHash,
    winner,
    eliminated: [!!eliminated[0], !!eliminated[1], !!eliminated[2]],
    reason,
    deadline: deadline.toString(),
    signature,
    oracle: account.address,
    celoscan: `https://celoscan.io/address/${ESCROW}`,
  }
}

const server = http.createServer(async (req, res) => {
  cors(req, res)
  const url = (req.url || '/').split('?')[0]
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  const base = url.replace(/^\/celo-api\/escrow/, '').replace(/^\/escrow/, '') || '/'

  if (req.method === 'GET' && (base === '/config' || base === '/')) {
    return send(res, 200, {
      chainId: 42220,
      escrow: ESCROW || null,
      token: 'native-CELO',
      oracleReady: Boolean(key),
      evidence: existsSync(join(root, 'docs/escrow-evidence.json')),
    })
  }

  if (req.method !== 'POST') return send(res, 404, { error: 'not_found' })

  let body
  try {
    body = await readBody(req)
  } catch {
    return send(res, 400, { error: 'bad_json' })
  }

  try {
    if (base === '/settle-intent') {
      const intent = await signSettleIntent(body)
      return send(res, 200, { ok: true, ...intent })
    }

    if (base === '/submit-settle') {
      const intent = await signSettleIntent(body)
      const { account, publicClient, walletClient } = clients()
      const data = encodeFunctionData({
        abi: ABI,
        functionName: 'settle',
        args: [
          intent.tableId,
          intent.boardHash,
          intent.winner,
          intent.eliminated,
          intent.reason,
          BigInt(intent.deadline),
          intent.signature,
        ],
      })
      const hash = await walletClient.sendTransaction({
        to: /** @type {`0x${string}`} */ (ESCROW),
        data,
        account,
        chain: celo,
      })
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      return send(res, 200, {
        ok: receipt.status === 'success',
        txHash: hash,
        status: receipt.status,
        intent,
        celoscan: `https://celoscan.io/tx/${hash}`,
      })
    }

    if (base === '/approve') {
      const tableId = body.tableId
      if (!tableId) return send(res, 400, { error: 'tableId required' })
      const { account, publicClient, walletClient } = clients()
      const data = encodeFunctionData({ abi: ABI, functionName: 'approveSettlement', args: [tableId] })
      const hash = await walletClient.sendTransaction({
        to: /** @type {`0x${string}`} */ (ESCROW),
        data,
        account,
        chain: celo,
      })
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      return send(res, 200, {
        ok: receipt.status === 'success',
        txHash: hash,
        celoscan: `https://celoscan.io/tx/${hash}`,
      })
    }

    return send(res, 404, { error: 'not_found' })
  } catch (e) {
    return send(res, 500, { error: e instanceof Error ? e.message : String(e) })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`[escrow-proxy] ${HOST}:${PORT} escrow=${ESCROW || '(unset)'} oracle=${Boolean(key)}`)
})
