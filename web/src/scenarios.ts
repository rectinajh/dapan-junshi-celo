import { campNode, initialBoard, Piece, SANREN_MAP, type BoardState } from './lib/rules/index'
import { emptyDiplo, type DiploState, type Seat } from './diplomacy'

export type Scenario = {
  id: string
  title: string
  blurb: string
  /** 观战视角 */
  viewSeat: Seat
  build: () => { board: BoardState; diplo: DiploState }
  /** 高光事件之后再走几手就收官出战报 */
  afterHighlightPlies: number
  maxPlies: number
}

function strip(board: BoardState, seat: Seat, spots: Array<[number, number]>) {
  for (const [f, r] of spots) {
    const n = campNode(SANREN_MAP, seat, f, r)
    board.cells[n] = { piece: Piece.Empty, seat: null }
  }
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'coalition',
    title: '二军师合纵围强蜀',
    blurb: '蜀子力独大，魏、吴两位军师不约而同放下彼此恩怨，合纵围蜀。',
    viewSeat: 1,
    afterHighlightPlies: 18,
    maxPlies: 45,
    build: () => {
      const board = initialBoard()
      strip(board, 0, [
        [0, 0],
        [1, 0],
        [1, 2],
      ])
      strip(board, 2, [
        [8, 0],
        [7, 0],
        [7, 2],
      ])
      return { board, diplo: emptyDiplo() }
    },
  },
  {
    id: 'betray',
    title: '吴蜀之盟，背刺于后',
    blurb: '蜀吴结盟共击魏；魏势一衰、蜀渐坐大，吴军师倒戈，转与魏合纵。',
    viewSeat: 1,
    afterHighlightPlies: 9,
    maxPlies: 45,
    build: () => {
      const board = initialBoard()
      strip(board, 0, [
        [0, 0],
        [8, 0],
        [1, 2],
        [7, 0],
      ])
      strip(board, 2, [[0, 0]])
      const diplo = emptyDiplo()
      diplo.alliances.push({ a: 1, b: 2, sincePly: 0, untilPly: 40, by: 'player' })
      diplo.chronicle.push({ ply: 0, kind: 'ally', seat: 2, text: '蜀吴结盟，共击魏（40手为期）' })
      return { board, diplo }
    },
  },
]
