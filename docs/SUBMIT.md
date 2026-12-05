# Loops submission checklist · Agents Open for Business

| | |
|---|---|
| Deadline | 2026-12-07 09:00 GMT (Shanghai 17:00) |
| Public repo | https://github.com/rectinajh/dapan-junshi-celo |
| Primary track | Altana Smart Agentic Wallets |
| Also | Self Agent ID · Agent Vault (login-light) |
| Not entering | Stablecoin Corridors |
| Theme | Stark · Lannister · Targaryen (ASOIAF fan homage) |

## Evidence table

| Evidence | Value |
|----------|-------|
| Attribution tag | `celo_a7a9f0d41fd3` |
| x402 PayTo | `0xB675d67909185f5E983EC51b2AED14667eA31b33` |
| ERC-8004 agentId | `10267` |
| 8004scan | https://www.8004scan.io/agents/eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432:10267 |
| Self Agent ID | env gate `SELF_VERIFIED=1` (full Self UX optional) |
| Altana wallet | `0xB675d67909185f5E983EC51b2AED14667eA31b33` (EIP-7702 = EOA) |
| Session limits | cap=1 USD₮/day · allowlist=USDT · expiry=2026-12-15 |
| Grant tx | https://celoscan.io/tx/0x4bd64f647b8ac8417613880b5b81914b0fb2ad530710d281ae5139aea8665e50 |
| Revoke tx | https://celoscan.io/tx/0xc2fd0e8f95b29e0c6143fd48da0febe23bde31c6907d38f9d194c3cf5fd77084 |
| DeskEscrow | https://celoscan.io/address/0x0aea880f18232fe82eda800a874f5cbe99dd5693 |
| Escrow auto settle | https://celoscan.io/tx/0x622a19f8142b21f48f78374a26423d810681e578be5b6a0859e9d9b791fb35cc |
| Escrow over-limit approve | https://celoscan.io/tx/0x8c3b29373d47b2712fafeb8e2edd0987b8262a35f9bd3b7fb7825ae3136dfdb6 |
| Inference tip | https://celoscan.io/tx/0x7a93211f7a1f95a7e0991e1757d6c564dc4bf444657e56671ab754484c28eb6a |
| Independent hire tx | https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c |
| Independent hire (earlier) | https://celoscan.io/tx/0xde40440f16b1060a170de14a0a036ca168ff846d6636f31d7cd20bc6bd9e2b8f |
| Independent user note | From `0x2467…dcdA7` → PayTo · tagged **0.01 USDT** · unlocked Start sitting (not self-transfer) |
| Demo URL | https://www.sanguoxiangqi.cn/celo-junshi/ |
| Walkthrough video | https://www.sanguoxiangqi.cn/celo-junshi/demo.mp4 |
| X | https://x.com/wingoaaal (followed @Celo / @CeloDevs) |
| Agent Vault proof | Screenshot / note (login can satisfy) |
| Screenshots | `assets/shots/lobby-hired.jpg` · `assets/shots/board-play.jpg` |
| Submit pack | [`SUBMIT_PACK.md`](./SUBMIT_PACK.md)（粘贴文案 + `loops project create`） |
| Skill | `.claude/skills/loops-agents-open-for-business/` via `npx loopshouse add` |

## 30-second judge pitch

1. **Real hire:** independent wallet pays a tagged fee before sitting unlocks  
2. **Real escrow:** DeskEscrow locks stake; endgame/elim/resign settle; over-limit needs owner approve  
3. **Real cap:** Altana session bounds counselor spend; one-tx revoke + tagged inference tip  

## Pasteable blurb

**Title:** Counselor's Table — hire a capped Westerosi war agent on Celo  

**One-liner:** Off-chain three-sided chess (K/R/N/B/G/C/P) with Ice & Fire houses; on Celo we lock table stake in DeskEscrow (auto-pay / over-limit approve), register the counselor on ERC-8004, take a tagged hire fee, and bound spend with an Altana session (cap, allowlist, expiry, revocable).  

