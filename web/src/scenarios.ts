import { campNode, initialBoard, Piece, SANREN_MAP, type BoardState } from './lib/rules/index'
import { emptyDiplo, type DiploState, type Seat } from './diplomacy'

export type Scenario = {
  id: string
  title: string
  blurb: string
  viewSeat: Seat
  build: () => { board: BoardState; diplo: DiploState }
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
    title: 'Two counselors vs rising Lannister',
    blurb: 'Lannister leads in material. Stark and Targaryen set grudges aside and coalition against the golden lion.',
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
    title: 'Lannister–Targaryen pact, then the knife',
    blurb: 'Lannister and Targaryen ally against Stark; once Stark weakens and Lannister swells, Targaryen flips and coalitions with the North.',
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
      const diplo = emptyDiplo()
      diplo.alliances.push({
        a: 1,
        b: 2,
        sincePly: 0,
        untilPly: 40,
        by: 'player',
      })
      diplo.chronicle.push({
        ply: 0,
        kind: 'ally',
        seat: 2,
        text: 'Lannister–Targaryen pact vs Stark (40 plies)',
      })
      return { board, diplo }
    },
  },
]
