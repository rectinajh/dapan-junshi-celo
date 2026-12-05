import type { ChronEvent, Seat } from './diplomacy'
import { SEAT_NAME } from './diplomacy'

export type ReportInput = {
  subtitle: string
  verdict: string
  ply: number
  power: Array<{ seat: Seat; value: number }>
  chronicle: ChronEvent[]
  quotes: Array<{ who: string; line: string; source: 'deepseek' | 'local' }>
  url: string
}

const W = 1080
const H = 1440
const SEAT_COLOR: Record<Seat, string> = { 0: '#e85d4c', 1: '#d9cfbf', 2: '#3db87a' }
const FONT = '"PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif'

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      out.push(cur)
      cur = ch
    } else cur += ch
  }
  if (cur) out.push(cur)
  return out
}

const KIND_TAG: Partial<Record<ChronEvent['kind'], string>> = {
  ally: '结盟',
  coalition: '合纵',
  betray: '背盟',
  reject: '拒盟',
  expire: '盟散',
  elim: '灭国',
}

export function renderReport(r: ReportInput): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#2b2118')
  bg.addColorStop(1, '#120d09')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(255,210,122,0.55)'
  ctx.lineWidth = 4
  ctx.strokeRect(36, 36, W - 72, H - 72)

  ctx.fillStyle = '#ffd27a'
  ctx.font = `900 96px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText('小三国志', W / 2, 180)
  ctx.font = `600 34px ${FONT}`
  ctx.fillStyle = 'rgba(246,232,210,0.8)'
  ctx.fillText(`大盘军师 · 合纵连横  ｜  ${r.subtitle}`, W / 2, 240)

  ctx.textAlign = 'left'
  let y = 320
  ctx.fillStyle = '#f6e8d2'
  ctx.font = `800 44px ${FONT}`
  for (const line of wrap(ctx, r.verdict, W - 200)) {
    ctx.fillText(line, 100, y)
    y += 60
  }

  y += 10
  const max = Math.max(1, ...r.power.map((p) => p.value))
  for (const p of r.power) {
    ctx.fillStyle = SEAT_COLOR[p.seat]
    ctx.font = `800 36px ${FONT}`
    ctx.fillText(SEAT_NAME[p.seat], 100, y + 30)
    const bw = ((W - 360) * p.value) / max
    ctx.fillRect(170, y + 4, Math.max(8, bw), 34)
    ctx.fillStyle = '#f6e8d2'
    ctx.font = `600 30px ${FONT}`
    ctx.fillText(String(p.value), 190 + Math.max(8, bw), y + 32)
    y += 56
  }

  y += 30
  ctx.fillStyle = '#ffd27a'
  ctx.font = `800 40px ${FONT}`
  ctx.fillText(`外交纪事 · 第 ${r.ply} 手`, 100, y)
  y += 24
  const events = r.chronicle.filter((e) => KIND_TAG[e.kind]).slice(-5)
  ctx.font = `500 32px ${FONT}`
  if (!events.length) {
    y += 50
    ctx.fillStyle = 'rgba(246,232,210,0.7)'
    ctx.fillText('本局未起盟约——各自为战。', 100, y)
  }
  for (const e of events) {
    y += 54
    const tag = KIND_TAG[e.kind]!
    ctx.fillStyle = e.kind === 'betray' ? '#e85d4c' : e.kind === 'coalition' || e.kind === 'ally' ? '#ffd27a' : '#bfae94'
    ctx.font = `800 30px ${FONT}`
    ctx.fillText(`【${tag}】`, 100, y)
    ctx.fillStyle = '#f6e8d2'
    ctx.font = `500 30px ${FONT}`
    const lines = wrap(ctx, `第${e.ply}手 ${e.text}`, W - 330)
    lines.forEach((ln, i) => {
      if (i) y += 42
      ctx.fillText(ln, 230, y)
    })
  }

  y += 70
  ctx.fillStyle = '#ffd27a'
  ctx.font = `800 40px ${FONT}`
  ctx.fillText('军师名句', 100, y)
  for (const q of r.quotes.slice(0, 2)) {
    y += 58
    ctx.fillStyle = 'rgba(246,232,210,0.95)'
    ctx.font = `italic 600 32px ${FONT}`
    const lines = wrap(ctx, `「${q.line}」`, W - 200)
    lines.forEach((ln, i) => {
      if (i) y += 44
      ctx.fillText(ln, 100, y)
    })
    y += 42
    ctx.fillStyle = 'rgba(246,232,210,0.6)'
    ctx.font = `500 26px ${FONT}`
    ctx.fillText(`—— ${q.who}${q.source === 'deepseek' ? ' · DeepSeek' : ''}`, 120, y)
    if (y > H - 220) break
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(246,232,210,0.7)'
  ctx.font = `500 28px ${FONT}`
  ctx.fillText('两位有立场的军师智能体 · 合纵打强 · 连横保弱', W / 2, H - 130)
  ctx.fillStyle = '#ffd27a'
  ctx.font = `700 30px ${FONT}`
  ctx.fillText(r.url, W / 2, H - 82)
  return c
}

export async function reportToBlobUrl(r: ReportInput): Promise<string> {
  const c = renderReport(r)
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'))
  return URL.createObjectURL(blob)
}
