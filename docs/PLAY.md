# Play · Counselor's Table (Celo)

## Who it's for

- Solo players who want a three-camp endgame without three humans  
- Anyone willing to pay a small hire fee for a Self-verified counselor  

## Core loop

1. Open the demo → check ERC-8004 / Self status  
2. Pay with an **independent wallet** (tagged) → hire gate unlocks  
3. Pick **Rome / Carthage / Macedon** → Start sitting → you move; counselors reply inside legal moves  
4. (Demo) Owner shows Altana session limits and a revoke tx  

## On-chain vs off-chain

| Off-chain | On-chain (Celo mainnet) |
|-----------|-------------------------|
| Board, legal moves, elimination | ERC-8004 identity |
| DeepSeek / local pick + lines | Hire payment + attribution tag |
| UI / report art | Altana session limits + revoke |
| | Self Agent ID gate |

## Explicitly out of scope

- Per-move on-chain chess  
- Full three-seat escrow split  
- Textile FX / one stablecoin per camp  

## Acceptance

- [ ] Unpaid cannot “Start sitting” (except local demo)  
- [ ] Hire API refuses when Self is off  
- [ ] Hire tx visible on Celoscan with tag  
- [ ] 8004scan opens the counselor identity  
- [ ] SUBMIT keeps an Altana revoke hash  
