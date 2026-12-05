import type { BoardState } from './lib/rules/index'

export type Seat = 0 | 1 | 2
export const SEAT_NAME = ['Stark', 'Lannister', 'Targaryen'] as const

export type Alliance = {
  a: Seat
  b: Seat
  /** 结盟时的手数 */
  sincePly: number
  /** 盟约到期手数 */
  untilPly: number
  /** 谁促成：玩家遣使 / 两位军师自发合纵 */
  by: 'player' | 'junshi'
}

export type ChronKind = 'ally' | 'coalition' | 'reject' | 'betray' | 'expire' | 'elim' | 'line'

export type ChronEvent = {
  ply: number
  kind: ChronKind
  text: string
  /** 由谁说 / 谁触发 */
  seat?: Seat
  /** DeepSeek 写的台词可标出来源 */
  source?: 'deepseek' | 'local'
}

export type DiploState = {
  alliances: Alliance[]
  chronicle: ChronEvent[]
  /** 被谁背过盟（记仇：短期内不再应允） */
  grudges: Array<{ betrayer: Seat; victim: Seat; ply: number }>
}

export const PLAYER_PACT_PLIES = 15
export const COALITION_PLIES = 12
/** 盟约初立若干手内不背盟 */
const MIN_PACT_AGE = 6
const GRUDGE_PLIES = 18

export function emptyDiplo(): DiploState {
  return { alliances: [], chronicle: [], grudges: [] }
}

function strengthValue(piece: number) {
  switch (piece) {
    case 5:
      return 900
    case 6:
      return 450
    case 4:
      return 400
    case 2:
    case 3:
      return 200
    case 7:
      return 100
    default:
      return 0
  }
}

/** 各营子力（不计将帅，单位：分）。 */
export function campStrength(board: BoardState): [number, number, number] {
  const s: [number, number, number] = [0, 0, 0]
  for (const cell of board.cells) {
    if (cell.seat == null || !cell.piece) continue
    if (board.eliminated?.[cell.seat]) continue
    s[cell.seat as Seat] += strengthValue(cell.piece)
  }
  return s
}

export function aliveSeats(board: BoardState): Seat[] {
  return ([0, 1, 2] as const).filter((i) => !board.eliminated?.[i])
}

export function allianceOf(d: DiploState, seat: Seat): Alliance | null {
  return d.alliances.find((a) => a.a === seat || a.b === seat) ?? null
}

export function allyOf(d: DiploState, seat: Seat): Seat | null {
  const al = allianceOf(d, seat)
  if (!al) return null
  return al.a === seat ? al.b : al.a
}

export function areAllied(d: DiploState, x: Seat, y: Seat) {
  return d.alliances.some((a) => (a.a === x && a.b === y) || (a.a === y && a.b === x))
}

export function allianceText(d: DiploState): string {
  if (!d.alliances.length) return 'none'
  return d.alliances
    .map((a) => `${SEAT_NAME[a.a]}–${SEAT_NAME[a.b]} ${a.by === 'junshi' ? 'coalition' : 'pact'}`)
    .join('; ')
}

function strongest(board: BoardState): Seat | null {
  const alive = aliveSeats(board)
  if (alive.length < 3) return null
  const s = campStrength(board)
  return alive.reduce((m, i) => (s[i] > s[m] ? i : m), alive[0]!)
}

function coalitionHolds(s: [number, number, number], top: Seat, rest: Seat[]) {
  return s[top] >= Math.max(...rest.map((i) => s[i])) * 1.18
}

export type ProposalVerdict = {
  accept: boolean
  /** 本地规则给出的理由（兜底文案 / 喂给大模型） */
  reason: string
  next: DiploState
}

/**
 * 玩家遣使：邀 target 联手攻打第三家。
 * 应允条件：三家俱在；双方此刻都不是最强；target 未被玩家背过盟（记仇期内）。
 */
export function proposeAlliance(
  board: BoardState,
  d: DiploState,
  from: Seat,
  target: Seat,
): ProposalVerdict {
  const alive = aliveSeats(board)
  const third = ([0, 1, 2] as const).find((i) => i !== from && i !== target)!
  const ev = (accept: boolean, text: string): ChronEvent => ({
    ply: board.ply,
    kind: accept ? 'ally' : 'reject',
    seat: target,
    text,
  })
  const reject = (reason: string): ProposalVerdict => ({
    accept: false,
    reason,
    next: { ...d, chronicle: [...d.chronicle, ev(false, `${SEAT_NAME[target]} refuses ${SEAT_NAME[from]}: ${reason}`)] },
  })
  if (alive.length < 3) return reject('only two camps left — no room for a coalition')
  if (board.eliminated?.[target]) return reject('that camp is already out')
  if (allianceOf(d, target) || allianceOf(d, from)) return reject('already bound by a pact')
  const grudge = d.grudges.find(
    (g) => g.betrayer === from && g.victim === target && board.ply - g.ply < GRUDGE_PLIES,
  )
  if (grudge) return reject('betrayal grudge still burns')
  const top = strongest(board)
  if (top === from) return reject(`${SEAT_NAME[from]} already leads — allying would feed a tiger`)
  if (top === target) return reject(`${SEAT_NAME[target]} feels strongest and scorns a pact`)
  const al: Alliance = {
    a: from,
    b: target,
    sincePly: board.ply,
    untilPly: board.ply + PLAYER_PACT_PLIES,
    by: 'player',
  }
  return {
    accept: true,
    reason: `${SEAT_NAME[third]} leads — pressure them together`,
    next: {
      ...d,
      alliances: [...d.alliances, al],
      chronicle: [
        ...d.chronicle,
        ev(true, `${SEAT_NAME[from]}–${SEAT_NAME[target]} pact vs ${SEAT_NAME[third]} (${PLAYER_PACT_PLIES} plies)`),
      ],
    },
  }
}

