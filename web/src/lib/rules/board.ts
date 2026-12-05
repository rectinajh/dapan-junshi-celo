import { NODE_COUNT } from "./constants.js";
import { Piece, Seat, PIECE_POINTS } from "./pieces.js";
import { computeMoveFeeBySteps } from "./fees.js";
import type { Coord } from "./types.js";
import { campNode, initialSanrenPieces } from "./sanrenSetup.js";
import {
  CITADEL,
  SANREN_GRAPH,
  horseLandingWithAdj,
  localFr,
  nodeCamp,
  type SanrenGraph,
} from "./sanrenGraph.js";
import { SANREN_MAP, isPalaceDiagonal } from "./sanrenMap.js";
import { isInCheck } from "./check.js";
import { perpetualFoul, buildHistoryEntry, pushHistory, type HistoryEntry } from "./repetition.js";

export type Cell = { piece: Piece; seat: Seat | null };

/** Node-graph board. `cells[nodeId]`. Coord.x = nodeId, Coord.y unused (0). */
export type BoardState = {
  cells: Cell[];
  turn: Seat;
  eliminated: boolean[];
  ply: number;
  /** 着史（长将/长捉过滤用）；协议层可忽略 */
  history: HistoryEntry[];
};

const G = SANREN_GRAPH;

export function emptyBoard(): BoardState {
  const cells: Cell[] = Array.from({ length: NODE_COUNT }, () => ({
    piece: Piece.Empty,
    seat: null,
  }));
  return { cells, turn: 0, eliminated: [false, false, false], ply: 0, history: [] };
}

export function initialBoard(): BoardState {
  const b = emptyBoard();
  for (const p of initialSanrenPieces()) {
    b.cells[p.node] = { piece: p.piece, seat: p.seat as Seat };
  }
  return b;
}

export function inBoundsNode(n: number): boolean {
  return n >= 0 && n < NODE_COUNT;
}

/** @deprecated use inBoundsNode — kept for callers that still pass x as node */
export function inBounds(x: number, _y?: number): boolean {
  return inBoundsNode(x);
}

function at(b: BoardState, node: number): Cell {
  return b.cells[node];
}

function occupied(b: BoardState, node: number): boolean {
  return at(b, node).piece !== Piece.Empty;
}

/** 车炮走的路、线、贯通路（不含九宫斜线） */
const STRAIGHT_LINES = SANREN_MAP.lines.filter((l) => !isPalaceDiagonal(l));
/** 正对两路连成的贯通路：将帅对面只看这些线 */
const THROUGH_LINES = STRAIGHT_LINES.filter((l) => l.name.startsWith("thru:"));

/** Walk along a line from `from` toward `to` (must share a map line). Returns intermediate nodes. */
function linePath(from: number, to: number, lines = STRAIGHT_LINES): number[] | null {
  if (from === to) return [];
  for (const line of lines) {
    const i = line.nodes.indexOf(from);
    const j = line.nodes.indexOf(to);
    if (i < 0 || j < 0) continue;
    const lo = Math.min(i, j);
    const hi = Math.max(i, j);
    const slice = line.nodes.slice(lo, hi + 1);
    if (i > j) slice.reverse();
    return slice.slice(1, -1); // between
  }
  // Also allow multi-hop along adjacency if on same polyline segments — already covered by lines.
  return null;
}

function clearBetween(b: BoardState, from: number, to: number): boolean {
  const mid = linePath(from, to);
  if (!mid) return false;
  return mid.every((n) => !occupied(b, n));
}

function countBetween(b: BoardState, from: number, to: number): number {
  const mid = linePath(from, to);
  if (!mid) return -1;
  return mid.filter((n) => occupied(b, n)).length;
}

function stepsAlong(from: number, to: number): number {
  const mid = linePath(from, to);
  if (!mid) return 0;
  return mid.length + 1;
}

function adjacent(a: number, b: number): boolean {
  return G.adj[a].includes(b);
}

function sameCampNode(node: number, seat: Seat): boolean {
  return G.campNodes[seat].has(node) && nodeCamp(SANREN_MAP, node) === seat;
}

function isPalace(node: number, seat: Seat): boolean {
  return G.palace[seat].has(node);
}

function palaceCamp(node: number): Seat | null {
  for (let c = 0; c < 3; c++) {
    if (isPalace(node, c as Seat)) return c as Seat;
  }
  return null;
}

