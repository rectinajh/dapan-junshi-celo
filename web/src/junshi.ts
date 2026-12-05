import {
  afterMoveForCheck,
  generatePseudoLegalMoves,
  Piece,
  sanrenPieceLabel,
  type BoardState,
  type LegalMove,
} from './lib/rules/index'
import {
  aliveSeats,
  allyOf,
  areAllied,
  campStrength,
  SEAT_NAME,
  type DiploState,
  type Seat,
} from './diplomacy'

export { SEAT_NAME, campStrength }

/** Three counselors — same rules, different Westerosi temperaments (fan homage) */
export const PERSONA: Record<Seat, { name: string; style: string; caution: number; aggression: number }> = {
  0: { name: 'Jon', style: 'Jon Snow: honor-bound, patient, few cold words, strikes late', caution: 1.4, aggression: 0.85 },
  1: { name: 'Tyrion', style: 'Tyrion Lannister: witty deals, alliance-minded, rarely wastes a piece', caution: 1.1, aggression: 1 },
  2: { name: 'Daenerys', style: 'Daenerys Targaryen: fire-forward, bold gambits, proud tone', caution: 0.75, aggression: 1.3 },
}

export function junshiTag(seat: Seat) {
  return `${SEAT_NAME[seat]}·${PERSONA[seat].name}`
}

function materialValue(k: number) {
  switch (k) {
    case Piece.General:
      return 10000
    case Piece.Chariot:
      return 900
    case Piece.Cannon:
      return 450
    case Piece.Horse:
      return 400
    case Piece.Advisor:
    case Piece.Elephant:
      return 200
    case Piece.Soldier:
      return 100
    default:
      return 0
  }
}

export type DiplomacyStance = {
  /** 本手优先打击的营 */
  focus: Seat
  /** 暂不动手的一家（盟友或弱侧） */
  allyish: Seat
  label: string
}

/**
 * 合纵连横方针：
 *   · 有盟约 → 全力打第三家
 *   · 无盟约 → 打子力最强的一家（合纵打强），另一家视为可联的弱侧（连横）
 */
export function diplomacyStance(board: BoardState, seat: Seat, d?: DiploState): DiplomacyStance {
  const others = aliveSeats(board).filter((i) => i !== seat)
  if (others.length === 0) return { focus: seat, allyish: seat, label: 'only our camp left' }
  if (others.length === 1) {
    const only = others[0]!
    return { focus: only, allyish: only, label: `duel vs ${SEAT_NAME[only]} — finish them` }
  }
  const ally = d ? allyOf(d, seat) : null
  if (ally != null && others.includes(ally)) {
    const focus = others.find((i) => i !== ally)!
    return { focus, allyish: ally, label: `allied with ${SEAT_NAME[ally]} against ${SEAT_NAME[focus]}` }
  }
  const str = campStrength(board)
  const [a, b] = others as [Seat, Seat]
  const focus = str[a] >= str[b] ? a : b
  const allyish = focus === a ? b : a
  return { focus, allyish, label: `${SEAT_NAME[focus]} leads · lean on ${SEAT_NAME[allyish]}` }
}

export type Candidate = {
  move: LegalMove
  score: number
  /** 给大模型 / 着法面板看的中文描述 */
  desc: string
  givesCheck: Seat[]
  hanging: boolean
}

function attackedBy(board: BoardState, node: number, seats: Seat[]) {
  for (const s of seats) {
    for (const m of generatePseudoLegalMoves(board, s)) if (m.to.x === node) return true
  }
  return false
}

/**
 * 在合法着内打分，取前 3 名作为候选（大模型只能在这里面选）。
 * 打分 = 吃子 + 合纵偏向（打强/守盟）+ 将军 − 悬子风险，按人设加权。
 */
export function rankCandidates(
  board: BoardState,
  seat: Seat,
  moves: LegalMove[],
  d?: DiploState,
  topN = 3,
): Candidate[] {
  if (!moves.length) return []
  const dip = diplomacyStance(board, seat, d)
  const persona = PERSONA[seat]
  const enemies = aliveSeats(board).filter((i) => i !== seat)
  const scored: Candidate[] = []
  for (const m of moves) {
    const cap = board.cells[m.to.x]
    const mover = board.cells[m.from.x].piece
    let score = materialValue(m.capture) * persona.aggression
    const capSeat = cap.seat as Seat | null
    const allied = capSeat != null && d ? areAllied(d, seat, capSeat) : false
    if (capSeat != null && m.capture === Piece.General) {
      score += 5000
      if (capSeat === dip.focus) score += 800
      else if (capSeat === dip.allyish && dip.focus !== dip.allyish) score -= 400
    } else if (capSeat === dip.focus) {
      score += 220
    } else if (capSeat === dip.allyish && m.capture !== Piece.Empty) {
      score -= 80
    }
    if (allied && m.capture !== Piece.General) score -= 2500
    // 开局几手别急着吞马炮车，给玩家喘口气（演示友好）
    if (
      board.ply < 8 &&
      (m.capture === Piece.Horse || m.capture === Piece.Cannon || m.capture === Piece.Chariot)
    ) {
      score -= 220
    }

    const next = afterMoveForCheck(board, seat, m.from, m.to)
    const myAttacks = generatePseudoLegalMoves(next, seat)
    const givesCheck: Seat[] = []
    for (const e of enemies) {
      if (e === seat) continue
      const g = next.cells.findIndex((c) => c.seat === e && c.piece === Piece.General)
      if (g >= 0 && myAttacks.some((a) => a.to.x === g)) givesCheck.push(e)
    }
    for (const e of givesCheck) {
      if (d && areAllied(d, seat, e)) score -= 300
      else score += e === dip.focus ? 160 : 70
    }
    const threats = enemies.filter((e) => !(d && areAllied(d, seat, e)))
    const hanging = mover !== Piece.General && attackedBy(next, m.to.x, threats)
    if (hanging) score -= materialValue(mover) * 0.8 * persona.caution
    score += Math.random() * 14
    scored.push({ move: m, score, desc: describeMove(board, seat, m, givesCheck, hanging, dip), givesCheck, hanging })
  }
  scored.sort((x, y) => y.score - x.score)
  return scored.slice(0, topN)
}

