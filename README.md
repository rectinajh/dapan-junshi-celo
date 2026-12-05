# Counselor's Table — Hire a Capped War Agent (Celo)

> Submission for [Agents Open for Business](https://www.loops.house/agents-open-for-business) · **Altana Smart Agentic Wallets** (primary) + **Self Agent ID** + light Agent Vault login

**One-liner:** The board stays **off-chain**. On **Celo mainnet** we only wire an **ERC-8004** counselor identity, a **tagged hire payment**, and an **Altana session** (spend cap / allowlist / expiry / revoke). A real user hires a Self-verified counselor to sit the other camps; the agent collects the fee and may pay its own inference inside the session — it cannot drain the treasury.

| | |
|---|---|
| Form | Website + tiny hire / LLM proxies + on-chain identity & cashier scripts |
| Tracks | **Altana** · **Self Agent ID** · (optional) Agent Vault login |
| Theme | Mediterranean power struggle — **Rome · Carthage · Macedon** (not Three Kingdoms) |
| Rules base | Three-player circular board derived from our open-source Xiangqi engine; **no rule authority on the client** beyond rendering |
| What's new here | Hire gate, ERC-8004, Self gate, Altana session, attribution tags |
| Repo | https://github.com/rectinajh/dapan-junshi-celo |
| Chain | **Celo mainnet only** (for scoring) |

## Demo

- **App:** https://www.sanguoxiangqi.cn/celo-junshi/
- **Hire API:** https://www.sanguoxiangqi.cn/celo-api/hire/config
- **agent.json:** https://www.sanguoxiangqi.cn/celo-junshi/agent.json
- Evidence table: [`docs/SUBMIT.md`](docs/SUBMIT.md)
- Mainnet checklist (human signing): [`docs/HUMAN_STEPS.md`](docs/HUMAN_STEPS.md)

Local:

```bash
cd web && npm install && npm run dev
# separate terminals:
node ../server/junshi-proxy.mjs
node ../server/hire-proxy.mjs
```

## Story (player-facing)

You sit one of three camps in a Mediterranean endgame:

| Camp | Counselor | Temperament |
|------|-----------|-------------|
| **Rome** | Scipio | Patient, counters late |
| **Carthage** | Hannibal | Aggressive, loves gambits |
| **Macedon** | Antipater | Alliance-minded, calculated |

Two AI counselors play the other camps from **legal moves only**. They form coalitions against the strongest camp, and they may **break alliances** when you grow too strong — balance-of-power diplomacy, not fantasy lore.

## Loop (MVP)

1. Counselor registered on Celo with ERC-8004 (+ Self recommended)  
2. Owner grants an Altana session key (cap / allowlist / expiry; revocable in one tx)  
3. An **independent wallet** pays a tagged hire fee → unlocks **Start sitting**  
4. Off-chain game: you move; counselors reply inside `legalMoves`  
5. Counselor may pay its own inference via x402 **inside** the session cap  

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

| Already existed (engine / prior demos) | New in this repo |
|----------------------------------------|------------------|
| Three-camp circular rules, legal moves, elimination | Counselor ERC-8004 + Self hire gate |
| Sitting UI + LLM pick/line | Tagged hire / x402 cashier |
| Local / proxy inference fallback | Altana session limits + revoke story |
| Static hosting | Attribution-tag wiring + evidence pack |
| Three Kingdoms skin (retired here) | **Rome / Carthage / Macedon** narrative |

## Compliance

- Scoreable txs: **Celo mainnet** + your Loops **attribution tag** (no backfill)  
- Independent users: non-team, non-self-funded wallets  
- No per-move on-chain chess; no Textile FX corridor stretch  
- Secrets stay in `.env`, never in git  

## Skill

```bash
npx loopshouse add agents-open-for-business
```