function inSamePalace(a: number, b: number): boolean {
  const ca = palaceCamp(a);
  const cb = palaceCamp(b);
  return ca !== null && ca === cb;
}

function isCitadelNode(node: number): boolean {
  return nodeCamp(SANREN_MAP, node) === CITADEL;
}

/**
 * 兵 · 传统象棋（docs/specs §4.4）：
 * - 未过河：同路只向前（r→r+1）；在本营河沿过河，落到正对的敌营河沿（5 路两家都可去）
 * - 过河后：在该敌营内向前（r→r−1）或横移一格
 * - 永不后退：不退回本营，也不一步跨进第三家
 */
function soldierOk(_b: BoardState, seat: Seat, from: number, to: number): boolean {
  if (!adjacent(from, to)) return false;
  if (isCitadelNode(from) || isCitadelNode(to)) return false;
  const fromCamp = nodeCamp(SANREN_MAP, from);
  const toCamp = nodeCamp(SANREN_MAP, to);

  // —— 本营 ——
  if (fromCamp === seat) {
    const a = localFr(SANREN_MAP, from, seat);
    if (!a) return false;
    if (toCamp === seat) {
      const c = localFr(SANREN_MAP, to, seat);
      return !!c && a.f === c.f && c.r === a.r + 1;
    }
    // 过河：河沿与敌营只经正对点相邻
    if (a.r !== 4) return false;
    const c = localFr(SANREN_MAP, to, toCamp);
    return !!c && c.r === 4;
  }

  // —— 敌营 ——
  if (toCamp !== fromCamp) return false;
  const a = localFr(SANREN_MAP, from, fromCamp);
  const c = localFr(SANREN_MAP, to, fromCamp);
  if (!a || !c) return false;
  if (a.r === c.r) return Math.abs(a.f - c.f) === 1; // 横移
  return a.f === c.f && c.r === a.r - 1; // 向敌营底线前进
}

/**
 * 本着的全部后果（不推进轮次、不校验合法）：吃掉某家的将时那家出局并清子。
 * 送将按这个盘面判（规格 §4.4.1），所以吃将解将合法、清子露出第三家算送将。
 */
export function afterMoveForCheck(b: BoardState, seat: Seat, from: Coord, to: Coord): BoardState {
  const cells = b.cells.map((c) => ({ ...c }));
  const src = cells[from.x];
  const dst = cells[to.x];
  cells[to.x] = { piece: src.piece, seat };
  cells[from.x] = { piece: Piece.Empty, seat: null };
  const next: BoardState = {
    cells,
    turn: b.turn,
    eliminated: [...b.eliminated],
    ply: b.ply,
    history: b.history,
  };
  if (dst.piece === Piece.General && dst.seat !== null) {
    next.eliminated[dst.seat] = true;
    clearSeatPieces(next, dst.seat);
  }
  return next;
}

export function moveSteps(piece: Piece, from: number, to: number): number {
  if (piece === Piece.Horse || piece === Piece.Elephant) return 2;
  if (piece === Piece.Advisor) return 1;
  const s = stepsAlong(from, to);
  return s > 0 ? s : 1;
}

