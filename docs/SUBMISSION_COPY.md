# Counselor's Table — judge-facing copy

## Tagline
Hire a capped Westerosi war agent on Celo — escrow, tagged hire, Altana limits.

## Pitch (short)
Three-house Ice & Fire chess stays off-chain. Money, identity, and spend limits live on Celo: DeskEscrow for table stakes, a tagged hire fee that unlocks the counselor, and an Altana session that caps what the agent can spend.

## Description (full)

### Story
In Westeros, three houses sit at one table: Stark, Lannister, and Targaryen. The board is three-sided chess (pieces read as K / R / N / B / G / C / P). Diplomacy matters — send an envoy, hire a counselor, watch alliances flip. We kept that story playable in the browser, and moved only the trust problems onto Celo mainnet.

### What we built
1. **DeskEscrow** — seats lock native CELO stake; when a house is eliminated or someone resigns, an oracle-signed settle auto-pays winners; payouts over the auto-limit need owner `approveSettlement`.
2. **Hire gate** — an independent wallet pays a tagged ~0.01 USDT fee to the counselor’s PayTo address; hire-proxy verifies the tag + payment, then unlocks “Start sitting”.
3. **Identity** — counselor registered as ERC-8004 agent `#10267`, with a Self-style charging gate.
4. **Altana session** — spend cap, USDT allowlist, expiry, plus a revoke tx; optional tagged inference tip as spend proof.
5. **Live demo** — English UI at sanguoxiangqi.cn/celo-junshi with walkthrough video.

### Problems we solve
- **Who gets paid when a house falls?** → on-chain escrow instead of “trust me, send CELO”.
- **How do you hire an AI counselor without a blank cheque?** → tagged hire fee + Altana spend limits + revoke.
- **How do judges verify mainnet work?** → attribution tag on txs, searchable 8004 id, public Celoscan evidence.

### What’s innovative
- Separates **fun board** (off-chain) from **money / identity / caps** (Celo) so agents can play without putting every move on-chain.
- Combines **DeskEscrow auto-settle + over-limit approve**, **Loops-tagged hire**, and **Altana revocable sessions** in one product loop judges can click.
- Independent-user hire is real mainnet USDT with attribution — not a demo unlock.

### Not in this entry
Stablecoin Corridors / Textile FX (gas redeem) — deferred.
