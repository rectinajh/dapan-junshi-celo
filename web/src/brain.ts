import type { BoardState } from './lib/rules/index'
import { allianceText, campStrength, aliveSeats, SEAT_NAME, type DiploState, type Seat } from './diplomacy'
import { diplomacyStance, PERSONA, type Candidate } from './junshi'

const API =
  (import.meta.env.VITE_JUNSHI_API as string | undefined) ||
  'https://www.sanguoxiangqi.cn/emerge-api/junshi'

export type BrainSource = 'deepseek' | 'local'
export type BrainReply = { pick: number; line: string; source: BrainSource }

const TIMEOUT_MS = 4000
/** 连续失败后熔断一阵，避免每手都等超时 */
let failStreak = 0
let openUntil = 0

export function brainOnline() {
  return Date.now() >= openUntil
}

/** 进页即预热连接（DNS/TLS），首个军师回合不至于超时 */
export function warmBrain() {
  void fetch(API.replace(/\/junshi$/, '/health'), { method: 'GET' }).catch(() => {})
}

type Payload = {
  mode: 'move' | 'reply' | 'betray'
  camp: string
  persona: string
  power: string
  stance: string
  alliances: string
  candidates?: string[]
  event?: string
  decision?: 'accept' | 'reject'
}

async function post(payload: Payload): Promise<{ pick: number; line: string } | null> {
  if (!brainOnline()) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(API, {
      method: 'POST',
      // text/plain 是「简单请求」，省掉跨域预检那一趟
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    })
    if (!r.ok) throw new Error(String(r.status))
    const j = (await r.json()) as { pick?: number; line?: string }
    if (!j.line) throw new Error('empty')
    failStreak = 0
    return { pick: Number(j.pick) || 0, line: String(j.line) }
  } catch {
    failStreak += 1
    if (failStreak >= 2) openUntil = Date.now() + 60_000
    return null
  } finally {
    clearTimeout(timer)
  }
}

function context(board: BoardState, seat: Seat, d: DiploState) {
  const s = campStrength(board)
  return {
    camp: SEAT_NAME[seat],
    persona: PERSONA[seat].style,
    power: aliveSeats(board)
      .map((i) => `${SEAT_NAME[i]}${Math.round(s[i] / 100)}`)
      .join(' '),
    stance: diplomacyStance(board, seat, d).label,
    alliances: allianceText(d),
  }
}

/** 让军师在本地候选里选一手并说一句话；失败返回 null（调用方走本地兜底）。 */
export async function brainMove(
  board: BoardState,
  seat: Seat,
  d: DiploState,
  cands: Candidate[],
): Promise<BrainReply | null> {
  if (!cands.length) return null
  const out = await post({ mode: 'move', ...context(board, seat, d), candidates: cands.map((c) => c.desc) })
  if (!out) return null
  const pick = out.pick >= 0 && out.pick < cands.length ? out.pick : 0
  return { pick, line: out.line, source: 'deepseek' }
}

/** 遣使回书 / 背盟檄文：决定由本地规则给出，大模型只负责措辞。 */
export async function brainSpeak(
  board: BoardState,
  seat: Seat,
  d: DiploState,
  mode: 'reply' | 'betray',
  event: string,
  decision?: 'accept' | 'reject',
): Promise<BrainReply | null> {
  const out = await post({ mode, ...context(board, seat, d), event, decision })
  if (!out) return null
  return { pick: 0, line: out.line, source: 'deepseek' }
}
