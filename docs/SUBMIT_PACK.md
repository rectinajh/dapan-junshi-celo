# 提交包（截止 2026-12-07 09:00 GMT / 上海 17:00）

把下面材料准备齐后：先 **push 公开仓** → **独立钱包 USDT 雇佣** → `loops project create`（先看 draft，你自己加 `--confirm`）。

## 还差什么（阻塞提交）

| # | 项 | 谁做 | 说明 |
|---|----|------|------|
| 1 | 公开仓 / 独立雇佣 / 英文视频 | **Done** | hire https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c · demo.mp4 |
| 2 | **`loops project create --confirm`** | **Done** | projectId `98092646-0116-52e5-bb2d-f8a71eb0017f` |

可选（不挡主赛道 Altana）：Agent Vault 登录截图；Self Protocol 真挂载（现用 `SELF_VERIFIED=1` 闸门）。

## 不必再优化（已够答辩）

- DeskEscrow 主网：锁款 / 自动 settle / 超限 approve  
- Altana grant + revoke + inference tip  
- ERC-8004 `#10267` + attribution tag  
- Demo：https://www.sanguoxiangqi.cn/celo-junshi/  
- 棋盘 UI / Send envoy / 战报 — 演示用即可  

## 粘贴字段

**Name**

```text
Counselor's Table
```

**Tagline**

```text
Hire a capped Westerosi war agent on Celo — DeskEscrow, tagged hire, Altana session
```

**Pitch（短）**

```text
Three-sided Ice & Fire chess stays off-chain. On Celo we lock table stake in DeskEscrow (auto-pay / over-limit approve), gate sitting behind a tagged hire fee to an ERC-8004 counselor, and bound agent spend with an Altana session (cap, allowlist, expiry, revocable).
```

**Description（长，可作 README 摘要）**

```text
Background: Settling three-house elimination games needs clear table stakes, a paid counselor identity, and spend limits — not more on-chain chess.

Solution:
1) DeskEscrow (native CELO) — deposit → oracle settle on elim/resign → auto payout; over autoLimit needs owner approveSettlement.
2) Hire gate — independent wallet pays ~0.01 tagged USDT to PayTo; hire-proxy verifies; unlocks Start sitting.
3) Altana — grantSession(cap USDT/day, allowlist, expiry) + revoke tx; tagged inference tip as spend proof.
4) Identity — ERC-8004 agentId 10267; Self gate via SELF_VERIFIED (full Self UX optional).

Demo: https://www.sanguoxiangqi.cn/celo-junshi/
Not entering: Stablecoin Corridors (Textile FX).
```

## Bounty IDs（选赛道）

主投 **Altana**（可再勾 Self / Vault；**不要**勾 Corridors）：

| 赛道 | bounty id（1st） |
|------|------------------|
| **Altana Smart Agentic Wallets**（主） | `8e75a6d8-8da4-483d-82bf-2274df0356f0` |
| Self Agent ID（可选，env 闸门） | `54bc296c-b642-4ad4-810e-55a0f7ad6ef5` |
| Agent Vault（可选，需登录截图） | `4379f770-3b52-4bb9-93cf-a2853765658f` |

## 一键 create（先 draft；官方必填比 README 多）

缺 **logo / videoUrl / Team contacts / X handles / Follow 确认** 时 create 会直接 `FIELDS_REQUIRED`。把 `<>` 换成你的真值后再跑：

