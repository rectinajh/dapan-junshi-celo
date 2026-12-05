# Loops 提交清单 · Agents Open for Business

| 项 | 值 |
|----|-----|
| 截止 | 2026-12-07 09:00 GMT（上海 17:00） |
| 公开仓 | https://github.com/rectinajh/dapan-junshi-celo |
| 主赛道 | Altana Smart Agentic Wallets |
| 顺手 | Self Agent ID · Agent Vault（登录轻量） |
| 不报 | Stablecoin Corridors |

## 证据表（提交前填齐）

| 证据 | 填这里 |
|------|--------|
| Attribution tag | _报名后粘贴_ |
| x402 PayTo | _0x…_ |
| ERC-8004 agentId | _注册后填_ |
| 8004scan 链接 | https://8004scan.io/… |
| Self Agent ID | _验身后填_ |
| Altana wallet | _0x…_ |
| Session 限额摘要 | cap=… / allowlist=… / expiry=… |
| Revoke tx | https://celoscan.io/tx/… |
| 独立用户雇佣 tx | https://celoscan.io/tx/… |
| 独立用户说明 | 团队外钱包；非自转 |
| 演示 URL | https://www.sanguoxiangqi.cn/celo-junshi/ （已上线；可先本地 demo 解锁） |
| Agent Vault 登录证明 | 截图 / 说明（登录即达标） |
| Skill | `.agents/skills/loops-agents-open-for-business/`（已 `npx loopshouse add`） |

## 评委 30 秒三亮点

1. **真雇佣：** 独立钱包付一笔打标佣金才解锁坐镇  
2. **真限额：** Altana session 管住军师花钱，可一笔收回  
3. **真身份：** ERC-8004 + Self，未验身不能收费上桌  

## 可粘贴简介（Altana + Self）

**Title:** Dapan Junshi — hire a capped Xiangqi agent on Celo  

**One-liner:** Off-chain three-player Chinese chess; on Celo the junshi agent has an ERC-8004 (+ Self) identity, collects a tagged hire fee over x402, and spends only inside an Altana session key (cap, allowlist, expiry, revocable).  

**What is new (from 20 Nov):** hire gate, attribution-tagged payments, ERC-8004 registration, Self gate, Altana session/revoke. The board rules come from our existing open-source Sanren Xiangqi base.  

**Tracks:** Altana Smart Agentic Wallets (primary), Self Agent ID, Agent Vault login demo.  

**Named user / real job:** An independent wallet hired the junshi and unlocked a sitting game; the agent played legal moves only and can pay its own inference inside the session cap.

## 赛道自检

### Altana

- [ ] 非托管 Altana wallet  
- [ ] Session：spend cap + allowlist + expiry  
- [ ] Revoke tx hash  
- [ ] （加分）session 内 x402 自付  

### Self Agent ID

- [ ] 军师挂 Self  
- [ ] 服务用 Self 决定能否收费  
- [ ] 付款走 x402 / 打标稳定币  

### Agent Vault（轻量）

- [ ] 军师经 Agent Vault 登录现有游戏站（无需刷卡）  
- [ ] 另有一笔链上 x402  

## 提交前

- [ ] 公开 GitHub 可打开  
- [ ] 主网活动均带 tag  
- [ ] README 新旧边界清楚  
- [ ] 独立用户非自转  
