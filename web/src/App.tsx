import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyMove,
  initialBoard,
  legalMoves,
  Piece,
  winner,
  type BoardState,
  type LegalMove,
} from './lib/rules/index'
import { Board } from './Board'
import {
  askJunshiAdvice,
  balanceRows,
  campStrength,
  endgameChronicle,
  explainMove,
  junshiTag,
  rankCandidates,
  SEAT_NAME,
} from './junshi'
import {
  aliveSeats,
  allyOf,
  emptyDiplo,
  onCapture,
  proposeAlliance,
  recordEvent,
  tickDiplomacy,
  type ChronEvent,
  type DiploState,
  type Seat,
} from './diplomacy'
import { brainMove, brainOnline, brainSpeak, warmBrain, type BrainSource } from './brain'
import { SCENARIOS, type Scenario } from './scenarios'
import { reportToBlobUrl, type ReportInput } from './reportCard'
import {
  clearHire,
  fetchHireConfig,
  loadHire,
  saveHire,
  unlockDemo,
  payHireWithWallet,
  verifyHire,
  type HireConfig,
  type HireStatus,
} from './hire'
import {
  boardHashHex,
  fetchEscrowConfig,
  randomTableId,
  requestSettleIntent,
  submitSettle,
  type EscrowConfig,
  type SettleIntent,
} from './escrow'

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

type Mode = 'home' | 'play' | 'watch'
type Bubble = { seat: Seat | null; who: string; text: string; source?: BrainSource; kind?: 'betray' | 'pact' }
type LogRow = { ply: number; who: string; seat: Seat; desc: string; source: BrainSource | 'you' }
type Quote = { who: string; line: string; source: BrainSource }

const SHARE_URL = 'www.sanguoxiangqi.cn/celo-junshi'
const ONBOARD_KEY = 'junshi.onboarded.celo.v1'

const ONBOARD_STEPS = [
  { title: 'You move first', body: 'Your camp is at the bottom. Green-ringed pieces can move — tap one, then a pink square.' },
  { title: 'Two counselors opposite', body: 'Stark·Jon is honor-bound; Lannister·Tyrion deals in pacts; Targaryen·Daenerys brings fire. They move alone — and may betray you.' },
  { title: 'Send an envoy', body: 'On your turn tap “Send envoy”. If you grow too strong, your ally may flip — classic balance of power.' },
]

