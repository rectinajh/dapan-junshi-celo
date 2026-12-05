# Rules snapshot

`web/src/lib/rules` is a three-sided circular-board legal-move engine (eliminate a house by taking its **king**).

- **Player-facing vocabulary:** international chess letters — **K R N B G C P** (King, Rook, Knight, Bishop-role, Guard, Cannon, Pawn).  
- **Not FIDE:** this is three-player elimination on a circular map; Cannon is a fairy piece.  
- **Authority:** this demo is offline; production friend rooms still use the parent Go rules package.  
- This strip does **not** invent new movement rules — only cashier / identity / skin.
