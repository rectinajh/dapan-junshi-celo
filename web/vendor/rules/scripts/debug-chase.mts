import { emptyBoard, isPseudoLegalMove, isLegalMove, afterMoveForCheck } from "../src/board.ts";
import { Piece } from "../src/pieces.ts";
import { SANREN_MAP } from "../src/sanrenMap.ts";
import { campNode } from "../src/sanrenSetup.ts";
import { isInCheck } from "../src/check.ts";
import { positionHash, chaseTargetsAfter, checkTargetsAfter, isPerpetualChaseMove } from "../src/repetition.ts";

function place(b, keyOrCamp, piece, seat) {
  const id = typeof keyOrCamp === "string"
    ? SANREN_MAP.nodes.find(x => x.key === keyOrCamp).id
    : campNode(SANREN_MAP, keyOrCamp.camp, keyOrCamp.f, keyOrCamp.r);
  b.cells[id] = { piece, seat };
  return id;
}

const b = emptyBoard();
b.turn = 0;
place(b, { camp: 0, f: 4, r: 0 }, Piece.General, 0);
place(b, { camp: 1, f: 4, r: 0 }, Piece.General, 1);
place(b, { camp: 2, f: 4, r: 0 }, Piece.General, 2);
const prey = place(b, { camp: 1, f: 4, r: 2 }, Piece.Soldier, 1);
const rookA = place(b, { camp: 1, f: 4, r: 4 }, Piece.Chariot, 0);
console.log("inCheck1", isInCheck(b, 1));
console.log("chases", chaseTargetsAfter(b, 0));
const side = campNode(SANREN_MAP, 1, 3, 4);
const afterChase = {
  cells: b.cells.map(c => ({...c})),
  turn: 1,
  eliminated: [false,false,false],
  ply: 10,
  history: [],
};
const hash = positionHash(afterChase);
console.log("hash", hash.slice(0,80));
b.history = [
  { hash, seat: 0, from: side, to: rookA, checkTargets: [], chaseTargets: [{ seat: 1, node: prey }] },
  { hash, seat: 0, from: side, to: rookA, checkTargets: [], chaseTargets: [{ seat: 1, node: prey }] },
];
b.cells[rookA] = { piece: Piece.Empty, seat: null };
b.cells[side] = { piece: Piece.Chariot, seat: 0 };
console.log("pseudo", isPseudoLegalMove(b, 0, {x:side,y:0},{x:rookA,y:0}));
const next = afterMoveForCheck(b, 0, {x:side,y:0},{x:rookA,y:0});
console.log("checks after", checkTargetsAfter(next, 0));
console.log("chases after", chaseTargetsAfter(next, 0));
console.log("perpChase", isPerpetualChaseMove(b, 0, {x:side,y:0},{x:rookA,y:0}));
console.log("legal", isLegalMove(b, 0, {x:side,y:0},{x:rookA,y:0}));
// hash after
const advanced = { ...next, turn: 1, ply: 11, history: b.history };
console.log("hash2", positionHash(advanced).slice(0,80));
console.log("hash eq", positionHash(advanced) === hash);
