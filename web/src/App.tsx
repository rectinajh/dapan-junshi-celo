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
  verifyHire,
  type HireConfig,
  type HireStatus,
} from './hire'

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
  { title: '你先走', body: '开局轮到你。棋盘下方是你的营，带绿圈的棋子可以走——点一颗，再点粉色落点。' },
  { title: '对面有两位军师', body: '魏·仲达谨慎、吴·公瑾锐进（或蜀·孔明）。它们会自动落子，也会合纵、结盟、背盟。' },
  { title: '想联手就遣使', body: '轮到你时点「遣使结盟」。但你一坐大，盟友就可能倒戈——这就是合纵连横。' },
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
    who: '大盘军师',
    text: '一张桌上两位军师各怀心思：合纵打强、连横保弱。你坐镇一营，看智能体如何结盟、如何背盟。',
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

  const boardRef = useRef<BoardState | null>(null)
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
    return () => void (aiGen.current += 1)
  }, [])

  async function onVerifyHire() {
    setHireBusy(true)
    setHireMsg('')
    const r = await verifyHire(hireTx.trim())
    setHireBusy(false)
    if (!r.ok) {
      setHireMsg(r.error || '验单失败')
      return
    }
    const next = { hired: true, demo: !!r.demo, txHash: hireTx.trim(), payer: r.payer, checkedAt: Date.now() }
    saveHire(next)
    setHire(next)
    setHireMsg('雇佣已确认，可以开始坐镇')
  }

  async function onDemoUnlock() {
    setHireBusy(true)
    setHireMsg('')
    const r = await unlockDemo()
    setHireBusy(false)
    if (!r.ok) {
      setHireMsg(r.error || 'demo 解锁失败')
      return
    }
    setHire(loadHire())
    setHireMsg('本地 demo 已解锁（不计分）')
  }

  const pushLog = (row: LogRow) => setLog((l) => [row, ...l].slice(0, 40))
  const pushQuote = (q: Quote) => {
    quotesRef.current = [...quotesRef.current, q].slice(-30)
  }

  /** 结算外交：背盟 / 合纵 / 到期，大事请 DeepSeek 写檄文 */
  const settleDiplomacy = useCallback(async (b: BoardState, gen: number, mover: Seat, capturedSeat: Seat | null, defeated: Seat | null) => {
    const hs = humanRef.current
    let d = diploRef.current
    const cap = onCapture(b, d, mover, capturedSeat, hs)
    d = cap.next
    if (defeated != null) {
      d = recordEvent(d, { ply: b.ply, kind: 'elim', seat: mover, text: `${SEAT_NAME[mover]}灭${SEAT_NAME[defeated]}` })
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
        setBubble({ seat: null, who: '探马', text: ev.text, kind: ev.kind === 'betray' ? 'betray' : undefined })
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
        // 最少停顿一下让棋盘动感可见，DeepSeek 回来就走，别干等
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
      setBubble({ seat: humanSeat, who: '你', text: explainMove(before, humanSeat, m, res.captured, diploRef.current, '') })
      const lab = res.captured !== Piece.Empty ? '吃子' : '调位'
      pushLog({ ply: res.board.ply, who: `你·${SEAT_NAME[humanSeat]}`, seat: humanSeat, desc: lab, source: 'you' })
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
          who: '提示',
          text: thinking != null ? `${junshiTag(thinking)} 还在落子，稍等片刻。` : '先等军师走完，再轮到你。',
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
          setBubble({ seat: humanSeat, who: '提示', text: '这颗子这手无路可走，换一颗带绿圈的试试。' })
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
          who: '提示',
          text: `那是${SEAT_NAME[cell.seat as Seat]}营的子。点下方带绿圈的——那是你的棋。`,
        })
      } else if (selected != null) {
        setBubble({ seat: null, who: '提示', text: '落点不对。先点绿圈己方子，再点粉色圆点落子。' })
      } else {
        setBubble({ seat: null, who: '提示', text: '先点一颗带绿圈的己方子，再点粉色落点。' })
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
      setHireMsg('请先完成 Celo 雇佣付款（或本地 demo 解锁）')
      return
    }
    resetCommon()
    const seat = seatPick
    humanRef.current = seat
    scenarioRef.current = null
    setScenario(null)
    setHumanSeat(seat)
    // 坐镇特权：你先手。否则默认坐蜀时魏军师会先吃你的马，普通用户会懵。
    const b = initialBoard()
    b.turn = seat
    setB(b)
    setD(emptyDiplo())
    setMode('play')
    setBusy(false)
    const others = ([0, 1, 2] as const).filter((i) => i !== seat).map((i) => junshiTag(i))
    setBubble({
      seat: seat,
      who: '轮到你了',
      text: `你坐镇${SEAT_NAME[seat]}营，先走一手。下方带绿圈的是你的棋——点一颗，再点粉色落点。对面是${others.join('、')}。`,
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
    setBubble({ seat: null, who: '残局速览', text: `${sc.title}：${sc.blurb}` })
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
    setBubble({ seat: null, who: '合纵参谋', text: askJunshiAdvice(b, seat, legalMoves(b, seat), diploRef.current).replace('【参谋】', '') })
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
    setBubble({ seat: humanSeat, who: '你', text: `遣使赴${SEAT_NAME[target]}营：愿与贵营联手，共击${SEAT_NAME[third]}。` })
    const event = `${SEAT_NAME[humanSeat]}营遣使，邀你联手攻${SEAT_NAME[third]}；局势判断：${verdict.reason}`
    const [r] = await Promise.all([
      brainSpeak(b, target, verdict.next, 'reply', event, verdict.accept ? 'accept' : 'reject'),
      sleep(700),
    ])
    if (gen !== aiGen.current) return
    setThinking(null)
    setBusy(false)
    const fallback = verdict.accept ? `${verdict.reason}，此盟可结。` : `${verdict.reason}，恕难从命。`
    const text = r?.line ?? fallback
    setBubble({
      seat: target,
      who: `${junshiTag(target)}${verdict.accept ? ' · 应允' : ' · 回绝'}`,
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
    const input: ReportInput = {
      subtitle: mode === 'watch' && scenario ? `残局 · ${scenario.title}` : `你坐镇${SEAT_NAME[humanSeat]}营`,
      verdict: endgameChronicle(b, mode === 'play' ? humanSeat : null, w, diploRef.current).split('外交大事')[0]!,
      ply: b.ply,
      power: aliveSeats(b).map((seat) => ({ seat, value: Math.round(s[seat] / 100) })),
      chronicle: diploRef.current.chronicle,
      quotes,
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
      ? '轮到你时才能遣使'
      : myAlly != null
        ? `已与${SEAT_NAME[myAlly]}有盟`
        : aliveSeats(board).length < 3
          ? '只剩两家，无需结盟'
          : board.ply - lastEnvoyPly < 3
            ? '刚遣过使，再走几手'
            : '邀一位军师联手打第三家'

  return (
    <div id="app">
      <header className="top">
        <div>
          <h1>大盘军师</h1>
          <p className="tag">付费坐镇 · Celo 身份与限额收银</p>
        </div>
        {mode === 'home' ? (
          <a className="link" href="https://www.loops.house/agents-open-for-business" target="_blank" rel="noreferrer">
            Agents Open
          </a>
        ) : (
          <button className="btn ghost small" type="button" onClick={goHome}>
            返回
          </button>
        )}
      </header>

      {mode === 'home' ? (
        <>
          <section className="card hero">
            <h2>雇军师坐镇（Celo）</h2>
            <p className="muted">
              棋在链下；链上只做<strong>ERC-8004 身份</strong>、<strong>打标雇佣费</strong>与<strong>Altana 限额</strong>。
              未经验身的军师不能收费上桌。所有着法仍只在合法着里选。
            </p>
            <div className="hire-box">
              <div className="muted small">
                Self：{hireCfg == null ? '…' : hireCfg.selfVerified ? '已验身可收费' : '未验身（拒收佣）'}
                {' · '}
                Tag：{hireCfg?.attributionTagPresent ? '已配置' : '未配置'}
                {hireCfg?.agentId ? ` · agent #${hireCfg.agentId}` : ''}
                {hireCfg?.priceUsdt ? ` · ${hireCfg.priceUsdt} USD₮` : ''}
              </div>
              {hire.hired ? (
                <p className="hire-ok">
                  已雇佣{hire.demo ? '（demo，不计分）' : ''}
                  {hire.txHash ? ` · ${hire.txHash.slice(0, 10)}…` : ''}
                  <button
                    className="btn ghost small"
                    type="button"
                    onClick={() => {
                      clearHire()
                      setHire(loadHire())
                      setHireMsg('')
                    }}
                  >
                    清除
                  </button>
                </p>
              ) : (
                <>
                  <label className="field">
                    <span>雇佣交易 hash（Celo 主网）</span>
                    <input
                      value={hireTx}
                      onChange={(e) => setHireTx(e.target.value)}
                      placeholder="0x…"
                      spellCheck={false}
                    />
                  </label>
                  <div className="actions">
                    <button className="btn envoy" type="button" disabled={hireBusy || !hireTx.trim()} onClick={() => void onVerifyHire()}>
                      验单解锁
                    </button>
                    {hireCfg?.allowDemo ? (
                      <button className="btn ghost" type="button" disabled={hireBusy} onClick={() => void onDemoUnlock()}>
                        本地 demo
                      </button>
                    ) : null}
                  </div>
                </>
              )}
              {hireMsg ? <p className="muted small">{hireMsg}</p> : null}
            </div>
            <label className="field">
              <span>你坐哪营</span>
              <select value={seatPick} onChange={(e) => setSeatPick(Number(e.target.value) as Seat)}>
                <option value={0}>魏（对手：蜀·孔明、吴·公瑾）</option>
                <option value={1}>蜀（对手：魏·仲达、吴·公瑾）</option>
                <option value={2}>吴（对手：魏·仲达、蜀·孔明）</option>
              </select>
            </label>
            <button className="btn primary" type="button" onClick={start} disabled={!hire.hired}>
              开始坐镇
            </button>
          </section>
          <section className="card">
            <h2>30 秒看懂合纵连横</h2>
            <p className="muted">三营全由军师代打，快进到外交高光，结束自动出战报图。</p>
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
                  ? `终局 · ${SEAT_NAME[w]}营胜`
                  : mode === 'watch'
                    ? watchDone
                      ? '速览结束'
                      : `观战 · ${scenario?.title ?? ''}`
                    : yourTurn
                      ? '轮到你了'
                      : thinking != null
                        ? `${junshiTag(thinking)} 落子中…`
                        : `行棋：${board ? SEAT_NAME[board.turn] : ''}营`}
              </div>
              <span className={`ai-badge ${online ? 'on' : 'off'}`} title="军师大脑状态">
                {mode === 'watch'
                  ? '快进 · 外交台词 DeepSeek'
                  : lastSource === 'local' || !online
                    ? '本地兜底'
                    : 'DeepSeek 决策'}
              </span>
            </div>
            <div className="muted small">
              {board ? `第 ${board.ply} 手` : ''}
              {mode === 'play' ? ` · 你执${SEAT_NAME[humanSeat]}（先手）` : ''}
              {myAlly != null && mode === 'play' ? ` · 与${SEAT_NAME[myAlly]}有盟` : ''}
            </div>

            <div className="bars" aria-label="局势天平">
              {rows.map((r) => (
                <div key={r.seat} className={`bar-row seat-${r.seat}`}>
                  <span className="bar-name">
                    {SEAT_NAME[r.seat]}
                    <em>{mode === 'play' && r.seat === humanSeat ? '你' : junshiTag(r.seat).split('·')[1]}</em>
                  </span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ width: `${r.pct}%` }} />
                  </span>
                  <span className="bar-val">{r.value}</span>
                  {r.ally != null ? <span className="bar-ally">盟{SEAT_NAME[r.ally]}</span> : null}
                </div>
              ))}
            </div>

            {mode === 'play' ? (
              <div className="actions">
                <button className="btn" type="button" onClick={ask} disabled={busy}>
                  合纵参谋
                </button>
                <button
                  className="btn envoy"
                  type="button"
                  disabled={!canEnvoy}
                  title={envoyWhy}
                  onClick={() => setEnvoyOpen((v) => !v)}
                >
                  遣使结盟
                </button>
                <button className="btn ghost" type="button" onClick={start}>
                  再来一局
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
                        联{SEAT_NAME[t]}攻{SEAT_NAME[third]}
                      </button>
                    )
                  })}
              </div>
            ) : null}
          </div>

          <div className={`bubble card ${bubble.kind ?? ''}`} aria-live="polite">
            <div className={`avatar seat-${bubble.seat ?? 'x'}`}>{bubble.seat != null ? SEAT_NAME[bubble.seat] : '谋'}</div>
            <div className="bubble-body">
              <div className="bubble-who">
                {thinking != null ? `${junshiTag(thinking)} 思考中…` : bubble.who}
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
                  thinking != null ? `${junshiTag(thinking)} 思考中…` : null
                }
              />
            ) : null}
            <p className="hint muted">
              {mode === 'play'
                ? yourTurn
                  ? selected != null
                    ? '再点粉色落点走子；点别处可取消。'
                    : '点带绿圈的己方棋子，再点粉色落点。'
                  : '军师回合会自动走，稍等。'
                : '观战中：三营均由军师代打。'}
            </p>
          </div>

          {ended && board ? (
            <div className="card end" role="status">
              <strong>小三国志</strong>
              <p>{endgameChronicle(board, mode === 'play' ? humanSeat : null, w, diplo)}</p>
              <div className="actions">
                <button className="btn" type="button" onClick={() => void makeReport()}>
                  生成战报图
                </button>
                <button className="btn ghost light" type="button" onClick={mode === 'play' ? start : () => scenario && startScenario(scenario)}>
                  再来一局
                </button>
              </div>
            </div>
          ) : null}

          {log.length ? (
            <div className="card log">
              <button className="log-toggle" type="button" onClick={() => setLogOpen((v) => !v)}>
                <strong>着法记录</strong>
                <span>{logOpen ? '收起' : `展开 · 最近 ${Math.min(8, log.length)} 手`}</span>
              </button>
              {logOpen ? (
                <ol>
                  {log.slice(0, 8).map((r, i) => (
                    <li key={`${r.ply}-${i}`}>
                      <span className="log-ply">{r.ply}</span>
                      <span className={`log-who seat-${r.seat}`}>{r.who}</span>
                      <span className="log-desc">{r.desc}</span>
                      <span className={`log-src ${r.source}`}>
                        {r.source === 'deepseek' ? 'DeepSeek' : r.source === 'local' ? '本地' : '你'}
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
                跳过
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
                {onboard + 1 >= ONBOARD_STEPS.length ? '开打' : '下一步'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {report ? (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setReport(null)}>
          <div className="modal-card report" onClick={(e) => e.stopPropagation()}>
            <img src={report} alt="小三国志战报" />
            <p className="muted small">手机上长按图片保存，或点下方按钮下载。</p>
            <div className="actions">
              <a className="btn primary inline" href={report} download="小三国志战报.png">
                保存战报
              </a>
              <button className="btn ghost" type="button" onClick={() => setReport(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
