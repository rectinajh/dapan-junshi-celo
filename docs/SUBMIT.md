# Loops submission checklist · Agents Open for Business

| | |
|---|---|
| Deadline | 2026-12-07 09:00 GMT (Shanghai 17:00) |
| Public repo | https://github.com/rectinajh/dapan-junshi-celo |
| Primary track | Altana Smart Agentic Wallets |
| Also | Self Agent ID · Agent Vault (login-light) |
| Not entering | Stablecoin Corridors |
| Theme | Stark · Lannister · Targaryen (ASOIAF fan homage) |

## Evidence table (fill before submit)

| Evidence | Value |
|----------|-------|
| Attribution tag | `celo_a7a9f0d41fd3` |
| x402 PayTo | `0xB675d67909185f5E983EC51b2AED14667eA31b33` |
| ERC-8004 agentId | `10267` |
| 8004scan | https://www.8004scan.io/agents/eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432:10267 |
| Self Agent ID | _after verify_ |
| Altana wallet | _0x…_ |
| Session limits | cap=… / allowlist=… / expiry=… |
| Revoke tx | https://celoscan.io/tx/… |
| Independent hire tx | https://celoscan.io/tx/… |
| Independent user note | Non-team wallet; not self-transfer |
| Demo URL | https://www.sanguoxiangqi.cn/celo-junshi/ (live; local demo unlock OK for UX) |
| Agent Vault proof | Screenshot / note (login can satisfy) |
| Skill | `.claude/skills/loops-agents-open-for-business/` via `npx loopshouse add` |

## 30-second judge pitch

1. **Real hire:** independent wallet pays a tagged fee before sitting unlocks  
2. **Real cap:** Altana session bounds counselor spend; one-tx revoke  
3. **Real identity:** ERC-8004 + Self — unverified agents cannot charge  

## Pasteable blurb

**Title:** Counselor's Table — hire a capped Westerosi war agent on Celo  

**One-liner:** Off-chain three-sided chess (K/R/N/B/G/C/P) with an Ice & Fire house skin (Stark / Lannister / Targaryen); on Celo the counselor has ERC-8004 (+ Self), collects a tagged hire fee over x402, and spends only inside an Altana session (cap, allowlist, expiry, revocable).  

**What's new (from 20 Nov):** hire gate, attribution-tagged payments, ERC-8004 registration, Self gate, Altana session/revoke, chess-letter piece UI + Ice & Fire diplomacy skin.  

**Tracks:** Altana (primary), Self Agent ID, Agent Vault login demo.  

## Track self-check

### Altana
- [ ] Non-custodial Altana wallet  
- [ ] Session: spend cap + allowlist + expiry  
- [ ] Revoke tx hash  
- [ ] (Bonus) x402 self-pay inside session  

### Self Agent ID
- [ ] Counselor attached to Self  
- [ ] Service uses Self to gate charging  
- [ ] Payment via x402 / tagged stablecoin  

### Agent Vault (light)
- [ ] Counselor logs into the game site via Agent Vault  
- [ ] Separate small on-chain x402  

## Before submit
- [ ] Public GitHub opens  
- [ ] Mainnet activity carries tag  
- [ ] README old/new boundary clear  
- [ ] Independent user is not self-transfer  


## On-chain proofs so far

| Register 8004 | https://celoscan.io/tx/0x3b152620427ea040d299deb3780b76f7ed063cca5f31fab2214285a346dcea3c |
| Tagged tip (tag wiring) | https://celoscan.io/tx/0xcf9b433253b79f2405d6eec71d21eec836600b04c9d2e2e8eaef94c827351517 |
| Agent wallet | `0xB675d67909185f5E983EC51b2AED14667eA31b33` |
