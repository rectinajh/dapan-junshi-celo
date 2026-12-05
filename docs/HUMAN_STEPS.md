# 需人工完成的主网步骤（截止前）

代码与演示站已就绪；下列项依赖你的 Loops 登录、私钥与**独立用户钱包**，本地无法代签计分雇佣。

## 已完成

| 步骤 | 状态 |
|------|------|
| 1 Loops 登录 / tag | `celo_a7a9f0d41fd3` |
| 2 ERC-8004 | `agentId=10267` · PayTo=`0xB675…1b33` |
| 3 Altana grant+revoke | [`altana-evidence.json`](./altana-evidence.json) |
| 4 DeskEscrow 部署+自动放款+超限批 | [`escrow-evidence.json`](./escrow-evidence.json) |
| 5 打标推理小费 | [`inference-payment.json`](./inference-payment.json) |

## 下一步（计分关键）

### 独立用户雇佣（计分关键）

独立钱包示例：`0x2467cCc560323C3aF7CC91a17ee9CFF6500dcdA7`（勿用 PayTo `0xB675…`）。  
雇佣价 **0.01 USDT**/次（Celo USDT）。PayTo 为 EIP-7702，带标 CELO tip 会失败。

1. 确认钱包有 ≥0.01 Celo USDT  
2. 打开 https://www.sanguoxiangqi.cn/celo-junshi/  
3. 点 **Pay hire with wallet** → 确认（自动打标）  
4. Hired 后点 **Start sitting**  
5. tx 填进 [`SUBMIT.md`](./SUBMIT.md) Independent hire tx  

**不要用 PayTo 同地址自转。** Local demo 不计分。

### 提交前再确认

1. `git push` 公开仓 https://github.com/rectinajh/dapan-junshi-celo（含 contracts / evidence / hire UI）  
2. 按 [`SUBMIT_PACK.md`](./SUBMIT_PACK.md) 跑 `loops project create`（先 draft，再 `--confirm`）

## 可选

- Self Protocol 真挂载（当前 hire 闸门用 `SELF_VERIFIED=1`）  
- Agent Vault 登录截图  
- `JUNSHI_REQUIRE_PAYMENT=1` + `INFERENCE_PAYMENT_TX=<hash>` 打开推理 402 闸 
