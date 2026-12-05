# 玩法 · 付费坐镇军师（Celo）

## 用户是谁

- 想一个人也能打三人象棋的棋手  
- 愿意付一笔小额桌费/佣金，请验过身的军师代打另两营  

## 核心循环

1. 打开演示站 → 看军师 ERC-8004 / Self 状态  
2. 用**独立钱包**付雇佣费（打标）→ 闸门解锁  
3. 选营 → 开始坐镇 → 点子走棋；军师自动应着（合法着内）  
4. （演示）Owner 展示 Altana session 限额；可撤销  

## 链上 vs 链下

| 链下 | 链上（Celo mainnet） |
|------|----------------------|
| 棋盘、合法着、胜负 | ERC-8004 身份 |
| DeepSeek / 本地择着 | 雇佣付款 + attribution tag |
| UI / 战报 | Altana session 限额与 revoke |
| | Self Agent ID 验身门槛 |

## 明确不做

- 每步棋上链  
- 完整三家桌费匣自动分账（可后挂）  
- Textile FX / 魏蜀吴各一种币  

## 验收清单

- [ ] 未付款不能「开始坐镇」（或仅 demo 分支）  
- [ ] Self 未验身时 hire API 拒绝收费  
- [ ] 付款 tx 在 Celoscan 可见且含 tag  
- [ ] 8004scan 能打开军师身份  
- [ ] SUBMIT 留有 Altana revoke hash  
