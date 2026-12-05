# Counselor's Table — Hire a Capped War Agent (Celo)

> Submission for [Agents Open for Business](https://www.loops.house/agents-open-for-business) · **Altana Smart Agentic Wallets** (primary) + **Self Agent ID** + light Agent Vault login

**One-liner:** The board stays **off-chain**. On **Celo mainnet** we only wire an **ERC-8004** counselor identity, a **tagged hire payment**, and an **Altana session** (spend cap / allowlist / expiry / revoke). A real user hires a Self-verified counselor to sit the other houses at a **three-sided chess** table; the agent collects the fee and may pay its own inference inside the session — it cannot drain the treasury.

| | |
|---|---|
| Form | Website + tiny hire / LLM proxies + on-chain identity & cashier scripts |
| Tracks | **Altana** · **Self Agent ID** · (optional) Agent Vault login |
| Theme | **A Song of Ice and Fire–inspired** three-house struggle — **Stark · Lannister · Targaryen** (fan homage; not affiliated with GRRM / HBO) |
| Game | **Three-sided chess** with familiar piece letters (**K R N B G C P**) on a circular board |
| What's new here | Hire gate, ERC-8004, Self gate, Altana session, attribution tags |
| Repo | https://github.com/rectinajh/dapan-junshi-celo |
| Chain | **Celo mainnet only** (for scoring) |

## Demo

- **App:** https://www.sanguoxiangqi.cn/celo-junshi/
- **Hire API:** https://www.sanguoxiangqi.cn/celo-api/hire/config
- **agent.json:** https://www.sanguoxiangqi.cn/celo-junshi/agent.json
- Evidence: [`docs/SUBMIT.md`](docs/SUBMIT.md)
- Mainnet checklist: [`docs/HUMAN_STEPS.md`](docs/HUMAN_STEPS.md)

```bash
cd web && npm install && npm run dev
node ../server/junshi-proxy.mjs
node ../server/hire-proxy.mjs
```

## Three-sided chess (how to read the board)

Think **international chess roles**, not Chinese characters on the pieces:

| Letter | Role | Familiar parallel |
|--------|------|-------------------|
| **K** | King | Lose your king → your house is out |
| **R** | Rook | Long-range file/rank slider |
| **N** | Knight | Leaper |
| **B** | Bishop-role | Diagonal-style defender |
| **G** | Guard | Palace advisor (short-range) |
| **C** | Cannon | Fairy piece — needs a screen to capture |
| **P** | Pawn | Foot soldier |

Three houses sit around one circular table. Capture a house’s **king** and that house is eliminated. Movement is enforced by a shared legal-move engine (agents may only pick from `legalMoves`). Full FIDE two-player chess this is **not** — it is three-player elimination chess with chess-native vocabulary so Western judges can read the board in seconds.

## Story

Three great houses share one table. Pacts form against whoever is strongest; allies flip when you grow too powerful — Westerosi balance-of-power intrigue on a chess board.

| House | Counselor | Temperament |
|-------|-----------|-------------|
| **Stark** | Jon | Honor-bound, patient, counters late |
| **Lannister** | Tyrion | Calculated deals, alliance-minded |
| **Targaryen** | Daenerys | Fire-forward, aggressive gambits |

Two AI counselors play the other houses from **legal moves only**. They coalition, send envoys, and may **betray** you mid-game.

## Loop (MVP)

1. Counselor registered on Celo with ERC-8004 (+ Self recommended)  
2. Owner grants an Altana session key (cap / allowlist / expiry; revocable)  
3. An **independent wallet** pays a tagged hire fee → unlocks **Start sitting**  
4. Off-chain three-sided chess: you move; counselors reply inside `legalMoves`  
5. Counselor may pay inference via x402 **inside** the session cap  

## Architecture

```text
Independent user ──x402 / tagged USDT──► hire-proxy (PayTo + Self gate)
                                              │
                                              ▼
                                   Unlock sitting (off-chain web)
legalMoves → Top3 → junshi-proxy (LLM) ←── counselor session may self-pay x402
Owner ──Altana grantSession(cap, allowlist, expiry)──► counselor
```

## Old base vs new work (judging window from 20 Nov)

| Already existed | New in this repo |
|-----------------|------------------|
| Three-camp circular legal-move engine | Counselor ERC-8004 + Self hire gate |
| Sitting UI + LLM pick/line | Tagged hire / x402 cashier |
| Local / proxy inference fallback | Altana session limits + revoke story |
| Static hosting | Attribution-tag wiring + evidence pack |
| Prior skins / Chinese piece glyphs | **Ice & Fire houses** + **K/R/N/B/G/C/P** chess letters |

## Compliance

- Scoreable txs: **Celo mainnet** + Loops **attribution tag** (no backfill)  
- Independent users: non-team, non-self-funded  
- No per-move on-chain chess; no Textile FX stretch  
- Secrets in `.env` only  
- **IP:** ASOIAF / Game of Thrones names used as recognizable fan homage for a hackathon demo; not an official product  

## Skill

```bash
npx loopshouse add agents-open-for-business
```