function describeMove(
  board: BoardState,
  seat: Seat,
  m: LegalMove,
  givesCheck: Seat[],
  hanging: boolean,
  dip: DiplomacyStance,
) {
  const lab = sanrenPieceLabel(board.cells[m.from.x].piece, seat) || 'piece'
  const cap = board.cells[m.to.x]
  const parts: string[] = []
  if (m.capture === Piece.General && cap.seat != null) parts.push(`${lab} takes ${SEAT_NAME[cap.seat as Seat]} general — camp out`)
  else if (m.capture && cap.seat != null) {
    const whom = SEAT_NAME[cap.seat as Seat]
    parts.push(`${lab} takes ${whom} ${sanrenPieceLabel(m.capture, cap.seat) || 'piece'}`)
    if (cap.seat === dip.focus) parts.push('strike the strong')
  } else parts.push(`${lab} repositions`)
  if (givesCheck.length) parts.push(`checks ${givesCheck.map((s) => SEAT_NAME[s]).join(', ')}`)
  if (hanging) parts.push('landing is hot')
  return parts.join('; ')
}

/** 本地兜底：取候选第一。 */
export function pickJunshiMove(board: BoardState, seat: Seat, moves: LegalMove[], d?: DiploState) {
  return rankCandidates(board, seat, moves, d, 1)[0]?.move ?? null
}

/** 白话解说（本地兜底文案）。 */
export function explainMove(
  board: BoardState,
  seat: Seat,
  move: LegalMove,
  captured: number,
  d?: DiploState,
  speaker?: string,
) {
  const fromLab = sanrenPieceLabel(board.cells[move.from.x].piece, seat) || 'piece'
  const who = speaker ?? `[${junshiTag(seat)}] `
  const dip = diplomacyStance(board, seat, d)
  const stance = `(${dip.label})`
  if (captured === Piece.General) {
    const preySeat = board.cells[move.to.x].seat
    const prey = preySeat != null ? SEAT_NAME[preySeat as Seat] : 'the foe'
    return `${who}${fromLab} eliminates ${prey}'s general — camp out. ${stance}`
  }
  if (captured && captured !== Piece.Empty) {
    const preySeat = board.cells[move.to.x].seat
    const prey = sanrenPieceLabel(captured, preySeat ?? 0) || 'piece'
    const whom = preySeat != null ? SEAT_NAME[preySeat as Seat] : 'the foe'
    const why =
      preySeat === dip.focus
        ? `cut into strong ${whom}`
        : preySeat === dip.allyish
          ? `take material from ${whom}`
          : 'take the gift'
    return `${who}${fromLab} takes ${whom} ${prey} — ${why}. ${stance}`
  }
  return `${who}${fromLab} repositions, still watching ${SEAT_NAME[dip.focus]}. ${stance}`
}

/** 合纵参谋：给玩家读盘 + 候选 2～3 着。 */
export function askJunshiAdvice(board: BoardState, seat: Seat, moves: LegalMove[], d?: DiploState) {
  if (!moves.length) return `[Staff] No legal moves — checkmate or stalemate.`
  const dip = diplomacyStance(board, seat, d)
  const str = campStrength(board)
  const cands = rankCandidates(board, seat, moves, d, 3)
  const power = aliveSeats(board)
    .map((i) => `${SEAT_NAME[i]} ${Math.round(str[i] / 100)}`)
    .join(' / ')
  const list = cands.map((c, i) => `${i + 1}. ${c.desc}`).join('; ')
  return `[Staff] Power ${power}. Plan: ${dip.label}. Options: ${list}`
}

export type BalanceRow = { seat: Seat; value: number; pct: number; ally: Seat | null }

export function balanceRows(board: BoardState, d?: DiploState): BalanceRow[] {
  const str = campStrength(board)
  const alive = aliveSeats(board)
  const max = Math.max(1, ...alive.map((i) => str[i]))
  return alive.map((seat) => ({
    seat,
    value: Math.round(str[seat] / 100),
    pct: Math.round((str[seat] / max) * 100),
    ally: d ? allyOf(d, seat) : null,
  }))
}

/** Endgame chronicle for the report card. */
export function endgameChronicle(board: BoardState, humanSeat: Seat | null, winnerSeat: Seat | null, d?: DiploState) {
  const elim = board.eliminated
    .map((e, i) => (e ? SEAT_NAME[i as Seat] : null))
    .filter(Boolean)
  const line1 =
    winnerSeat == null
      ? `After ${board.ply} plies, three camps still contend.`
      : humanSeat != null && winnerSeat === humanSeat
        ? `You sat ${SEAT_NAME[humanSeat]} and won the table.`
        : `${junshiTag(winnerSeat)} prevails${humanSeat != null ? `; you sat ${SEAT_NAME[humanSeat]}` : ''}.`
  const line2 = elim.length ? ` Out: ${elim.join(', ')}.` : ''
  const big = (d?.chronicle ?? []).filter((e) => e.kind === 'betray' || e.kind === 'coalition' || e.kind === 'ally')
  const line3 = big.length ? ` Diplomacy: ${big.map((e) => e.text).slice(-3).join('; ')}.` : ''
  return `${line1}${line2}${line3}`
}
