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
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Max-Age', '600')
  }
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(obj))
}

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n)

function buildMessages(p) {
  const persona = clip(p.persona, 80)
  const camp = clip(p.camp, 4)
  const sys =
    `你是三人象棋「大盘灭国」里${camp}营的军师，人设：${persona}。` +
    `三人局的精髓是合纵连横：打强不急灭弱、结盟会到期、强者会被围。` +
    `你只能从给定候选着里选一手（用序号），并用一句不超过 40 字的中文台词说明意图，符合人设，口吻像三国谋士，不要解释规则。` +
    `只输出 JSON：{"pick":序号,"line":"台词"}。`
  const lines = [
    `局势天平（子力）：${clip(p.power, 60)}`,
    `当前方针：${clip(p.stance, 60)}`,
    `盟约：${clip(p.alliances || '无', 80)}`,
  ]
  if (p.mode === 'reply') {
    lines.push(`事件：${clip(p.event, 80)}。你的决定已定为「${p.decision === 'accept' ? '应允' : '回绝'}」，写一句回书。pick 填 0。`)
  } else if (p.mode === 'betray') {
    lines.push(`事件：${clip(p.event, 80)}。你决定背盟，写一句檄文。pick 填 0。`)
  } else {
    const cands = Array.isArray(p.candidates) ? p.candidates.slice(0, 3) : []
    cands.forEach((c, i) => lines.push(`候选${i}：${clip(c, 50)}`))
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
  if (req.method === 'GET' && url === '/emerge-api/health') {
    return send(res, 200, { ok: true, model: MODEL, keyed: Boolean(API_KEY) })
  }
  if (req.method !== 'POST' || url !== '/emerge-api/junshi') return send(res, 404, { error: 'not_found' })
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '')
  if (!rateOk(ip)) return send(res, 429, { error: 'rate_limited' })
  if (!API_KEY) return send(res, 503, { error: 'no_key' })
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
