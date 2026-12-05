import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Piece,
  SANREN_MAP,
  sanrenCampBadge,
  sanrenPieceLabel,
  type BoardState,
} from './lib/rules/index'
import { hitRFromStage, resolveTap } from './boardHit'
import { viewRotDeg } from './boardViewRot'
import {
  OPT_CIRCLE_VB,
  OPT_CIRCLE_XY,
  OPT_PIECE_R,
  phoneBoardView,
} from './optCircleDisplay'
// 原生 SVG 节点画盘（QMuse 会剥掉 <img>/SVG <image>/data: 底图）
import { BoardFace } from './BoardFace'

/** Stark grey / Lannister gold-ink / Targaryen green-fire */
const SEAT_INK = ['#c22a2f', '#1e2422', '#1f8a4c']
const FACE = 'Kaiti SC, STKaiti, KaiTi, Songti SC, Noto Serif SC, PingFang SC, sans-serif'
const PIECE_R_BASE = OPT_PIECE_R * 1.08

type Props = {
  board: BoardState
  humanSeat: number
  selected: number | null
  targets: number[]
  onSelect: (node: number) => void
  lastFrom?: number | null
  lastTo?: number | null
  /** 轮到你时：可走的己方子高亮，非己方略暗 */
  yourTurn?: boolean
  movableNodes?: number[]
  /** 军师思考中：盘面提示，避免像卡住 */
  thinkingLabel?: string | null
}

