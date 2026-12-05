/**
 * 长将 / 长捉着法过滤（V0.1 §4.5.1）。
 * 犯规着 = 非法着：不可选、不可落子；不因此直接判负。
 */
import { Piece, type Seat } from "./pieces.js";
import { NODE_COUNT } from "./constants.js";
import type { BoardState } from "./board.js";
import { generatePseudoLegalMoves, afterMoveForCheck } from "./board.js";
import { findGeneral, isInCheck } from "./check.js";
import type { Coord } from "./types.js";

/** 捉子目标：按阵营 + 兵种认子 */
export type ChaseRef = { seat: Seat; piece: Piece };

/** 着史条目：走完后的局面指纹 + 该着造成的威胁 */
export type HistoryEntry = {
  /** cells + turn + eliminated 指纹 */
  hash: string;
  seat: Seat;
  from: number;
  to: number;
  /** 走完后行棋方的子在将哪些对手 */
  checkTargets: Seat[];
  /** 这一着新捉了哪些子 */
  chaseTargets: ChaseRef[];
};

export type PerpetualFoul = "check" | "chase";

export function positionHash(b: BoardState): string {
  const parts: string[] = [];
  for (let i = 0; i < NODE_COUNT; i++) {
    const c = b.cells[i];
    if (c.piece === Piece.Empty) continue;
    parts.push(`${i}:${c.piece}:${c.seat}`);
  }
  parts.push(`t${b.turn}`);
  parts.push(`e${b.eliminated.map((x) => (x ? 1 : 0)).join("")}`);
  return parts.join("|");
}

function opponents(seat: Seat): Seat[] {
  return ([0, 1, 2] as Seat[]).filter((s) => s !== seat);
}

/** 走子后行棋方的子能吃到哪些对手的将（第三家的子、别家之间对面都不算） */
export function checkTargetsAfter(b: BoardState, seat: Seat): Seat[] {
  const hit = new Set(generatePseudoLegalMoves(b, seat).map((m) => m.to.x));
  return opponents(seat).filter((s) => {
    if (b.eliminated[s]) return false;
    const king = findGeneral(b, s);
    return king !== null && hit.has(king);
  });
}

/** 行棋方能合法吃到的对手子所在节点（吃了不让自己被将） */
function legalCaptureNodes(b: BoardState, seat: Seat): Set<number> {
  const out = new Set<number>();
  for (const m of generatePseudoLegalMoves(b, seat)) {
    const dst = b.cells[m.to.x];
    if (dst.piece === Piece.Empty || dst.seat === seat) continue;
    if (!isInCheck(afterMoveForCheck(b, seat, m.from, m.to), seat)) out.add(m.to.x);
  }
  return out;
}

/**
 * 这一着新捉了哪些子（规格 §4.5.1「什么算捉」）：走完后行棋方能合法吃到、走之前吃不到的对手非将子。
 * 用将或兵去吃的不算；目标有根（对手能吃回来）不算，但马、炮捉车有根也算。
 */
export function chaseTargetsAfter(before: BoardState, after: BoardState, seat: Seat): ChaseRef[] {
  const old = legalCaptureNodes(before, seat);
  const out: ChaseRef[] = [];
  for (const m of generatePseudoLegalMoves(after, seat)) {
    const target = after.cells[m.to.x];
    if (target.seat === null || target.seat === seat || target.piece === Piece.General) continue;
    const by = after.cells[m.from.x].piece;
    if (by === Piece.General || by === Piece.Soldier || old.has(m.to.x)) continue;
    const taken = afterMoveForCheck(after, seat, m.from, m.to);
    if (isInCheck(taken, seat)) continue;
    const rookByHorseOrCannon = target.piece === Piece.Chariot && (by === Piece.Horse || by === Piece.Cannon);
    if (!rookByHorseOrCannon && legalCaptureNodes(taken, target.seat).has(m.to.x)) continue;
    if (!out.some((c) => c.seat === target.seat && c.piece === target.piece)) {
      out.push({ seat: target.seat, piece: target.piece });
    }
  }
  return out;
}

/**
 * 本着是否犯长将 / 长捉（规格 §4.5.1）。指纹先行：走完后的局面在着史里已出现 ≥2 次才往下查。
 * 区间 = 最近两次出现中较早那次之后的着史再加本着；行棋方在区间里的每一着都将同一个对手算长将，
 * 都捉同一个子算长捉。本着若将军，只按长将判。
 */
export function perpetualFoul(b: BoardState, seat: Seat, from: Coord, to: Coord): PerpetualFoul | null {
  const next = afterMoveForCheck(b, seat, from, to);
  const hash = positionHash({ ...next, turn: nextTurn(next, seat) });
  const seen: number[] = [];
  b.history.forEach((h, i) => {
    if (h.hash === hash) seen.push(i);
  });
  if (seen.length < 2) return null;
  const mine = b.history.slice(seen[seen.length - 2] + 1).filter((h) => h.seat === seat);

  const checks = checkTargetsAfter(next, seat);
  if (checks.length > 0) {
    return checks.some((t) => mine.every((h) => h.checkTargets.includes(t))) ? "check" : null;
  }
  const chases = chaseTargetsAfter(b, next, seat);
  const same = (c: ChaseRef) => (h: HistoryEntry) =>
    h.chaseTargets.some((d) => d.seat === c.seat && d.piece === c.piece);
  return chases.some((c) => mine.every(same(c))) ? "chase" : null;
}

export function isPerpetualCheckMove(b: BoardState, seat: Seat, from: Coord, to: Coord): boolean {
  return perpetualFoul(b, seat, from, to) === "check";
}

export function isPerpetualChaseMove(b: BoardState, seat: Seat, from: Coord, to: Coord): boolean {
  return perpetualFoul(b, seat, from, to) === "chase";
}

function nextTurn(b: BoardState, fromSeat: Seat): Seat {
  let t = ((fromSeat + 1) % 3) as Seat;
  for (let i = 0; i < 3; i++) {
    if (!b.eliminated[t]) break;
    t = ((t + 1) % 3) as Seat;
  }
  return t;
}

export function buildHistoryEntry(
  before: BoardState,
  after: BoardState,
  seat: Seat,
  from: number,
  to: number,
): HistoryEntry {
  // after 已推进 turn；威胁在走子后、清子后的盘面上评（用 after 的 cells，seat 仍为行棋方）
  const mid: BoardState = {
    cells: after.cells,
    turn: seat,
    eliminated: after.eliminated,
    ply: after.ply,
    history: [],
  };
  return {
    hash: positionHash(after),
    seat,
    from,
    to,
    checkTargets: checkTargetsAfter(mid, seat),
    chaseTargets: chaseTargetsAfter(before, mid, seat),
  };
}

/** 保留最近 48 半手 */
export const HISTORY_LIMIT = 48;

export function pushHistory(b: BoardState, entry: HistoryEntry): HistoryEntry[] {
  const h = [...b.history, entry];
  if (h.length > HISTORY_LIMIT) return h.slice(h.length - HISTORY_LIMIT);
  return h;
}
