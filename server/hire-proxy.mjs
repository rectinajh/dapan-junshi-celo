#!/usr/bin/env node
/**
 * 雇佣闸门代理（零依赖）
 * - GET  /config       公开收银参数 + Self 门槛
 * - POST /verify       校验主网雇佣 tx（打标 / 转给 PayTo）
 * - POST /demo-unlock  仅当 HIRE_ALLOW_DEMO=1（不计分）
 *
 * 计分要求：Celo mainnet + Loops attribution tag；独立钱包付款。
 */
import http from 'node:http'
import { createHash, randomBytes } from 'node:crypto'

const PORT = Number(process.env.HIRE_PORT || 18091)
const HOST = process.env.HOST || '127.0.0.1'
const RPC = process.env.CELO_RPC_URL || 'https://forno.celo.org'
const PAYTO = (process.env.X402_PAYTO || '').toLowerCase()
const PRICE = process.env.HIRE_PRICE_USDT || '0.01'
const USDT = (process.env.USDT_ADDRESS || '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e').toLowerCase()
const SELF_VERIFIED = process.env.SELF_VERIFIED === '1'
const ALLOW_DEMO = process.env.HIRE_ALLOW_DEMO === '1'
const TAG = process.env.ATTRIBUTION_TAG || ''
const AGENT_ID = process.env.AGENT_ID || ''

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
  if (!raw) return {}
  return JSON.parse(raw)
}

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  const j = await r.json()
  if (j.error) throw new Error(j.error.message || 'rpc error')
  return j.result
}

/** 粗验：收据存在、to 指向 PayTo 或 USDT，且 input 含 tag（若配置了） */
async function verifyTx(txHash) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return { ok: false, error: 'bad tx hash' }
  if (!SELF_VERIFIED) return { ok: false, error: 'junshi not Self-verified; hire disabled' }
  if (!PAYTO) return { ok: false, error: 'X402_PAYTO not configured' }

  const tx = await rpc('eth_getTransactionByHash', [txHash])
  if (!tx) return { ok: false, error: 'tx not found on Celo' }
  const receipt = await rpc('eth_getTransactionReceipt', [txHash])
  if (!receipt || receipt.status !== '0x1') return { ok: false, error: 'tx not successful' }

  const to = String(tx.to || '').toLowerCase()
  const input = String(tx.input || '').toLowerCase()
  const payOk = to === PAYTO || to === USDT
  if (!payOk) return { ok: false, error: 'tx not to PayTo / USDT' }

  if (TAG) {
    // Attribution may appear as ASCII in hex dump OR as hex-encoded UTF-8 bytes
    // (Celo withAttribution appends hex of the tag string, e.g. 63656c6f5f… for "celo_…").
    const ascii = TAG.startsWith('0x') ? TAG.slice(2).toLowerCase() : TAG.toLowerCase()
    const asHex = Buffer.from(TAG.replace(/^0x/, ''), 'utf8').toString('hex').toLowerCase()
    const ok = (ascii && input.includes(ascii)) || (asHex && input.includes(asHex))
    if (!ok) {
      return { ok: false, error: 'attribution tag missing in calldata (cannot credit later)' }
    }
  }

  return { ok: true, payer: tx.from, to }
}

const server = http.createServer(async (req, res) => {
  cors(req, res)
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`)
  const path = url.pathname.replace(/\/+$/, '') || '/'

  try {
    if (req.method === 'GET' && (path === '/config' || path === '/hire/config')) {
      send(res, 200, {
        chainId: 42220,
        payTo: PAYTO || null,
        priceUsdt: PRICE,
        tipCelo: process.env.HIRE_TIP_CELO || '0.0001',
        usdt: USDT,
        selfVerified: SELF_VERIFIED,
        allowDemo: ALLOW_DEMO,
        attributionTag: TAG || null,
        attributionTagPresent: Boolean(TAG),
        agentId: AGENT_ID || null,
      })
      return
    }

    if (req.method === 'POST' && (path === '/verify' || path === '/hire/verify')) {
      const body = await readBody(req)
      const out = await verifyTx(String(body.txHash || ''))
      send(res, out.ok ? 200 : 400, out)
      return
    }

    if (req.method === 'POST' && (path === '/demo-unlock' || path === '/hire/demo-unlock')) {
      if (!ALLOW_DEMO) {
        send(res, 403, { ok: false, error: 'demo unlock disabled' })
        return
      }
      if (!SELF_VERIFIED) {
        send(res, 403, { ok: false, error: 'junshi not Self-verified' })
        return
      }
      const receipt = 'demo-' + createHash('sha256').update(randomBytes(16)).digest('hex').slice(0, 16)
      send(res, 200, { ok: true, demo: true, receipt, note: 'local only; not scored on Loops' })
      return
    }

    send(res, 404, { ok: false, error: 'not found' })
  } catch (e) {
    send(res, 500, { ok: false, error: e instanceof Error ? e.message : String(e) })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`[hire-proxy] http://${HOST}:${PORT} self=${SELF_VERIFIED} demo=${ALLOW_DEMO} payTo=${PAYTO || '(unset)'}`)
})
