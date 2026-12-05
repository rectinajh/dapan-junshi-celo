/** Piece types for three-sided chess (circular board; engine from Sanren). */
export enum Piece {
  Empty = 0,
  General = 1, // King
  Advisor = 2, // Guard (palace advisor)
  Elephant = 3, // Bishop-role
  Horse = 4, // Knight
  Chariot = 5, // Rook
  Cannon = 6, // Cannon (fairy piece; jumps to capture)
  Soldier = 7, // Pawn
}

/** Seat: 0=魏 Wei, 1=蜀 Shu, 2=吴 Wu */
export type Seat = 0 | 1 | 2;

export const FACTION_WEI = 0 as Seat;
export const FACTION_SHU = 1 as Seat;
export const FACTION_WU = 2 as Seat;

export const PIECE_MULT: Record<Piece, number> = {
  [Piece.Empty]: 0,
  [Piece.General]: 1.0,
  [Piece.Advisor]: 1.2,
  [Piece.Elephant]: 1.2,
  [Piece.Horse]: 1.5,
  [Piece.Chariot]: 2.0,
  [Piece.Cannon]: 1.5,
  [Piece.Soldier]: 0.6,
};

/** Multiplier in basis points (legacy chain mirror). */
export const PIECE_MULT_BPS: Record<Piece, number> = {
  [Piece.Empty]: 0,
  [Piece.General]: 1000,
  [Piece.Advisor]: 1200,
  [Piece.Elephant]: 1200,
  [Piece.Horse]: 1500,
  [Piece.Chariot]: 2000,
  [Piece.Cannon]: 1500,
  [Piece.Soldier]: 600,
};

export const PIECE_POINTS: Record<Piece, number> = {
  [Piece.Empty]: 0,
  [Piece.General]: 0,
  [Piece.Advisor]: 30,
  [Piece.Elephant]: 30,
  [Piece.Horse]: 50,
  [Piece.Chariot]: 100,
  [Piece.Cannon]: 50,
  [Piece.Soldier]: 10,
};

/** Display glyphs — international chess vocabulary for Western judges. */
export const PIECE_LABEL_ZH: Record<Piece, string> = {
  [Piece.Empty]: "",
  [Piece.General]: "K",
  [Piece.Advisor]: "G",
  [Piece.Elephant]: "B",
  [Piece.Horse]: "N",
  [Piece.Chariot]: "R",
  [Piece.Cannon]: "C",
  [Piece.Soldier]: "P",
};

/** Stark / Lannister / Targaryen short marks */
export const SEAT_LABEL_ZH: Record<Seat, string> = {
  0: "S",
  1: "L",
  2: "T",
};

/** Spec §6.1: 魏红 · 蜀绿 · 吴蓝 */
export const SEAT_COLOR: Record<Seat, string> = {
  0: "#e85d4c",
  1: "#3db87a",
  2: "#4c8fe8",
};

export const SEAT_FACTION: Record<Seat, "wei" | "shu" | "wu"> = {
  0: "wei",
  1: "shu",
  2: "wu",
};