export function isPseudoLegalMove(b: BoardState, seat: Seat, from: Coord, to: Coord): boolean {
  const f = from.x;
  const t = to.x;
  if (!inBoundsNode(f) || !inBoundsNode(t) || f === t) return false;
  // 圆盘中心三角 / 旧中宫节点不可停
  if (isCitadelNode(f) || isCitadelNode(t)) return false;
  const src = at(b, f);
  if (src.piece === Piece.Empty || src.seat !== seat) return false;
  const dst = at(b, t);
  if (dst.seat === seat) return false;

  switch (src.piece) {
    case Piece.General: {
      // 将帅对面：同在一条贯通路上、中间无子，可沿路直接吃对方的将
      if (dst.piece === Piece.General) {
        const mid = linePath(f, t, THROUGH_LINES);
        if (mid && !mid.some((n) => occupied(b, n))) return true;
      }
      // 己方九宫，或对面吃将后所在营的九宫（规格 §4.4）
      if (!inSamePalace(f, t)) return false;
      // 邻接不含九宫斜线：将只直走一格
      return adjacent(f, t);
    }
    case Piece.Advisor: {
      if (!isPalace(f, seat) || !isPalace(t, seat)) return false;
      // 士只沿九宫斜线走一格
      for (const line of SANREN_MAP.lines) {
        if (!line.name.startsWith(`${seat}:pal`)) continue;
        const i = line.nodes.indexOf(f);
        const j = line.nodes.indexOf(t);
        if (i >= 0 && j >= 0 && Math.abs(i - j) === 1) return true;
      }
      return false;
    }
    case Piece.Elephant: {
      if (!sameCampNode(f, seat) || !sameCampNode(t, seat)) return false;
      const a = localFr(SANREN_MAP, f, seat);
      const c = localFr(SANREN_MAP, t, seat);
      if (!a || !c) return false;
      if (Math.abs(a.f - c.f) !== 2 || Math.abs(a.r - c.r) !== 2) return false;
      const ef = (a.f + c.f) / 2;
      const er = (a.r + c.r) / 2;
      if (!Number.isInteger(ef) || !Number.isInteger(er)) return false;
      try {
        const eye = campNode(SANREN_MAP, seat, ef, er);
        return !occupied(b, eye);
      } catch {
        return false;
      }
    }
    case Piece.Horse: {
      for (const leg of G.adj[f]) {
        if (occupied(b, leg)) continue;
        for (const face of G.faces) {
          const land = horseLandingWithAdj(G.adj, face, f, leg);
          if (land === t) return true;
        }
      }
      return false;
    }
    case Piece.Chariot: {
      const mid = linePath(f, t);
      if (!mid) return false;
      if (mid.some(isCitadelNode)) return false;
      return clearBetween(b, f, t);
    }
    case Piece.Cannon: {
      const mid = linePath(f, t);
      if (!mid) return false;
      if (mid.some(isCitadelNode)) return false;
      if (dst.piece === Piece.Empty) return clearBetween(b, f, t);
      return countBetween(b, f, t) === 1;
    }
    case Piece.Soldier:
      return soldierOk(b, seat, f, t);
    default:
      return false;
  }
}

/** Fully legal: pseudo-legal and does not leave own general in check. */
export function isLegalMove(b: BoardState, seat: Seat, from: Coord, to: Coord): boolean {
  return moveError(b, seat, from, to) === null;
}

/** 落子被拒的原因，与服务端错误码一致 */
export type MoveError = "ILLEGAL_MOVE" | "PERPETUAL_CHECK" | "PERPETUAL_CHASE";

/** 本着为何不能走，合法时为 null：走法不对或送将是 ILLEGAL_MOVE，长将 / 长捉各有错误码 */
export function moveError(b: BoardState, seat: Seat, from: Coord, to: Coord): MoveError | null {
  if (!isPseudoLegalMove(b, seat, from, to)) return "ILLEGAL_MOVE";
  if (isInCheck(afterMoveForCheck(b, seat, from, to), seat)) return "ILLEGAL_MOVE";
  const foul = perpetualFoul(b, seat, from, to);
  if (foul === "check") return "PERPETUAL_CHECK";
  if (foul === "chase") return "PERPETUAL_CHASE";
  return null;
}

export type LegalMove = { from: Coord; to: Coord; fee: bigint; capture: Piece };

/** Pseudo-legal moves (geometry only; may leave self in check). Used by check detection. */
export function generatePseudoLegalMoves(b: BoardState, seat: Seat): LegalMove[] {
  const out: LegalMove[] = [];
  if (b.eliminated[seat]) return out;
  for (let f = 0; f < NODE_COUNT; f++) {
    const c = at(b, f);
    if (c.seat !== seat || c.piece === Piece.Empty) continue;
    for (let t = 0; t < NODE_COUNT; t++) {
      const from = { x: f, y: 0 };
      const to = { x: t, y: 0 };
      if (!isPseudoLegalMove(b, seat, from, to)) continue;
      const steps = moveSteps(c.piece, f, t);
      out.push({
        from,
        to,
        fee: computeMoveFeeBySteps(c.piece, steps),
        capture: at(b, t).piece,
      });
    }
  }
  return out;
}

export function legalMoves(b: BoardState, seat: Seat): LegalMove[] {
  return generatePseudoLegalMoves(b, seat).filter((m) => {
    const next = afterMoveForCheck(b, seat, m.from, m.to);
    if (isInCheck(next, seat)) return false;
    return perpetualFoul(b, seat, m.from, m.to) === null;
  });
}