export function Board({
  board,
  humanSeat,
  selected,
  targets,
  onSelect,
  lastFrom = null,
  lastTo = null,
  yourTurn = false,
  movableNodes = [],
  thinkingLabel = null,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [narrow, setNarrow] = useState(
    typeof window !== 'undefined' && window.matchMedia('(max-width: 520px)').matches,
  )
  const [stageW, setStageW] = useState(360)

  useEffect(() => {
    const sync = () => setNarrow(window.matchMedia('(max-width: 520px)').matches)
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [])

  const vb = useMemo(
    () => (narrow ? phoneBoardView(OPT_CIRCLE_VB) : ([...OPT_CIRCLE_VB] as number[])),
    [narrow],
  )
  const pieceR = narrow ? PIECE_R_BASE * 1.12 : PIECE_R_BASE
  const pieceThick = Math.max(6.5, pieceR * 0.28)
  const emptyTargetR = narrow ? 32 : 24
  const captureTargetR = pieceR + (narrow ? 12 : 8)
  const targetSet = useMemo(() => new Set(targets), [targets])
  const movableSet = useMemo(() => new Set(movableNodes), [movableNodes])

  /** 与正式 H5 一致：你坐的营河沿朝下 */
  const rotDeg = useMemo(
    () => viewRotDeg(humanSeat as 0 | 1 | 2, 'down'),
    [humanSeat],
  )
  const inkUpright = rotDeg ? `rotate(${-rotDeg})` : undefined

  const pieces = useMemo(() => {
    const out: { node: number; piece: number; seat: number }[] = []
    for (let i = 0; i < board.cells.length; i++) {
      const c = board.cells[i]
      if (c.piece === Piece.Empty || c.seat == null) continue
      out.push({ node: i, piece: c.piece, seat: c.seat })
    }
    return out
  }, [board])

  const occupied = useMemo(() => new Map(pieces.map((p) => [p.node, p])), [pieces])
  const ownNodes = useMemo(
    () => pieces.filter((p) => p.seat === humanSeat && !board.eliminated[p.seat]).map((p) => p.node),
    [pieces, humanSeat, board.eliminated],
  )

  /** 己方底线淡底（r=0），与 SanrenBoard showCampTint 一致 */
  const campBaseNodes = useMemo(() => {
    const out: number[] = []
    for (const n of SANREN_MAP.nodes) {
      if (n.camp === humanSeat && n.r === 0) out.push(n.id)
      else if (n.alias?.some((a) => a.camp === humanSeat && a.r === 0)) out.push(n.id)
    }
    return [...new Set(out)]
  }, [humanSeat])

  const measure = useCallback(() => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (rect?.width) setStageW(rect.width)
  }, [])

  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure, narrow, rotDeg])

  const onClick = useCallback(
    (ev: React.MouseEvent<SVGSVGElement>) => {
      const svg = svgRef.current
      if (!svg) return
      measure()
      const pt = svg.createSVGPoint()
      pt.x = ev.clientX
      pt.y = ev.clientY
      const ctm = svg.getScreenCTM()
      if (!ctm) return
      // getScreenCTM 已含 CSS rotate，触点直接落在规则坐标
      const local = pt.matrixTransform(ctm.inverse())
      const hitR = hitRFromStage(stageW || 360, vb[2], 44, Math.max(pieceR * 1.85, 48))
      const hit = resolveTap(local.x, local.y, OPT_CIRCLE_XY, {
        selected,
        targets,
        ownNodes,
        hitR,
        targetHitScale: 1.75,
      })
      if (hit != null) onSelect(hit)
    },
    [measure, stageW, vb, pieceR, selected, targets, ownNodes, onSelect],
  )

  const rotStyle: React.CSSProperties = {
    transform: rotDeg ? `rotate(${rotDeg}deg)` : undefined,
    transformOrigin: 'center center',
  }

  return (
    <div className={`sanren ${yourTurn ? 'your-turn' : ''} ${thinkingLabel ? 'thinking' : ''}`} role="group" aria-label="Three-house Westeros board (fan homage)">
      <div
        className="sanren-stage"
        style={narrow ? { aspectRatio: String(vb[2] / vb[3]) } : undefined}
      >
        <div className="you-chip" aria-hidden>
          Your side · {['Stark', 'Lannister', 'Targaryen'][humanSeat] ?? ''}
        </div>
        {thinkingLabel ? <div className="think-chip">{thinkingLabel}</div> : null}
        <div className="sanren-rot" style={rotStyle}>
          <svg
            ref={svgRef}
            className="sanren-overlay"
            viewBox={vb.join(' ')}
            role="img"
            aria-label="Three-camp circular board hit layer"
            onClick={onClick}
          >
            <defs>
              <filter id="sanrenShadowIdle" x="-50%" y="-40%" width="200%" height="200%">
                <feDropShadow dx="1.2" dy="2.4" stdDeviation="1.4" floodColor="#1a1008" floodOpacity="0.35" />
              </filter>
              <filter id="sanrenShadowLift" x="-80%" y="-70%" width="260%" height="280%">
                <feDropShadow dx="3.5" dy="12" stdDeviation="6.5" floodColor="#1a1008" floodOpacity="0.58" />
                <feDropShadow dx="1.5" dy="4" stdDeviation="2" floodColor="#1a1008" floodOpacity="0.45" />
              </filter>
              <filter id="sanrenEngrave" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="1.1" stdDeviation="0.4" floodColor="#ffffff" floodOpacity="0.65" />
                <feDropShadow dx="0" dy="-0.7" stdDeviation="0.3" floodColor="#1a120c" floodOpacity="0.45" />
              </filter>
              <radialGradient id="sanrenWoodFace" cx="34%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#fffdf6" />
                <stop offset="28%" stopColor="#f7ebcf" />
                <stop offset="68%" stopColor="#e4c898" />
                <stop offset="100%" stopColor="#c9a66e" />
              </radialGradient>
              <linearGradient id="sanrenWoodSide" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#b89562" />
                <stop offset="35%" stopColor="#8f6a3c" />
                <stop offset="75%" stopColor="#6b4a28" />
                <stop offset="100%" stopColor="#4a3018" />
              </linearGradient>
              <linearGradient id="sanrenBevelHilite" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="28%" stopColor="#ffffff" stopOpacity="0.4" />
                <stop offset="70%" stopColor="#ffffff" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="sanrenSpec" cx="32%" cy="26%" r="42%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="55%" stopColor="#ffffff" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
            </defs>

            <BoardFace />

            {campBaseNodes.map((id) => {
              const p = OPT_CIRCLE_XY[id]
              if (!p) return null
              return (
                <circle
                  key={`base-${id}`}
                  cx={p[0]}
                  cy={p[1]}
                  r={pieceR * 0.85}
                  fill="rgba(31, 138, 76, 0.1)"
                  style={{ pointerEvents: 'none' }}
                />
              )
            })}

            {lastFrom != null && OPT_CIRCLE_XY[lastFrom] ? (
              <circle
                cx={OPT_CIRCLE_XY[lastFrom][0]}
                cy={OPT_CIRCLE_XY[lastFrom][1]}
                r={pieceR * 0.55}
                fill="rgba(90, 120, 160, 0.28)"
                style={{ pointerEvents: 'none' }}
              />
            ) : null}
            {lastTo != null && OPT_CIRCLE_XY[lastTo] ? (
              <circle
                cx={OPT_CIRCLE_XY[lastTo][0]}
                cy={OPT_CIRCLE_XY[lastTo][1]}
                r={pieceR + 8}
                fill="none"
                stroke="rgba(90, 120, 160, 0.75)"
                strokeWidth={3.5}
                style={{ pointerEvents: 'none' }}
              />
            ) : null}

            {[...targetSet].map((id) => {
              const p = OPT_CIRCLE_XY[id]
              if (!p) return null
              const cap = occupied.has(id)
              return (
                <g key={`t-${id}`} style={{ pointerEvents: 'none' }}>
                  {cap ? (
                    <circle
                      cx={p[0]}
                      cy={p[1]}
                      r={captureTargetR}
                      fill="rgba(192,57,43,0.2)"
                      stroke="#c0392b"
                      strokeWidth={3.5}
                    />
                  ) : (
                    <>
                      <circle cx={p[0]} cy={p[1]} r={emptyTargetR} fill="rgba(207,58,114,0.16)" />
                      <circle
                        cx={p[0]}
                        cy={p[1]}
                        r={emptyTargetR * 0.42}
                        fill="#cf3a72"
                        stroke="#fff"
                        strokeWidth={2.2}
                      />
                    </>
                  )}
                </g>
              )
            })}

            {pieces.map((p) => {
              const xy = OPT_CIRCLE_XY[p.node] || [0, 0]
              const ink = SEAT_INK[p.seat] || '#1a1a1a'
              const badge = sanrenCampBadge(p.piece, p.seat)
              const elim = !!board.eliminated[p.seat]
              const mine = p.seat === humanSeat
              const canMove = yourTurn && movableSet.has(p.node) && !elim
              const lifted = selected === p.node && !elim
              const dimmed = elim || (yourTurn && !mine && selected == null && !thinkingLabel)
              // thinkingLabel 时不暗对面，避免整盘发灰
              return (
                <g
                  key={`p-${p.node}`}
                  transform={`translate(${xy[0]} ${xy[1]})`}
                  style={{ pointerEvents: 'none' }}
                >
                  {canMove && selected == null ? (
                    <circle
                      className="move-hint"
                      r={pieceR + 8}
                      fill="none"
                      stroke="rgba(31, 138, 76, 0.7)"
                      strokeWidth={2.5}
                      style={{ pointerEvents: 'none' }}
                    />
                  ) : null}
                  <g
                    className={`piece ${lifted ? 'lifted' : ''} ${dimmed ? 'dimmed' : ''} ${canMove ? 'can-move' : ''} ${mine ? 'mine' : 'theirs'}`}
                  >
                    <g transform={inkUpright}>
                      <g filter={lifted ? 'url(#sanrenShadowLift)' : 'url(#sanrenShadowIdle)'}>
                        <circle cy={pieceThick + 1.2} r={pieceR * 0.98} fill="#3d2814" opacity={0.55} />
                        <circle cy={pieceThick} r={pieceR} fill="url(#sanrenWoodSide)" />
                      </g>
                      <circle r={pieceR} fill="url(#sanrenWoodFace)" />
                      <circle r={pieceR - 1.2} fill="url(#sanrenSpec)" />
                      <circle
                        r={pieceR - 0.5}
                        fill="none"
                        stroke="#8a6a3e"
                        strokeWidth={2}
                        opacity={0.9}
                      />
                      <circle
                        r={pieceR - 2.8}
                        fill="none"
                        stroke="url(#sanrenBevelHilite)"
                        strokeWidth={3.6}
                      />
                      <circle
                        r={pieceR - 6.2}
                        fill="none"
                        stroke="#c4a87a"
                        strokeWidth={1.35}
                        opacity={0.85}
                      />
                      <circle r={pieceR - 7.6} fill="none" stroke={ink} strokeWidth={1.25} opacity={0.5} />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        y={0.6}
                        fill={ink}
                        fontSize={pieceR * 1.18}
                        fontWeight={700}
                        fontFamily={FACE}
                        filter="url(#sanrenEngrave)"
                      >
                        {sanrenPieceLabel(p.piece, p.seat)}
                      </text>
                      {badge ? (
                        <text
                          x={pieceR * 0.46}
                          y={pieceR * 0.52}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={ink}
                          fontSize={pieceR * 0.38}
                          fontWeight={700}
                          fontFamily={FACE}
                          stroke="#efe4c8"
                          strokeWidth={pieceR * 0.1}
                          paintOrder="stroke fill"
                        >
                          {badge}
                        </text>
                      ) : null}
                    </g>
                  </g>
                </g>
              )
            })}

            <rect
              x={vb[0]}
              y={vb[1]}
              width={vb[2]}
              height={vb[3]}
              fill="transparent"
              style={{ cursor: 'pointer' }}
            />
          </svg>
        </div>
      </div>
    </div>
  )
}
