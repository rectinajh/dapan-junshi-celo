// 导出 TS 规则下的局面 + 合法着，供 Go 端 TestLegalMoves_match_ts_fixture 逐局比对
// （客户端粉点高亮 = 服务端权威）。改了 packages/rules 走法后重跑：
//   cd packages/rules && npx vite-node scripts/export-legal-fixture.mts
import { mkdirSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { applyMove, initialBoard, legalMoves, winner, type BoardState } from "../src/board.ts";
import { Piece, type Seat } from "../src/pieces.ts";
import { SANREN_MAP } from "../src/sanrenMap.ts";
import { campNode } from "../src/sanrenSetup.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const out = join(root, "server/internal/rules/testdata/ts_legal_moves.json");

/**
 * 过河、贯通路、借架吃将、闷杀都走到的一局（魏胜），坐标为 [seat, [camp,f,r], [camp,f,r]]：
 * 1 魏炮沿贯通路隔河打马；8 蜀车底线一着开到魏底线（车一进九）；6/7 中兵、边兵过到正对点；
 * 19 魏马跨河；30 吴兵进蜀营吃兵让出炮架；31 魏炮借吴兵打蜀将（蜀出局）；33 魏马挂角闷杀吴。
 */
const SCRIPTED: [number, number[], number[]][] = [
  [0, [0, 7, 2], [1, 1, 0]],
  [1, [1, 0, 0], [1, 1, 0]],
  [2, [2, 4, 3], [2, 4, 4]],
  [0, [0, 2, 3], [0, 2, 4]],
  [1, [1, 1, 2], [1, 2, 2]],
  [2, [2, 4, 4], [1, 4, 4]],
  [0, [0, 2, 4], [2, 6, 4]],
  [1, [1, 1, 0], [0, 7, 0]],
  [2, [2, 1, 0], [2, 2, 2]],
  [0, [0, 8, 0], [0, 7, 0]],
  [1, [1, 8, 3], [1, 8, 4]],
  [2, [2, 2, 2], [2, 4, 3]],
  [0, [0, 1, 0], [0, 2, 2]],
  [1, [1, 2, 0], [1, 0, 2]],
  [2, [2, 8, 3], [2, 8, 4]],
  [0, [0, 2, 2], [0, 3, 4]],
  [1, [1, 6, 3], [1, 6, 4]],
  [2, [2, 0, 0], [2, 0, 1]],
  [0, [0, 3, 4], [2, 6, 3]],
  [1, [1, 6, 0], [1, 8, 2]],
  [2, [2, 0, 1], [2, 4, 1]],
  [0, [2, 6, 3], [2, 7, 1]],
  [1, [1, 0, 3], [1, 0, 4]],
  [2, [2, 8, 4], [0, 0, 4]],
  [0, [0, 1, 2], [0, 1, 4]],
  [1, [1, 2, 3], [1, 2, 4]],
  [2, [2, 2, 3], [2, 2, 4]],
  [0, [0, 1, 4], [0, 4, 4]],
  [1, [1, 7, 0], [1, 6, 2]],
  [2, [1, 4, 4], [1, 4, 3]],
  [0, [0, 4, 4], [1, 4, 0]],
  [2, [2, 4, 3], [1, 5, 4]],
  [0, [2, 7, 1], [2, 5, 2]],
];

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Fixture = { cells: number[]; turn: number; eliminated: boolean[]; moves: number[] };

/** cell 编码：0 空；否则 (piece-1)*3 + seat + 1 */
function snapshot(b: BoardState): { fx: Fixture; moves: ReturnType<typeof legalMoves> } {
  const bare: BoardState = { ...b, history: [] };
  const moves = legalMoves(bare, b.turn);
  const pairs = moves.map((m) => [m.from.x, m.to.x]).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  return {
    fx: {
      cells: b.cells.map((c) => (c.piece === Piece.Empty ? 0 : (c.piece - 1) * 3 + (c.seat as number) + 1)),
      turn: b.turn,
      eliminated: [...b.eliminated],
      moves: pairs.flat(),
    },
    moves,
  };
}

const positions: Fixture[] = [];

let b = initialBoard();
for (const [seat, f, t] of SCRIPTED) {
  positions.push(snapshot(b).fx);
  const from = campNode(SANREN_MAP, f[0], f[1], f[2]);
  const to = campNode(SANREN_MAP, t[0], t[1], t[2]);
  b = applyMove(b, seat as Seat, { x: from, y: 0 }, { x: to, y: 0 }).board;
}
if (winner(b) !== 0) throw new Error(`scripted game should end with 魏 winning, got ${winner(b)}`);

const GAMES = 12;
const PLIES = 40;
for (let g = 0; g < GAMES; g++) {
  const rand = mulberry32(g + 1);
  let cur = initialBoard();
  for (let ply = 0; ply < PLIES && winner(cur) === null; ply++) {
    const { fx, moves } = snapshot(cur);
    if (ply % 2 === 1) positions.push(fx);
    if (!moves.length) break;
    const captures = moves.filter((m) => m.capture !== Piece.Empty);
    const pool = captures.length && rand() < 0.6 ? captures : moves;
    const pick = pool[Math.floor(rand() * pool.length)];
    try {
      cur = applyMove(cur, cur.turn, pick.from, pick.to).board;
    } catch {
      break;
    }
  }
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ positions }) + "\n");
console.log("wrote", out, "positions", positions.length);