**What's new (from 20 Nov):** DeskEscrow, hire gate, attribution tags, ERC-8004, Altana session/revoke, inference tip, chess-letter UI + Ice & Fire skin.  

**Tracks:** Altana (primary), Self Agent ID (env gate), Agent Vault login demo. **Not entering** Stablecoin Corridors.  

## Track self-check

### Altana
- [x] Non-custodial Altana wallet  
- [x] Session: spend cap + allowlist + expiry  
- [x] Revoke tx hash  
- [x] (Bonus) tagged inference self-pay tip  

### Desk escrow (product A)
- [x] Lock stake on-chain  
- [x] Auto settle on oracle end result  
- [x] Over-limit owner approve  

### Self Agent ID
- [ ] Counselor attached to Self (full protocol)  
- [x] Service gates charging (`SELF_VERIFIED`)  
- [x] Payment via tagged stablecoin / CELO  
- [x] Independent wallet hire on mainnet (`0x88b14f9d…`) 

### Agent Vault (light)
- [ ] Counselor logs into the game site via Agent Vault  
- [ ] Separate small on-chain x402  

## Bounty IDs

| Track | Entering? | bounty id (1st) |
|-------|-----------|-----------------|
| Altana Smart Agentic Wallets | **Yes (primary)** | `8e75a6d8-8da4-483d-82bf-2274df0356f0` |
| Self Agent ID | Optional (env gate) | `54bc296c-b642-4ad4-810e-55a0f7ad6ef5` |
| Agent Vault | Optional (need login shot) | `4379f770-3b52-4bb9-93cf-a2853765658f` |
| Stablecoin Corridors | **No** | — |

## Before submit
- [x] Public GitHub **push** DeskEscrow + hire UI + evidence JSONs  
- [x] Mainnet activity carries tag  
- [x] README background / problem / solution clear  
- [x] Independent hire tx (USDT; not self-transfer) — `0x88b14f9d…`  
- [x] Walkthrough video (EN UI + US male VO)  
- [x] `loops project create --confirm` · projectId `98092646-0116-52e5-bb2d-f8a71eb0017f`
- 完整步骤见 [`SUBMIT_PACK.md`](./SUBMIT_PACK.md) · [`HUMAN_STEPS.md`](./HUMAN_STEPS.md)  

## On-chain proofs

| Register 8004 | https://celoscan.io/tx/0x3b152620427ea040d299deb3780b76f7ed063cca5f31fab2214285a346dcea3c |
| Tagged tip (wiring) | https://celoscan.io/tx/0xcf9b433253b79f2405d6eec71d21eec836600b04c9d2e2e8eaef94c827351517 |
| Agent wallet | `0xB675d67909185f5E983EC51b2AED14667eA31b33` |
| Altana grant | https://celoscan.io/tx/0x4bd64f647b8ac8417613880b5b81914b0fb2ad530710d281ae5139aea8665e50 |
| Altana revoke | https://celoscan.io/tx/0xc2fd0e8f95b29e0c6143fd48da0febe23bde31c6907d38f9d194c3cf5fd77084 |
| Escrow deploy | https://celoscan.io/tx/0xc880bebd5be8cb041dc019bc97274dc891ce6fa30096938d9e3ddc2ebc2c2080 |
| Escrow settle | https://celoscan.io/tx/0x622a19f8142b21f48f78374a26423d810681e578be5b6a0859e9d9b791fb35cc |
| Escrow approve | https://celoscan.io/tx/0x8c3b29373d47b2712fafeb8e2edd0987b8262a35f9bd3b7fb7825ae3136dfdb6 |
| Inference tip | https://celoscan.io/tx/0x7a93211f7a1f95a7e0991e1757d6c564dc4bf444657e56671ab754484c28eb6a |
| JSON packs | [`escrow-evidence.json`](./escrow-evidence.json) · [`altana-evidence.json`](./altana-evidence.json) · [`inference-payment.json`](./inference-payment.json) |
