# 大盘军师 · 付费坐镇（Celo）

> [Agents Open for Business](https://www.loops.house/agents-open-for-business) 投稿 · **Altana Smart Agentic Wallets**（主）+ **Self Agent ID**（顺手）+ Agent Vault 轻量登录演示

**一句话：** 棋盘仍在链下跑；Celo 主网只接军师 **ERC-8004 身份**、**雇佣付款**、**Altana session 限额**。真人雇一名验过身的军师坐镇陪练，军师在限额内收佣、用 x402 付推理费，但不能把钱提走。

| 项 | 内容 |
|----|------|
| 作品形态 | 网站 + 极小代理（雇佣闸 / DeepSeek）+ 链上身份与收银脚本 |
| 赛道 | **Altana** · **Self Agent ID** ·（可选）Agent Vault 登录 |
| 棋规底座 | 剥离自 [sanguo-xiangqi-minigame](https://github.com/rectinajh/sanguo-xiangqi-minigame) / [dapan-junshi-emerge](https://github.com/rectinajh/dapan-junshi-emerge) |
| 本仓「新做」 | ERC-8004、Self 门槛、x402/打标雇佣、Altana session、attribution tag |
| GitHub | https://github.com/rectinajh/dapan-junshi-celo |
| 链 | **Celo mainnet only**（计分活动） |

## 演示

- **静态站：** https://www.sanguoxiangqi.cn/celo-junshi/
- **雇佣 API：** https://www.sanguoxiangqi.cn/celo-api/hire/config
- **agent.json：** https://www.sanguoxiangqi.cn/celo-junshi/agent.json
- **8004 / Celoscan / Altana：** 见 [`docs/SUBMIT.md`](docs/SUBMIT.md) 证据表
- **人工主网步骤：** [`docs/HUMAN_STEPS.md`](docs/HUMAN_STEPS.md)

本地：

```bash
cd web && npm install && npm run dev
# 另开：node ../server/junshi-proxy.mjs
# 雇佣闸：node ../server/hire-proxy.mjs
```

## 玩法（最小闭环）

1. 军师已在 Celo 主网注册 ERC-8004，并（推荐）挂 Self Agent ID  
2. Owner 给军师一把 Altana session key（限额 / 合约白名单 / 到期，可一笔撤销）  
3. **独立钱包**用户付一笔打标雇佣费（x402 或 tagged transfer）→ 解锁「开始坐镇」  
4. 棋在链下：你坐一营，另两营军师从 `legalMoves` 里选着  
5. 军师可在 session 限额内用 x402 付自己的推理费  

细则见 [`docs/PLAY.md`](docs/PLAY.md)，投稿清单见 [`docs/SUBMIT.md`](docs/SUBMIT.md)。

## 架构

```text
独立用户钱包 ──x402 / tagged USDT──► hire-proxy（PayTo + Self 门槛）
                                         │
                                         ▼
                              解锁坐镇（链下 web）
legalMoves → Top3 → junshi-proxy（DeepSeek）←── 军师 session 可自付 x402
Owner ──Altana grantSession(cap, allowlist, expiry)──► 军师
```

| 文件 | 作用 |
|------|------|
| `web/src/hire.ts` | 雇佣状态、验单、闸门 |
| `server/hire-proxy.mjs` | 雇佣配置 / 验单 / Self 门槛开关 |
| `server/junshi-proxy.mjs` | DeepSeek 代理（Key 不上前端） |
| `agent/agent.json` | ERC-8004 注册文件 |
| `scripts/register-8004.mjs` | 主网注册身份（带 attribution tag） |
| `scripts/send-tagged-tx.mjs` | 打标交易样例 |
| `scripts/altana-session.md` | Altana grant / revoke 操作说明 |

## 旧有 / 本次新做

| 旧有（母项目 / emerge 底座） | 本次新做（本仓） |
|------------------------------|------------------|
| 三人圆盘棋规、合法着、灭国 | 军师 ERC-8004 + Self Agent ID 门槛 |
| 坐镇 UI、DeepSeek 择着/台词 | x402 / 打标雇佣付款闸门 |
| 本地/代理推理兜底 | Altana session 限额与可撤销 |
| 静态演示站能力 | attribution tag 接线与提交证据包 |

> 官方：代码从 **2025-11-20** 起算。现成三人象棋只当底座；评委请只把收银与 agent 身份计为新贡献。

## 合规与赛道红线

- 计分交易：**Celo 主网** + **报名时的 attribution tag**（漏打事后补不上）  
- 独立用户：团队外、非自出资钱包；自转计零分  
- 不逐步上棋上链；不做 Textile FX / 当地币走廊硬套  
- DeepSeek Key / 私钥只在 `.env`，不进库  

## Skill

```bash
npx loopshouse add agents-open-for-business
```