export default function App() {
  const [mode, setMode] = useState<Mode>('home')
  const [humanSeat, setHumanSeat] = useState<Seat>(1)
  const [seatPick, setSeatPick] = useState<Seat>(1)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [board, setBoard] = useState<BoardState | null>(null)
  const [diplo, setDiplo] = useState<DiploState>(emptyDiplo())
  const [selected, setSelected] = useState<number | null>(null)
  const [targets, setTargets] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [thinking, setThinking] = useState<Seat | null>(null)
  const [bubble, setBubble] = useState<Bubble>({
    seat: null,
    who: "The Small Council",
    text: 'Two counselors share a table: strike the strong, spare the weak for now. Sit one house and watch them pact — or betray.',
  })
  const [log, setLog] = useState<LogRow[]>([])
  const [lastFrom, setLastFrom] = useState<number | null>(null)
  const [lastTo, setLastTo] = useState<number | null>(null)
  const [lastSource, setLastSource] = useState<BrainSource | null>(null)
  const [envoyOpen, setEnvoyOpen] = useState(false)
  const [lastEnvoyPly, setLastEnvoyPly] = useState(-99)
  const [onboard, setOnboard] = useState<number | null>(null)
  const [watchDone, setWatchDone] = useState(false)
  const [report, setReport] = useState<string | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [hire, setHire] = useState<HireStatus>(() => loadHire())
  const [hireCfg, setHireCfg] = useState<HireConfig | null>(null)
  const [hireTx, setHireTx] = useState('')
  const [hireBusy, setHireBusy] = useState(false)
  const [hireMsg, setHireMsg] = useState('')
  const [hireAdvanced, setHireAdvanced] = useState(false)
  const [escrowCfg, setEscrowCfg] = useState<EscrowConfig | null>(null)
  const [escrowMsg, setEscrowMsg] = useState('')
  const [escrowBusy, setEscrowBusy] = useState(false)
  const [escrowIntent, setEscrowIntent] = useState<SettleIntent | null>(null)
  const [escrowTx, setEscrowTx] = useState<string | null>(null)

  const boardRef = useRef<BoardState | null>(null)
  const logRef = useRef<LogRow[]>([])
  const diploRef = useRef<DiploState>(emptyDiplo())
  const humanRef = useRef<Seat | null>(1)
  const quotesRef = useRef<Quote[]>([])
  const scenarioRef = useRef<Scenario | null>(null)
  const aiGen = useRef(0)

  const setB = (b: BoardState | null) => {
    boardRef.current = b
    setBoard(b)
  }
  const setD = (d: DiploState) => {
    diploRef.current = d
    setDiplo(d)
  }

  useEffect(() => {
    warmBrain()
    void fetchHireConfig().then((c) => setHireCfg(c))
    void fetchEscrowConfig().then((c) => setEscrowCfg(c))
    return () => void (aiGen.current += 1)
  }, [])

  function moveSourceCounts() {
    const rows = logRef.current
    let you = 0
    let counselor = 0
    let local = 0
    for (const r of rows) {
      if (r.source === 'you') you++
      else if (r.source === 'deepseek') counselor++
      else local++
    }
    return { you, counselor, local }
  }

  async function prepareEscrowSettle(reason: 0 | 1 | 2) {
    const b = boardRef.current
    if (!b) return
    const w = winner(b) as Seat | null
    setEscrowBusy(true)
    setEscrowMsg('')
    setEscrowTx(null)
    try {
      const tableId = await randomTableId()
      const boardHash = await boardHashHex({
        ply: b.ply,
        turn: b.turn,
        eliminated: b.eliminated,
        cells: b.cells.map((c) => ({ p: c.piece, s: c.seat })),
        reason,
      })
      // Demo: winner address is hire payer placeholder; seats are off-chain indices.
      // Oracle message binds boardHash; on-chain payout seats are set when the table was opened.
      const winnerAddr =
        (hire.payer as string | undefined) ||
        '0xB675d67909185f5E983EC51b2AED14667eA31b33'
      const eliminated = b.eliminated.map((x) => !!x) as boolean[]
      if (w != null) {
        // mark non-winners eliminated for the oracle message
        for (let i = 0; i < 3; i++) if (i !== w) eliminated[i] = true
        eliminated[w] = false
      }
      const intent = await requestSettleIntent({
        tableId,
        boardHash,
        winner: winnerAddr,
        eliminated,
        reason,
      })
      setEscrowIntent(intent.ok ? intent : null)
      setEscrowMsg(
        intent.ok
          ? `Oracle signed settle (${reason === 2 ? 'resign' : reason === 1 ? 'elim' : 'endgame'}). Submit on-chain when the table is funded.`
          : intent.error || 'settle-intent failed',
      )
    } finally {
      setEscrowBusy(false)
    }
  }

  async function broadcastEscrowSettle() {
    if (!escrowIntent?.ok) return
    setEscrowBusy(true)
    const r = await submitSettle({
      tableId: escrowIntent.tableId,
      boardHash: escrowIntent.boardHash,
      winner: escrowIntent.winner,
      eliminated: escrowIntent.eliminated,
      reason: escrowIntent.reason,
    })
    setEscrowBusy(false)
    if (!r.ok) {
      setEscrowMsg(r.error || 'submit failed')
      return
    }
    setEscrowTx(r.txHash || null)
    setEscrowMsg(`Settled on-chain · ${r.txHash?.slice(0, 10)}…`)
  }

  function resignGame() {
    const b = boardRef.current
    if (!b || mode !== 'play') return
    // Mark human house eliminated by capturing narrative — board has no resign helper,
    // so we end the play session and treat remaining strongest AI as winner for escrow.
    const others = aliveSeats(b).filter((s) => s !== humanSeat)
    const w = others[0] ?? null
    setBubble({
      seat: humanSeat,
      who: `You·${SEAT_NAME[humanSeat]}`,
      text: 'You resign the seat. Counselors claim the table.',
    })
    pushLog({
      ply: b.ply,
      who: `You·${SEAT_NAME[humanSeat]}`,
      seat: humanSeat,
      desc: 'resign',
      source: 'you',
    })
    if (w != null) {
      const next = {
        ...b,
        eliminated: b.eliminated.map((e, i) => e || i === humanSeat) as [boolean, boolean, boolean],
      }
      // If only one left, winner() will see it on next render if we eliminate human and one more —
      // for two remaining, leave as unfinished watch; for escrow we still sign resign.
      setB(next)
    }
    setBusy(true)
    void prepareEscrowSettle(2)
  }

  async function onVerifyHire() {
    setHireBusy(true)
    setHireMsg('')
    const r = await verifyHire(hireTx.trim())
    setHireBusy(false)
    if (!r.ok) {
      setHireMsg(r.error || 'verify failed')
      return
    }
    const next = { hired: true, demo: !!r.demo, txHash: hireTx.trim(), payer: r.payer, checkedAt: Date.now() }
    saveHire(next)
    setHire(next)
    setHireMsg('Hire confirmed — you can start sitting')
  }

  async function onPayWithWallet() {
    if (!hireCfg) {
      setHireMsg('Hire config not loaded — retry in a moment')
      return
    }
    setHireBusy(true)
    setHireMsg('Confirm in your wallet…')
    const r = await payHireWithWallet(hireCfg)
    setHireBusy(false)
    if (!r.ok) {
      setHireMsg(r.error || 'payment failed')
      if (r.txHash) setHireTx(r.txHash)
      return
    }
    setHire(loadHire())
    if (r.txHash) setHireTx(r.txHash)
    setHireMsg(
      r.method === 'usdt'
        ? `Paid ${hireCfg.priceUsdt} USDT (tagged) — unlocked`
        : 'Paid tagged CELO tip — unlocked',
    )
  }

  async function onDemoUnlock() {
    setHireBusy(true)
    setHireMsg('')
    const r = await unlockDemo()
    setHireBusy(false)
    if (!r.ok) {
      setHireMsg(r.error || 'demo unlock failed')
      return
    }
    setHire(loadHire())
    setHireMsg('Local demo unlocked (not scored)')
  }

  const pushLog = (row: LogRow) =>
    setLog((l) => {
      const next = [row, ...l].slice(0, 40)
      logRef.current = next
      return next
    })
  const pushQuote = (q: Quote) => {
    quotesRef.current = [...quotesRef.current, q].slice(-30)
  }

  /** Settle diplomacy; big events ask DeepSeek for a line */
  const settleDiplomacy = useCallback(async (b: BoardState, gen: number, mover: Seat, capturedSeat: Seat | null, defeated: Seat | null) => {
    const hs = humanRef.current
    let d = diploRef.current
    const cap = onCapture(b, d, mover, capturedSeat, hs)
    d = cap.next
    if (defeated != null) {
      d = recordEvent(d, { ply: b.ply, kind: 'elim', seat: mover, text: `${SEAT_NAME[mover]} eliminates ${SEAT_NAME[defeated]}` })
    }
    const tick = tickDiplomacy(b, d, hs)
    d = tick.next
    setD(d)
    const events: ChronEvent[] = [...cap.events, ...tick.events]
    for (const ev of events) {
      if (gen !== aiGen.current) return
      if (ev.kind === 'betray' && ev.seat != null && ev.seat !== hs) {
        setThinking(ev.seat)
        const r = await brainSpeak(b, ev.seat, d, 'betray', ev.text)
        if (gen !== aiGen.current) return
        setThinking(null)
        const text = r?.line ?? `${ev.text}。`
        setBubble({ seat: ev.seat, who: junshiTag(ev.seat), text, source: r ? 'deepseek' : 'local', kind: 'betray' })
        pushQuote({ who: junshiTag(ev.seat), line: text, source: r ? 'deepseek' : 'local' })
        await sleep(1800)
      } else if (ev.kind === 'coalition') {
        const al = d.alliances.find((a) => a.by === 'junshi')
        const speaker = (al?.a ?? 0) as Seat
        setThinking(speaker)
        const r = await brainSpeak(b, speaker, d, 'reply', ev.text, 'accept')
        if (gen !== aiGen.current) return
        setThinking(null)
        const text = r?.line ?? `${ev.text}。`
        setBubble({ seat: speaker, who: junshiTag(speaker), text, source: r ? 'deepseek' : 'local', kind: 'pact' })
        pushQuote({ who: junshiTag(speaker), line: text, source: r ? 'deepseek' : 'local' })
        await sleep(1600)
      } else if (ev.kind === 'betray' || ev.kind === 'expire') {
        setBubble({ seat: null, who: 'Scout', text: ev.text, kind: ev.kind === 'betray' ? 'betray' : undefined })
        await sleep(900)
      }
    }
  }, [])

  const highlightPly = (d: DiploState) =>
    d.chronicle.find((e) => (e.kind === 'betray' || e.kind === 'coalition') && e.ply > 0)?.ply ??
    d.chronicle.find((e) => e.kind === 'coalition')?.ply ??
    null

  const runAi = useCallback(async () => {
    const gen = ++aiGen.current
    const watch = humanRef.current == null
    let b = boardRef.current
    if (!b) return
    setBusy(true)
    while (b && winner(b) == null) {
      if (gen !== aiGen.current) return
      const hs = humanRef.current
      if (hs != null && b.turn === hs) break
      if (watch && scenarioRef.current) {
        const sc = scenarioRef.current
        const hl = highlightPly(diploRef.current)
        if (b.ply >= sc.maxPlies || (hl != null && b.ply >= hl + sc.afterHighlightPlies)) break
      }
      const seat = b.turn as Seat
      const moves = legalMoves(b, seat)
      if (!moves.length) break
      const d = diploRef.current
      const cands = rankCandidates(b, seat, moves, d, 3)
      setThinking(seat)
      let reply: Awaited<ReturnType<typeof brainMove>> = null
      if (watch) {
        await sleep(360)
      } else {
        // brief pause so the board animates; move as soon as DeepSeek returns
        ;[reply] = await Promise.all([brainMove(b, seat, d, cands), sleep(280)])
      }
      if (gen !== aiGen.current) return
      setThinking(null)
      b = boardRef.current
      if (!b) return
      const cand = cands[reply?.pick ?? 0] ?? cands[0]!
      const res = applyMove(b, seat, cand.move.from, cand.move.to)
      const before = b
      b = res.board
      setB(b)
      setLastFrom(cand.move.from.x)
      setLastTo(cand.move.to.x)
      const source: BrainSource = reply ? 'deepseek' : 'local'
      if (!watch) setLastSource(source)
      const text = reply?.line ?? explainMove(before, seat, cand.move, res.captured, d, '').trim()
      setBubble({ seat, who: junshiTag(seat), text, source })
      if (reply) pushQuote({ who: junshiTag(seat), line: reply.line, source })
      pushLog({ ply: b.ply, who: junshiTag(seat), seat, desc: cand.desc, source })
      await settleDiplomacy(b, gen, seat, res.capturedSeat as Seat | null, res.defeated as Seat | null)
      b = boardRef.current
      if (!watch) await sleep(240)
    }
    if (gen !== aiGen.current) return
    setBusy(false)
    setThinking(null)
    setSelected(null)
    setTargets([])
    if (watch) setWatchDone(true)
  }, [settleDiplomacy])

  const playHuman = useCallback(
    async (m: LegalMove) => {
      const b = boardRef.current
      if (!b) return
      const before = b
      const res = applyMove(b, humanSeat, m.from, m.to)
      setB(res.board)
      setSelected(null)
      setTargets([])
      setLastFrom(m.from.x)
      setLastTo(m.to.x)
      setEnvoyOpen(false)
      setBubble({ seat: humanSeat, who: 'You', text: explainMove(before, humanSeat, m, res.captured, diploRef.current, '') })
      const lab = res.captured !== Piece.Empty ? 'capture' : 'reposition'
      pushLog({ ply: res.board.ply, who: `You·${SEAT_NAME[humanSeat]}`, seat: humanSeat, desc: lab, source: 'you' })
      const gen = aiGen.current
      setBusy(true)
      await settleDiplomacy(res.board, gen, humanSeat, res.capturedSeat as Seat | null, res.defeated as Seat | null)
      if (gen !== aiGen.current) return
      void runAi()
    },
    [humanSeat, runAi, settleDiplomacy],
  )

  const onNode = useCallback(
    (node: number) => {
      const b = boardRef.current
      if (mode !== 'play' || !b || winner(b) != null) return
      if (busy || b.turn !== humanSeat) {
        setBubble({
          seat: null,
          who: 'Hint',
          text: thinking != null ? `${junshiTag(thinking)} is still moving — wait a beat.` : 'Wait for the counselor, then it is your turn.',
        })
        return
      }
      const moves = legalMoves(b, humanSeat)
      if (selected != null && targets.includes(node)) {
        const m = moves.find((x: LegalMove) => x.from.x === selected && x.to.x === node)
        if (m) void playHuman(m)
        return
      }
      const cell = b.cells[node]
      if (cell.seat === humanSeat && cell.piece !== Piece.Empty) {
        const next = moves.filter((mv: LegalMove) => mv.from.x === node).map((mv: LegalMove) => mv.to.x)
        if (!next.length) {
          setBubble({ seat: humanSeat, who: 'Hint', text: 'That piece has no move — try another green-ringed piece.' })
          setSelected(null)
          setTargets([])
          return
        }
        setSelected(node)
        setTargets(next)
        return
      }
      if (cell.seat != null && cell.piece !== Piece.Empty) {
        setBubble({
          seat: null,
          who: 'Hint',
          text: `That piece belongs to ${SEAT_NAME[cell.seat as Seat]}. Tap a green-ringed piece of yours.`,
        })
      } else if (selected != null) {
        setBubble({ seat: null, who: 'Hint', text: 'Wrong square. Tap a green-ringed piece, then a pink landing.' })
      } else {
        setBubble({ seat: null, who: 'Hint', text: 'Tap a green-ringed piece first, then a pink landing.' })
      }
      setSelected(null)
      setTargets([])
    },
    [busy, humanSeat, mode, playHuman, selected, targets, thinking],
  )

  function resetCommon() {
    aiGen.current += 1
    quotesRef.current = []
    setLog([])
    setSelected(null)
    setTargets([])
    setLastFrom(null)
    setLastTo(null)
    setLastSource(null)
    setEnvoyOpen(false)
    setLastEnvoyPly(-99)
    setWatchDone(false)
    setReport(null)
    setThinking(null)
  }

  function start() {
    if (!loadHire().hired) {
      setHireMsg('Pay the Celo hire fee first (or use local demo unlock)')
      return
    }
    resetCommon()
    const seat = seatPick
    humanRef.current = seat
    scenarioRef.current = null
    setScenario(null)
    setHumanSeat(seat)
    // Sitting privilege: you move first so the opening is not confusing.
    const b = initialBoard()
    b.turn = seat
    setB(b)
    setD(emptyDiplo())
    setMode('play')
    setBusy(false)
    const others = ([0, 1, 2] as const).filter((i) => i !== seat).map((i) => junshiTag(i))
    setBubble({
      seat: seat,
      who: 'Your move',
      text: `You sit ${SEAT_NAME[seat]} — move first. Green rings are yours: tap a piece, then a pink square. Facing ${others.join(' & ')}.`,
    })
    if (!localStorage.getItem(ONBOARD_KEY)) setOnboard(0)
  }

  function startScenario(sc: Scenario) {
    resetCommon()
    humanRef.current = null
    scenarioRef.current = sc
    setScenario(sc)
    setHumanSeat(sc.viewSeat)
    const { board: b, diplo: d0 } = sc.build()
    setB(b)
    const t = tickDiplomacy(b, d0, null)
    setD(t.next)
    setMode('watch')
    setBubble({ seat: null, who: 'Quick watch', text: `${sc.title}: ${sc.blurb}` })
    void (async () => {
      await sleep(1400)
      await settleOpening(t.events)
      void runAi()
    })()
  }

  async function settleOpening(events: ChronEvent[]) {
    const gen = aiGen.current
    for (const ev of events) {
      if (ev.kind !== 'coalition') continue
      const d = diploRef.current
      const b = boardRef.current!
      const al = d.alliances.find((a) => a.by === 'junshi')
      const speaker = (al?.a ?? 0) as Seat
      setThinking(speaker)
      const r = await brainSpeak(b, speaker, d, 'reply', ev.text, 'accept')
      if (gen !== aiGen.current) return
      setThinking(null)
      const text = r?.line ?? `${ev.text}。`
      setBubble({ seat: speaker, who: junshiTag(speaker), text, source: r ? 'deepseek' : 'local', kind: 'pact' })
      pushQuote({ who: junshiTag(speaker), line: text, source: r ? 'deepseek' : 'local' })
      await sleep(1600)
    }
  }

  function goHome() {
    resetCommon()
    setB(null)
    setD(emptyDiplo())
    setBusy(false)
    setMode('home')
  }

  function ask() {
    const b = boardRef.current
    if (!b) return
    const seat = b.turn as Seat
    setBubble({ seat: null, who: 'Staff advice', text: askJunshiAdvice(b, seat, legalMoves(b, seat), diploRef.current).replace('[Staff] ', '') })
  }

  async function sendEnvoy(target: Seat) {
    const b = boardRef.current
    if (!b) return
    setEnvoyOpen(false)
    setLastEnvoyPly(b.ply)
    const third = ([0, 1, 2] as const).find((i) => i !== humanSeat && i !== target)!
    const verdict = proposeAlliance(b, diploRef.current, humanSeat, target)
    setD(verdict.next)
    const gen = aiGen.current
    setBusy(true)
    setThinking(target)
    setBubble({ seat: humanSeat, who: 'You', text: `Envoy to ${SEAT_NAME[target]}: join us against ${SEAT_NAME[third]}.` })
    const event = `${SEAT_NAME[humanSeat]} sends an envoy to ally against ${SEAT_NAME[third]}; read: ${verdict.reason}`
    const [r] = await Promise.all([
      brainSpeak(b, target, verdict.next, 'reply', event, verdict.accept ? 'accept' : 'reject'),
      sleep(700),
    ])
    if (gen !== aiGen.current) return
    setThinking(null)
    setBusy(false)
    const fallback = verdict.accept ? `${verdict.reason} — the pact stands.` : `${verdict.reason} — we decline.`
    const text = r?.line ?? fallback
    setBubble({
      seat: target,
      who: `${junshiTag(target)}${verdict.accept ? ' · accepts' : ' · refuses'}`,
      text,
      source: r ? 'deepseek' : 'local',
      kind: verdict.accept ? 'pact' : undefined,
    })
    pushQuote({ who: junshiTag(target), line: text, source: r ? 'deepseek' : 'local' })
  }

  async function makeReport() {
    const b = boardRef.current
    if (!b) return
    const w = winner(b) as Seat | null
    const s = campStrength(b)
    const quotes = quotesRef.current
      .slice()
      .sort((x, y) => (y.source === 'deepseek' ? 1 : 0) - (x.source === 'deepseek' ? 1 : 0) || y.line.length - x.line.length)
    const counts = moveSourceCounts()
    const input: ReportInput = {
      subtitle: mode === 'watch' && scenario ? `Watch · ${scenario.title}` : `You sat ${SEAT_NAME[humanSeat]}`,
      verdict: endgameChronicle(b, mode === 'play' ? humanSeat : null, w, diploRef.current).split(' Diplomacy:')[0]!,
      ply: b.ply,
      power: aliveSeats(b).map((seat) => ({ seat, value: Math.round(s[seat] / 100) })),
      chronicle: diploRef.current.chronicle,
      quotes,
      moveSources: counts,
      url: SHARE_URL,
    }
    if (report) URL.revokeObjectURL(report)
    setReport(await reportToBlobUrl(input))
  }

  useEffect(() => {
    if (mode === 'watch' && watchDone) void makeReport()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, watchDone])

  const w = board ? (winner(board) as Seat | null) : null
  const ended = w != null || (mode === 'watch' && watchDone)
  const rows = board ? balanceRows(board, diplo) : []
  const myAlly = allyOf(diplo, humanSeat)
  const canEnvoy =
    mode === 'play' &&
    board != null &&
    !busy &&
    w == null &&
    board.turn === humanSeat &&
    myAlly == null &&
    aliveSeats(board).length === 3 &&
    board.ply - lastEnvoyPly >= 3
  const online = brainOnline()
  const yourTurn =
    mode === 'play' && board != null && !busy && w == null && board.turn === humanSeat
  const movableNodes = yourTurn && board ? legalMoves(board, humanSeat).map((m) => m.from.x).filter((v, i, a) => a.indexOf(v) === i) : []
  const envoyWhy = !board
    ? ''
    : busy || board.turn !== humanSeat
      ? 'Send an envoy on your turn'
      : myAlly != null
        ? `Already allied with ${SEAT_NAME[myAlly]}`
        : aliveSeats(board).length < 3
          ? 'Only two camps left — no pact needed'
          : board.ply - lastEnvoyPly < 3
            ? 'Envoy just sent — wait a few moves'
            : 'Invite a counselor to hit the third camp'

  return (
    <div id="app">
      <header className="top">
        <div>
          <h1>Counselor's Table</h1>
          <p className="tag">Ice & Fire intrigue · Celo hire & capped session</p>
        </div>
        {mode === 'home' ? (
          <a className="link" href="https://www.loops.house/agents-open-for-business" target="_blank" rel="noreferrer">
            Agents Open
          </a>
        ) : (
          <button className="btn ghost small" type="button" onClick={goHome}>
            Back
          </button>
        )}
      </header>

      {mode === 'home' ? (
        <>
          <section className="card hero">
            <h2>Hire a counselor (Celo)</h2>
            <p className="muted">
              The board stays off-chain; chain does <strong>DeskEscrow</strong> (lock / auto-pay / over-limit approve),{' '}
              <strong>ERC-8004 identity</strong>, a <strong>tagged hire fee</strong>, and <strong>Altana</strong> session limits.
              Unverified counselors cannot charge. Pieces read as K/R/N/B/G/C/P; moves stay inside legalMoves.
            </p>
            {escrowCfg?.escrow ? (
              <p className="muted small">
                DeskEscrow:{' '}
                <a className="link" href={`https://celoscan.io/address/${escrowCfg.escrow}`} target="_blank" rel="noreferrer">
                  {escrowCfg.escrow.slice(0, 10)}…
                </a>
                {' · '}
                {escrowCfg.token}
                {escrowCfg.evidence ? ' · mainnet evidence on file' : ''}
              </p>
            ) : null}
            <div className="hire-box">
              <div className="muted small">
                Self: {hireCfg == null ? '…' : hireCfg.selfVerified ? 'verified — can charge' : 'unverified (no fee)'}
                {' · '}
                Tag: {hireCfg?.attributionTagPresent ? 'set' : 'missing'}
                {hireCfg?.agentId ? ` · agent #${hireCfg.agentId}` : ''}
                {hireCfg?.priceUsdt ? ` · ${hireCfg.priceUsdt} USD₮` : ''}
              </div>
              {hire.hired ? (
                <p className="hire-ok">
                  Hired{hire.demo ? ' (demo, not scored)' : ''}
                  {hire.txHash ? (
                    <>
                      {' · '}
                      <a className="link" href={`https://celoscan.io/tx/${hire.txHash}`} target="_blank" rel="noreferrer">
                        {hire.txHash.slice(0, 10)}…
                      </a>
                    </>
                  ) : null}
                  <button
                    className="btn ghost small"
                    type="button"
                    onClick={() => {
                      clearHire()
                      setHire(loadHire())
                      setHireMsg('')
                    }}
                  >
                    Clear
                  </button>
                </p>
              ) : (
                <>
                  <p className="muted small hire-steps">
                    1. Independent wallet on Celo → 2. Need ~{hireCfg?.priceUsdt || '0.01'}{' '}
                    <strong>USDT</strong> (native CELO tip fails on EIP-7702 PayTo) → 3. Tap pay
                    (auto-tags) → 4. Start sitting.
                  </p>
                  <div className="actions hire-actions">
                    <button
                      className="btn primary hire-pay"
                      type="button"
                      disabled={hireBusy || !hireCfg?.payTo}
                      onClick={() => void onPayWithWallet()}
                    >
                      {hireBusy ? 'Waiting for wallet…' : `Pay hire with wallet`}
                    </button>
                    {hireCfg?.allowDemo ? (
                      <button className="btn ghost" type="button" disabled={hireBusy} onClick={() => void onDemoUnlock()}>
                        Local demo
                      </button>
                    ) : null}
                  </div>
                  <button className="link hire-advanced-toggle" type="button" onClick={() => setHireAdvanced((v) => !v)}>
                    {hireAdvanced ? 'Hide paste-tx' : 'Already paid? Paste tx hash'}
                  </button>
                  {hireAdvanced ? (
                    <>
                      <label className="field">
                        <span>Hire tx hash</span>
                        <input
                          value={hireTx}
                          onChange={(e) => setHireTx(e.target.value)}
                          placeholder="0x…"
                          spellCheck={false}
                        />
                      </label>
                      <div className="actions">
                        <button
                          className="btn envoy"
                          type="button"
                          disabled={hireBusy || !hireTx.trim()}
                          onClick={() => void onVerifyHire()}
                        >
                          Verify & unlock
                        </button>
                      </div>
                    </>
                  ) : null}
                </>
              )}
              {hireMsg ? <p className="muted small">{hireMsg}</p> : null}
            </div>
            <label className="field">
              <span>Your camp</span>
              <select value={seatPick} onChange={(e) => setSeatPick(Number(e.target.value) as Seat)}>
                <option value={0}>Stark (vs Lannister·Tyrion, Targaryen·Daenerys)</option>
                <option value={1}>Lannister (vs Stark·Jon, Targaryen·Daenerys)</option>
                <option value={2}>Targaryen (vs Stark·Jon, Lannister·Tyrion)</option>
              </select>
            </label>
            <button className="btn primary" type="button" onClick={start} disabled={!hire.hired}>
              Start sitting
            </button>
          </section>
          <section className="card">
            <h2>30-second Game of Thrones diplomacy</h2>
            <p className="muted">All three houses AI-driven — skip to betrayal highlights, then auto report art.</p>
            <div className="scenarios">
              {SCENARIOS.map((sc) => (
                <button key={sc.id} className="scenario" type="button" onClick={() => startScenario(sc)}>
                  <strong>{sc.title}</strong>
                  <span>{sc.blurb}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : (
        <section>
          <div className="hud card">
            <div className="hud-top">
              <div className={`turn ${yourTurn ? 'yours' : ''}`}>
                {w != null
                  ? `End · ${SEAT_NAME[w]} wins`
                  : mode === 'watch'
                    ? watchDone
                      ? 'Watch finished'
                      : `Watch · ${scenario?.title ?? ''}`
                    : yourTurn
                      ? 'Your turn'
                      : thinking != null
                        ? `${junshiTag(thinking)} moving…`
                        : `Turn: ${board ? SEAT_NAME[board.turn] : ''}`}
              </div>
              <span className={`ai-badge ${online ? 'on' : 'off'}`} title="Counselor brain">
                {mode === 'watch'
                  ? 'Fast-forward · DeepSeek lines'
                  : lastSource === 'local' || !online
                    ? 'Local fallback'
                    : 'DeepSeek pick'}
              </span>
            </div>
            <div className="muted small">
              {board ? `Ply ${board.ply}` : ''}
              {mode === 'play' ? ` · You hold ${SEAT_NAME[humanSeat]} (first)` : ''}
              {myAlly != null && mode === 'play' ? ` · Allied with ${SEAT_NAME[myAlly]}` : ''}
            </div>

            <div className="bars" aria-label="Power balance">
              {rows.map((r) => (
                <div key={r.seat} className={`bar-row seat-${r.seat}`}>
                  <span className="bar-name">
                    {SEAT_NAME[r.seat]}
                    <em>{mode === 'play' && r.seat === humanSeat ? 'you' : junshiTag(r.seat).split('·')[1]}</em>
                  </span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ width: `${r.pct}%` }} />
                  </span>
                  <span className="bar-val">{r.value}</span>
                  {r.ally != null ? <span className="bar-ally">+{SEAT_NAME[r.ally]}</span> : null}
                </div>
              ))}
            </div>

            {mode === 'play' ? (
              <div className="actions">
                <button className="btn" type="button" onClick={ask} disabled={busy}>
                  Staff advice
                </button>
                <button
                  className="btn envoy"
                  type="button"
                  disabled={!canEnvoy}
                  title={envoyWhy}
                  onClick={() => setEnvoyOpen((v) => !v)}
                >
                  Send envoy
                </button>
                <button className="btn ghost" type="button" onClick={start}>
                  New game
                </button>
                <button
                  className="btn ghost"
                  type="button"
                  disabled={busy || w != null}
                  onClick={() => resignGame()}
                >
                  Resign
                </button>
              </div>
            ) : null}
            {envoyOpen && board ? (
              <div className="envoy-pick">
                {aliveSeats(board)
                  .filter((i) => i !== humanSeat)
                  .map((t) => {
                    const third = ([0, 1, 2] as const).find((i) => i !== humanSeat && i !== t)!
                    return (
                      <button key={t} className="btn" type="button" onClick={() => void sendEnvoy(t)}>
                        Ally {SEAT_NAME[t]} vs {SEAT_NAME[third]}
                      </button>
                    )
                  })}
              </div>
            ) : null}
          </div>

          <div className={`bubble card ${bubble.kind ?? ''}`} aria-live="polite">
            <div className={`avatar seat-${bubble.seat ?? 'x'}`}>{bubble.seat != null ? SEAT_NAME[bubble.seat].slice(0, 3) : 'CX'}</div>
            <div className="bubble-body">
              <div className="bubble-who">
                {thinking != null ? `${junshiTag(thinking)} thinking…` : bubble.who}
                {bubble.source === 'deepseek' && thinking == null ? <span className="src">DeepSeek</span> : null}
              </div>
              <div className="bubble-text">{bubble.text}</div>
            </div>
          </div>

          <div className="board-wrap card">
            {board ? (
              <Board
                board={board}
                humanSeat={humanSeat}
                selected={selected}
                targets={targets}
                onSelect={onNode}
                lastFrom={lastFrom}
                lastTo={lastTo}
                yourTurn={yourTurn}
                movableNodes={movableNodes}
                thinkingLabel={
                  thinking != null ? `${junshiTag(thinking)} thinking…` : null
                }
              />
            ) : null}
            <p className="hint muted">
              {mode === 'play'
                ? yourTurn
                  ? selected != null
                    ? 'Tap a pink square to move; tap elsewhere to cancel.'
                    : 'Tap a green-ringed piece, then a pink landing.'
                  : 'Counselor turn — waiting.'
                : 'Watching: all three camps are AI-driven.'}
            </p>
          </div>

          {ended && board ? (
            <div className="card end" role="status">
              <strong>Raven Dispatch</strong>
              <p>{endgameChronicle(board, mode === 'play' ? humanSeat : null, w, diplo)}</p>
              <p className="muted small">
                Move sources — you {moveSourceCounts().you} · counselor {moveSourceCounts().counselor} · local{' '}
                {moveSourceCounts().local}
              </p>
              <div className="actions">
                <button className="btn" type="button" onClick={() => void makeReport()}>
                  Make report art
                </button>
                <button
                  className="btn"
                  type="button"
                  disabled={escrowBusy}
                  onClick={() => void prepareEscrowSettle(0)}
                >
                  Sign escrow settle
                </button>
                {escrowIntent?.ok ? (
                  <button className="btn ghost light" type="button" disabled={escrowBusy} onClick={() => void broadcastEscrowSettle()}>
                    Broadcast settle
                  </button>
                ) : null}
                <button className="btn ghost light" type="button" onClick={mode === 'play' ? start : () => scenario && startScenario(scenario)}>
                  New game
                </button>
              </div>
              {escrowMsg ? <p className="muted small">{escrowMsg}</p> : null}
              {escrowTx ? (
                <p className="muted small">
                  <a className="link" href={`https://celoscan.io/tx/${escrowTx}`} target="_blank" rel="noreferrer">
                    Celoscan settle
                  </a>
                </p>
              ) : null}
            </div>
          ) : null}

          {log.length ? (
            <div className="card log">
              <button className="log-toggle" type="button" onClick={() => setLogOpen((v) => !v)}>
                <strong>Move log</strong>
                <span>{logOpen ? 'Hide' : `Show · last ${Math.min(8, log.length)}`}</span>
              </button>
              {logOpen ? (
                <ol>
                  {log.slice(0, 8).map((r, i) => (
                    <li key={`${r.ply}-${i}`}>
                      <span className="log-ply">{r.ply}</span>
                      <span className={`log-who seat-${r.seat}`}>{r.who}</span>
                      <span className="log-desc">{r.desc}</span>
                      <span className={`log-src ${r.source}`}>
                        {r.source === 'deepseek' ? 'DeepSeek' : r.source === 'local' ? 'local' : 'you'}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : null}
        </section>
      )}

      {onboard != null ? (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="step">
              {onboard + 1} / {ONBOARD_STEPS.length}
            </div>
            <h2>{ONBOARD_STEPS[onboard]!.title}</h2>
            <p>{ONBOARD_STEPS[onboard]!.body}</p>
            <div className="actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  localStorage.setItem(ONBOARD_KEY, '1')
                  setOnboard(null)
                }}
              >
                Skip
              </button>
              <button
                className="btn primary inline"
                type="button"
                onClick={() => {
                  if (onboard + 1 >= ONBOARD_STEPS.length) {
                    localStorage.setItem(ONBOARD_KEY, '1')
                    setOnboard(null)
                  } else setOnboard(onboard + 1)
                }}
              >
                {onboard + 1 >= ONBOARD_STEPS.length ? 'Play' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {report ? (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setReport(null)}>
          <div className="modal-card report" onClick={(e) => e.stopPropagation()}>
            <img src={report} alt="Raven dispatch report" />
            <p className="muted small">Long-press to save on mobile, or download below.</p>
            <div className="actions">
              <a className="btn primary inline" href={report} download="raven-dispatch.png">
                Save report
              </a>
              <button className="btn ghost" type="button" onClick={() => setReport(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
