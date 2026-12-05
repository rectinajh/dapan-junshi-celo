# Altana Smart Agentic Wallet（主赛道）

官方：[Altana on Celo](https://docs.celo.org/build/agents/altana) · [ERC-8004 via Altana](https://docs.altana.network/sdk/erc8004)

## 要交的证据

1. Altana wallet 地址  
2. Session 限额：spend cap / contract allowlist / expiry  
3. **Revoke 交易 hash**（一笔撤销）  
4. （加分）session 内一笔 x402 自付推理或 buy 调用  

## 一键脚本（推荐）

```bash
set -a && source .env && set +a
CELO_RPC_URL=https://rpc.ankr.com/celo npm run altana:session
```

产出：`docs/altana-evidence.json`（grant/revoke hash、cap、allowlist、expiry）。  
脚本会去掉 `CELO.provisionAlso=[ETHEREUM]`，避免 Eth nonce 覆盖 Celo EIP-7702 auth（否则 `invalid auth item nonce, expected N, got M`）。

## 推荐操作顺序

1. `npm run altana:session`（owner admin key = `PRIVATE_KEY`）  
2. 本仓已单独注册 ERC-8004 #10267，脚本里 `agentIdentity: false`  
3. Session 演示值：每日 ≤ 1 USD₮ · allowlist=USDT · expiry≈截止后数日  
4. （加分）用 session key 付一笔小额 x402  
5. Revoke hash 已写入 `docs/SUBMIT.md` / `altana-evidence.json`  

## 与本产品的对应

| Altana 概念 | 坐镇叙事 |
|-------------|---------|
| Owner admin key | 你（坐镇雇主 / 产品方） |
| Session key | 军师代打权限 |
| Spend cap | 军师花钱上限 |
| Allowlist | 只能调收银 / 推理相关合约 |
| Revoke | 随时收回军师钥匙 |

不要把奖池提现合约放进 allowlist。
