# Counselor's Table — Hire a Capped War Agent (Celo)

> Submission for [Agents Open for Business](https://www.loops.house/agents-open-for-business) · **Altana Smart Agentic Wallets** (primary) + **Self Agent ID** + light Agent Vault login

| | |
|---|---|
| Repo | https://github.com/rectinajh/dapan-junshi-celo |
| Demo | https://www.sanguoxiangqi.cn/celo-junshi/ |
| Walkthrough | https://www.sanguoxiangqi.cn/celo-junshi/demo.mp4 |
| Chain | **Celo mainnet only** (for scoring) |
| Theme | Ice & Fire houses · **Stark · Lannister · Targaryen** (fan homage) |
| Board | Off-chain three-sided chess (letters **K R N B G C P**) |

## Background

Three-house elimination chess is fun to play, painful to settle: who paid the table stake, who hired the AI counselor, and who gets paid when a house falls? Agents that “sit” for you also need to spend on inference — without a blank cheque on the owner’s wallet.

This strip keeps the **board off-chain** and puts only **money + identity + spend limits** on Celo.

## Problem

1. **Table fees without escrow** → endgame arguments (“pay me”) instead of automatic payout when a house is eliminated / someone resigns.  
2. **Paid counselors without bounds** → hire fee, inference cost, and identity are unclear; a runaway agent can drain funds.  
3. **Judges need tagged mainnet proof** → independent hire, searchable agent id, revocable session.

## How we solve it

```text
Independent user ──tagged hire──► hire-proxy (PayTo + Self gate) ──► unlock sitting
Three seats ──deposit CELO──► DeskEscrow ──oracle settle──► auto payout / owner approve
Owner ──Altana grantSession(cap, allowlist, expiry)──► counselor (revocable)
Counselor ──tagged inference tip──► proof for junshi-proxy (optional 402 gate)
Board / legalMoves stay off-chain; moves tagged you | deepseek | local
```

| Layer | Mechanism |
|-------|-----------|
| **DeskEscrow** | Lock stake → settle on oracle-signed endgame/elim/resign → auto pay; **over autoLimit → `approveSettlement`** |
| **Hire gate** | Tagged Celo payment to PayTo unlocks “Start sitting” |
| **Identity** | ERC-8004 agent `#10267` (Self gate via env / docs) |
| **Spend cap** | Altana session: USDT allowlist, daily cap, **revoke tx** |
| **Move source** | Log + report art count you / counselor / local |
| **Not in this track** | Textile FX / Stablecoin Corridors (gas redeem) — deferred |

## Done / deferred

| Item | Status |
|------|--------|
| 1 DeskEscrow lock + auto settle + over-limit approve | **Done** (mainnet evidence) |
| 2 Hire fee + commission on settle + searchable 8004 + move sources + inference tip | **Done** (Self = env gate; not full Self Protocol UX) |
| Gas corridor (Textile FX) | **Deferred** — Not entering Corridors |
| 3 Independent-wallet tagged hire (scoring) | **Done** — `0x2467…` paid **0.01 tagged USDT**, unlocked **Start sitting** |

## Evidence (mainnet)

| | |
|--|--|
| Attribution tag | `celo_a7a9f0d41fd3` |
| ERC-8004 | [#10267](https://www.8004scan.io/agents/eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432:10267) |
| DeskEscrow | [`0x0aea…5693`](https://celoscan.io/address/0x0aea880f18232fe82eda800a874f5cbe99dd5693) · [`docs/escrow-evidence.json`](docs/escrow-evidence.json) |
| Auto settle | https://celoscan.io/tx/0x622a19f8142b21f48f78374a26423d810681e578be5b6a0859e9d9b791fb35cc |
| Over-limit approve | https://celoscan.io/tx/0x8c3b29373d47b2712fafeb8e2edd0987b8262a35f9bd3b7fb7825ae3136dfdb6 |
| Altana grant / revoke | [`docs/altana-evidence.json`](docs/altana-evidence.json) |
| Inference tip | [`docs/inference-payment.json`](docs/inference-payment.json) |
| **Independent hire** | https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c · payer `0x2467…dcdA7` · 0.01 USDT tagged |
| Walkthrough video | https://www.sanguoxiangqi.cn/celo-junshi/demo.mp4 |
| Checklist | [`docs/SUBMIT_PACK.md`](docs/SUBMIT_PACK.md) · [`docs/SUBMIT.md`](docs/SUBMIT.md) · [`docs/HUMAN_STEPS.md`](docs/HUMAN_STEPS.md) |

## Demo & local

```bash
cd web && npm install && npm run dev
node ../server/junshi-proxy.mjs
node ../server/hire-proxy.mjs
node ../server/escrow-proxy.mjs   # oracle settle-intent (needs PRIVATE_KEY)
```

Scripts:

```bash
set -a && source .env && set +a
npm run escrow:deploy    # DeskEscrow (native CELO stake)
npm run escrow:demo      # deposit×3 → settle → over-limit approve
npm run altana:session   # grant + revoke
npm run pay:inference    # tagged tip as payment proof
```

## Three-sided chess (how to read the board)

| Letter | Role |
|--------|------|
| **K** | King — lose it, house out |
| **R** | Rook |
| **N** | Knight |
| **B** | Bishop-role |
| **G** | Guard |
| **C** | Cannon (needs a screen) |
| **P** | Pawn |

Agents may only pick from `legalMoves`. Not FIDE two-player chess — three-player elimination with chess-native letters.

## Compliance

- Scoreable txs: **Celo mainnet** + Loops **attribution tag**  
- Independent hire: non-team, non-self-funded  
- No per-move on-chain chess; no Textile FX in this submission  
- Secrets in `.env` only  
- ASOIAF names = fan homage for a hackathon demo  

## Skill

```bash
npx loopshouse add agents-open-for-business
```
