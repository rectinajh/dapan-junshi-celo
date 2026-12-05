#!/usr/bin/env node
// 大盘军师 · DeepSeek 代理（零依赖）
// 前端只送局面摘要与本地算好的 3 个合法候选；模型只能选其一并写台词，Key 只在服务器。
import http from 'node:http'

const PORT = Number(process.env.PORT || 18090)
const HOST = process.env.HOST || '127.0.0.1'
const API_KEY = process.env.DEEPSEEK_API_KEY || ''
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat'
const BASE = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '')
const UPSTREAM_TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS || 3600)
const RATE_PER_MIN = Number(process.env.RATE_PER_MIN || 30)
/** When 1, require X-Payment-Proof: 0x… tagged tip hash (or INFERENCE_PAYMENT_TX allowlist). */
const REQUIRE_PAYMENT = process.env.JUNSHI_REQUIRE_PAYMENT === '1'
const PAYMENT_ALLOW = new Set(
  String(process.env.INFERENCE_PAYMENT_TX || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
)

const ORIGIN_OK = [
  /^https:\/\/([a-z0-9-]+\.)*qmuse\.pub$/,
  /^https:\/\/([a-z0-9-]+\.)*qmuse\.cn$/,
  /^https:\/\/www\.sanguoxiangqi\.cn$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
]

const hits = new Map()
function rateOk(ip) {
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000)
  if (arr.length >= RATE_PER_MIN) {
    hits.set(ip, arr)
    return false
  }
  arr.push(now)
  hits.set(ip, arr)
  return true
}
setInterval(() => {
  const now = Date.now()
  for (const [ip, arr] of hits) if (!arr.some((t) => now - t < 60_000)) hits.delete(ip)
}, 120_000).unref()

function cors(req, res) {
  const origin = req.headers.origin || ''
  if (ORIGIN_OK.some((re) => re.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Payment-Proof')
    res.setHeader('Access-Control-Max-Age', '600')
  }
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(obj))
}

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n)

function buildMessages(p) {
  const persona = clip(p.persona, 120)
  const camp = clip(p.camp, 12)
  const sys =
    `You are the war counselor for House ${camp} in three-sided chess inspired by A Song of Ice and Fire (Stark / Lannister / Targaryen). Persona: ${persona}. ` +
    `Pieces use chess letters: K king, R rook, N knight, B bishop-role, G guard, C cannon, P pawn. Taking a king eliminates that house. ` +
    `Balance of power: strike the strong; pacts expire; betrayal is expected. ` +
    `Pick exactly one candidate by index and write one English line (≤ 18 words) in character — Westerosi court tone, no rule lectures. ` +
    `Output JSON only: {"pick":index,"line":"..."}`
  const lines = [
    `Material balance: ${clip(p.power, 80)}`,
    `Stance: ${clip(p.stance, 80)}`,
    `Pacts: ${clip(p.alliances || 'none', 100)}`,
  ]
  if (p.mode === 'reply') {
    lines.push(
      `Event: ${clip(p.event, 100)}. Your decision is fixed as "${p.decision === 'accept' ? 'accept' : 'refuse'}". Write one reply line. pick=0.`,
    )
  } else if (p.mode === 'betray') {
    lines.push(`Event: ${clip(p.event, 100)}. You break the pact — write one proclamation. pick=0.`)
  } else {
    const cands = Array.isArray(p.candidates) ? p.candidates.slice(0, 3) : []
    cands.forEach((c, i) => lines.push(`Candidate ${i}: ${clip(c, 70)}`))
  }
  return [
    { role: 'system', content: sys },
    { role: 'user', content: lines.join('\n') },
  ]
}

async function callDeepSeek(payload) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages: buildMessages(payload),
        temperature: 0.9,
        max_tokens: 120,
        response_format: { type: 'json_object' },
      }),
    })
    if (!r.ok) throw new Error(`upstream ${r.status}`)
    const j = await r.json()
    const raw = j?.choices?.[0]?.message?.content || '{}'
    const out = JSON.parse(raw)
    const n = Array.isArray(payload.candidates) ? Math.min(payload.candidates.length, 3) : 1
    let pick = Number.parseInt(out.pick, 10)
    if (!Number.isFinite(pick) || pick < 0 || pick >= n) pick = 0
    const line = clip(out.line, 60)
    if (!line) throw new Error('empty line')
    return { pick, line, model: MODEL }
  } finally {
    clearTimeout(timer)
  }
}

async function readJson(req, limit = 4096) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > limit) throw new Error('too large')
    chunks.push(c)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

const server = http.createServer(async (req, res) => {
  cors(req, res)
  const url = req.url?.split('?')[0] || '/'
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }
  const healthOk = url === '/emerge-api/health' || url === '/celo-api/health' || url === '/health'
  const junshiOk = url === '/emerge-api/junshi' || url === '/celo-api/junshi' || url === '/junshi'
  if (req.method === 'GET' && healthOk) {
    return send(res, 200, { ok: true, model: MODEL, keyed: Boolean(API_KEY) })
  }
  if (req.method !== 'POST' || !junshiOk) return send(res, 404, { error: 'not_found' })
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '')
  if (!rateOk(ip)) return send(res, 429, { error: 'rate_limited' })
  if (!API_KEY) return send(res, 503, { error: 'no_key' })
  if (REQUIRE_PAYMENT) {
    const proof = String(req.headers['x-payment-proof'] || '').toLowerCase()
    if (!/^0x[0-9a-f]{64}$/.test(proof) || (PAYMENT_ALLOW.size > 0 && !PAYMENT_ALLOW.has(proof))) {
      return send(res, 402, {
        error: 'payment_required',
        detail: 'Send X-Payment-Proof: <tagged Celo tx hash> (npm run pay:inference)',
      })
    }
  }
  let payload
  try {
    payload = await readJson(req)
  } catch {
    return send(res, 400, { error: 'bad_json' })
  }
  try {
    const out = await callDeepSeek(payload)
    return send(res, 200, out)
  } catch (e) {
    return send(res, 502, { error: 'upstream', detail: clip(e?.message, 60) })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`[junshi-proxy] listening ${HOST}:${PORT} model=${MODEL} keyed=${Boolean(API_KEY)}`)
})
