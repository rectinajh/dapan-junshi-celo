# Altana Smart Agentic Wallet（主赛道）

官方：[Altana on Celo](https://docs.celo.org/build/agents/altana) · [ERC-8004 via Altana](https://docs.altana.network/sdk/erc8004)

## 要交的证据

1. Altana wallet 地址  
2. Session 限额：spend cap / contract allowlist / expiry  
3. **Revoke 交易 hash**（一笔撤销）  
4. （加分）session 内一笔 x402 自付推理或 buy 调用  

## 推荐操作顺序

1. 在 Altana 创建非托管 Smart Agentic Wallet（owner 持 admin key）  
2. 首次 `grantSession` 时可自动注册 ERC-8004；或设自定义名「大盘军师」后注册  
3. Session 参数建议演示值：
   - spend cap：例如每日 ≤ 1 USD₮  
   - allowlist：x402 facilitator / USDT / 本仓 hire 相关合约  
   - expiry：黑客松截止后数日  
4. 用 session key 付一笔小额 x402（军师自付推理）  
5. Owner 发一笔 revoke，把 hash 填进 `docs/SUBMIT.md`  

## 与本产品的对应

| Altana 概念 | 坐镇叙事 |
|-------------|---------|
| Owner admin key | 你（坐镇雇主 / 产品方） |
| Session key | 军师代打权限 |
| Spend cap | 军师花钱上限 |
| Allowlist | 只能调收银 / 推理相关合约 |
| Revoke | 随时收回军师钥匙 |

不要把奖池提现合约放进 allowlist。