export function minAffordableLegalMoveFee(b: BoardState, seat: Seat): bigint | null {
  const moves = legalMoves(b, seat);
  if (!moves.length) return null;
  return moves.reduce((a, m) => (m.fee < a ? m.fee : a), moves[0].fee);
}

export type ApplyResult = {
  board: BoardState;
  captured: Piece;
  capturedSeat: Seat | null;
  defeated: Seat | null;
};

function clearSeatPieces(b: BoardState, seat: Seat): void {
  for (let i = 0; i < NODE_COUNT; i++) {
    if (b.cells[i].seat === seat) {
      b.cells[i] = { piece: Piece.Empty, seat: null };
    }
  }
}

function advanceTurn(b: BoardState, fromSeat: Seat): void {
  let t = ((fromSeat + 1) % 3) as Seat;
  for (let i = 0; i < 3; i++) {
    if (!b.eliminated[t]) break;
    t = ((t + 1) % 3) as Seat;
  }
  b.turn = t;
}

/**
 * 若当前行棋方无合法着（含解将后仍无着 / 长将过滤后无着），判负出局并清子，再轮转。
 * 返回额外出局的座位列表。
 */
export function resolveNoMoveEliminations(b: BoardState): Seat[] {
  const out: Seat[] = [];
  for (let guard = 0; guard < 3; guard++) {
    if (winner(b) !== null) break;
    const seat = b.turn;
    if (b.eliminated[seat]) {
      advanceTurn(b, seat);
      continue;
    }
    if (legalMoves(b, seat).length > 0) break;
    b.eliminated[seat] = true;
    clearSeatPieces(b, seat);
    out.push(seat);
    advanceTurn(b, seat);
  }
  return out;
}

export function applyMove(b: BoardState, seat: Seat, from: Coord, to: Coord): ApplyResult {
  if (b.turn !== seat) throw new Error("NOT_YOUR_TURN");
  const err = moveError(b, seat, from, to);
  if (err) throw new Error(err);
  const captured = b.cells[to.x].piece;
  const capturedSeat = b.cells[to.x].seat;
  let defeated: Seat | null = captured === Piece.General ? capturedSeat : null;
  const next: BoardState = { ...afterMoveForCheck(b, seat, from, to), ply: b.ply + 1 };
  advanceTurn(next, seat);
  const entry = buildHistoryEntry(b, next, seat, from.x, to.x);
  next.history = pushHistory(next, entry);
  // 下一手若无子可走则连锁出局
  const extra = resolveNoMoveEliminations(next);
  if (defeated === null && extra.length) defeated = extra[0];
  return { board: next, captured, capturedSeat, defeated };
}

function cloneBoard(b: BoardState): BoardState {
  return {
    cells: b.cells.map((c) => ({ ...c })),
    turn: b.turn,
    eliminated: [...b.eliminated],
    ply: b.ply,
    history: b.history.slice(),
  };
}

/**
 * 认输 / 断线判负（对齐 Go Board.Eliminate，规格 §4.5）：ply 不变；
 * 若轮到该座则把 turn 交给下一家。返回新盘面。
 */
export function eliminate(b: BoardState, seat: Seat): BoardState {
  if (winner(b) !== null) throw new Error("PHASE_ERROR");
  if (seat < 0 || seat > 2 || b.eliminated[seat]) throw new Error("ALREADY_ELIMINATED");
  const next = cloneBoard(b);
  next.eliminated[seat] = true;
  clearSeatPieces(next, seat);
  if (next.turn === seat) advanceTurn(next, seat);
  resolveNoMoveEliminations(next);
  return next;
}

/**
 * 超时跳过（对齐 Go Board.SkipTurn，规格 §4.6 / B9）：ply 不变，不记着史。
 */
export function skipTurn(b: BoardState): BoardState {
  if (winner(b) !== null) return cloneBoard(b);
  const next = cloneBoard(b);
  advanceTurn(next, next.turn);
  resolveNoMoveEliminations(next);
  return next;
}

export function aliveSeats(b: BoardState): Seat[] {
  return ([0, 1, 2] as Seat[]).filter((s) => !b.eliminated[s]);
}

export function winner(b: BoardState): Seat | null {
  const a = aliveSeats(b);
  return a.length === 1 ? a[0] : null;
}

export function materialScore(b: BoardState, seat: Seat): number {
  let s = 0;
  for (const c of b.cells) if (c.seat === seat) s += PIECE_POINTS[c.piece];
  return s;
}

export function graph(): SanrenGraph {
  return G;
}