```bash
cd hackathons/loops-agents-open-2026

loops project create --event agents-open-for-business \
  --name "Counselor's Table" \
  --tagline "Hire a capped Westerosi war agent on Celo — DeskEscrow, tagged hire, Altana session" \
  --description "See README: DeskEscrow auto settle + over-limit approve; hire-proxy tagged 0.01 USDT unlock; Altana grant/revoke + inference tip; agentId 10267. Demo https://www.sanguoxiangqi.cn/celo-junshi/. Not entering Corridors." \
  --repo-url https://github.com/rectinajh/dapan-junshi-celo \
  --demo-url https://www.sanguoxiangqi.cn/celo-junshi/ \
  --logo assets/cover.png \
  --video-url https://www.sanguoxiangqi.cn/celo-junshi/demo.mp4 \
  --screenshot assets/shots/lobby-hired.jpg \
  --screenshot assets/shots/board-play.jpg \
  --bounty-ids 8e75a6d8-8da4-483d-82bf-2274df0356f0 \
  --answer "Agent wallet=0xB675d67909185f5E983EC51b2AED14667eA31b33" \
  --answer "Payout wallet on Celo=0xB675d67909185f5E983EC51b2AED14667eA31b33" \
  --answer "ERC-8004 agent ID=10267" \
  --answer "Attribution tag=celo_a7a9f0d41fd3" \
  --answer "x402 PayTo address=0xB675d67909185f5E983EC51b2AED14667eA31b33" \
  --answer "Named user=Table host / player who hires a capped AI counselor to sit a three-house elimination game; volume from hackathon demo + tagged mainnet hire." \
  --answer "Altana Agent Wallets track details=Altana wallet 0xB675…1b33 (EIP-7702=EOA); session cap=1 USD₮/day allowlist=USDT expiry=2026-12-15; grant https://celoscan.io/tx/0x4bd64f647b8ac8417613880b5b81914b0fb2ad530710d281ae5139aea8665e50 revoke https://celoscan.io/tx/0xc2fd0e8f95b29e0c6143fd48da0febe23bde31c6907d38f9d194c3cf5fd77084" \
  --answer "Team contacts=Rectina JH, rectinajh@gmail.com, X @wingoaaal" \
  --answer "Founder and/or Project Handles on X=https://x.com/wingoaaal" \
  --answer "Follow @Celo and @CeloDevs on X=yes"
# 先看 draft；确认后再加 --confirm
```

有 Self / Vault 证据时再追加 `--bounty-ids`。

## 证据速查（填表 / 评委）

| 项 | 值 |
|----|-----|
| Tag | `celo_a7a9f0d41fd3` |
| PayTo / Altana wallet | `0xB675d67909185f5E983EC51b2AED14667eA31b33` |
| agentId | `10267` · [8004scan](https://www.8004scan.io/agents/eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432:10267) |
| DeskEscrow | [0x0aea…5693](https://celoscan.io/address/0x0aea880f18232fe82eda800a874f5cbe99dd5693) |
| Settle | https://celoscan.io/tx/0x622a19f8142b21f48f78374a26423d810681e578be5b6a0859e9d9b791fb35cc |
| Over-limit approve | https://celoscan.io/tx/0x8c3b29373d47b2712fafeb8e2edd0987b8262a35f9bd3b7fb7825ae3136dfdb6 |
| Altana grant | https://celoscan.io/tx/0x4bd64f647b8ac8417613880b5b81914b0fb2ad530710d281ae5139aea8665e50 |
| Altana revoke | https://celoscan.io/tx/0xc2fd0e8f95b29e0c6143fd48da0febe23bde31c6907d38f9d194c3cf5fd77084 |
| Inference tip | https://celoscan.io/tx/0x7a93211f7a1f95a7e0991e1757d6c564dc4bf444657e56671ab754484c28eb6a |
| **Independent hire** | https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c |
| JSON | `docs/escrow-evidence.json` · `altana-evidence.json` · `inference-payment.json` |

## 独立雇佣（已完成）

- Payer: `0x2467cCc560323C3aF7CC91a17ee9CFF6500dcdA7`  
- Tx: https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c  
- Evidence: [`hire-evidence.json`](./hire-evidence.json) · `assets/shots/lobby-hired.jpg` · `board-play.jpg`

## 30 秒 pitch

1. **Real hire** — 独立钱包打标付费才解锁坐镇（已有主网 tx）  
2. **Real escrow** — DeskEscrow 锁款；终局/认输自动放；超限要 owner 批  
3. **Real cap** — Altana 限额 + 一键 revoke + 打标推理小费  