export type DiploTick = {
  next: DiploState
  /** 本手新发生的外交大事（背盟、合纵、到期），供 UI 弹气泡 / 请大模型写檄文 */
  events: ChronEvent[]
}

/**
 * 每手之后结算外交：
 *  · 盟约到期自动解除
 *  · 盟友子力反超自己且共同敌人已最弱 → 背盟（连横的反面：不再需要你）
 *  · 有一家明显最强且无盟约 → 两位军师自发合纵围之
 */
export function tickDiplomacy(board: BoardState, d: DiploState, humanSeat: Seat | null): DiploTick {
  const events: ChronEvent[] = []
  let alliances = d.alliances.slice()
  const grudges = d.grudges.slice()
  const alive = aliveSeats(board)
  const s = campStrength(board)

  for (const al of d.alliances) {
    if (board.eliminated?.[al.a] || board.eliminated?.[al.b] || alive.length < 3) {
      alliances = alliances.filter((x) => x !== al)
      events.push({ ply: board.ply, kind: 'expire', text: `${SEAT_NAME[al.a]}–${SEAT_NAME[al.b]} pact collapses with the board` })
      continue
    }
    if (board.ply >= al.untilPly) {
      const third = ([0, 1, 2] as const).find((i) => i !== al.a && i !== al.b)!
      if (al.by === 'junshi' && coalitionHolds(s, third, [al.a, al.b])) {
        alliances = alliances.map((x) => (x === al ? { ...x, untilPly: board.ply + COALITION_PLIES } : x))
        continue
      }
      alliances = alliances.filter((x) => x !== al)
      events.push({ ply: board.ply, kind: 'expire', text: `${SEAT_NAME[al.a]}–${SEAT_NAME[al.b]} pact expires` })
      continue
    }
    if (board.ply - al.sincePly < MIN_PACT_AGE) continue
    const third = ([0, 1, 2] as const).find((i) => i !== al.a && i !== al.b)!
    // 军师一方才会主动背盟；玩家背不背由玩家自己走子决定
    for (const [me, ally] of [
      [al.a, al.b],
      [al.b, al.a],
    ] as Array<[Seat, Seat]>) {
      if (me === humanSeat) continue
      const enemyWeakest = s[third] < s[me] && s[third] < s[ally]
      const allyOutgrows = s[ally] >= s[me] * 1.1
      if (enemyWeakest && allyOutgrows) {
        alliances = alliances.filter((x) => x !== al)
        grudges.push({ betrayer: me, victim: ally, ply: board.ply })
        events.push({
          ply: board.ply,
          kind: 'betray',
          seat: me,
          text: `${SEAT_NAME[me]} breaks the pact! ${SEAT_NAME[third]} is weak, ${SEAT_NAME[ally]} grows — ${SEAT_NAME[me]} turns`,
        })
        break
      }
    }
  }

  if (alive.length === 3 && alliances.length === 0) {
    const top = strongest(board)
    if (top != null) {
      const rest = alive.filter((i) => i !== top) as Seat[]
      const hasGrudge = grudges.some(
        (g) =>
          rest.includes(g.betrayer) && rest.includes(g.victim) && board.ply - g.ply < GRUDGE_PLIES,
      )
      // Two AI camps, one clear leader, no fresh grudge → spontaneous coalition
      if (coalitionHolds(s, top, rest) && !rest.includes(humanSeat as Seat) && !hasGrudge) {
        const [a, b] = rest as [Seat, Seat]
        alliances.push({ a, b, sincePly: board.ply, untilPly: board.ply + COALITION_PLIES, by: 'junshi' })
        events.push({
          ply: board.ply,
          kind: 'coalition',
          text: `${SEAT_NAME[a]} & ${SEAT_NAME[b]} counselors coalition vs leading ${SEAT_NAME[top]}`,
        })
      }
    }
  }

  return {
    next: { alliances, grudges, chronicle: [...d.chronicle, ...events] },
    events,
  }
}

/** 动了盟友的子 = 当场背盟（玩家或军师都一样）。 */
export function onCapture(
  board: BoardState,
  d: DiploState,
  mover: Seat,
  victim: Seat | null,
  humanSeat: Seat | null,
): DiploTick {
  if (victim == null || victim === mover || !areAllied(d, mover, victim)) return { next: d, events: [] }
  const ev: ChronEvent = {
    ply: board.ply,
    kind: 'betray',
    seat: mover,
    text:
      mover === humanSeat
        ? `You (${SEAT_NAME[mover]}) took from ${SEAT_NAME[victim]} — pact broken`
        : `${SEAT_NAME[mover]} strikes ally ${SEAT_NAME[victim]} — betrayal!`,
  }
  return {
    next: {
      alliances: d.alliances.filter((a) => !((a.a === mover && a.b === victim) || (a.a === victim && a.b === mover))),
      grudges: [...d.grudges, { betrayer: mover, victim, ply: board.ply }],
      chronicle: [...d.chronicle, ev],
    },
    events: [ev],
  }
}

export function recordEvent(d: DiploState, ev: ChronEvent): DiploState {
  return { ...d, chronicle: [...d.chronicle, ev] }
}
