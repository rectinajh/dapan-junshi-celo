# 需人工完成的主网步骤（截止前）

## 已完成

| 步骤 | 状态 |
|------|------|
| 1 Loops 登录 / tag | `celo_a7a9f0d41fd3` |
| 2 ERC-8004 | `agentId=10267` · PayTo=`0xB675…1b33` |
| 3 Altana grant+revoke | [`altana-evidence.json`](./altana-evidence.json) |
| 4 DeskEscrow 部署+自动放款+超限批 | [`escrow-evidence.json`](./escrow-evidence.json) |
| 5 打标推理小费 | [`inference-payment.json`](./inference-payment.json) |
| 6 独立钱包雇佣 | https://celoscan.io/tx/0x88b14f9db9bc9a63411ac542c7eec354723ec79f7be834f8f704e4ab4101e30c · payer `0x2467…dcdA7` · 0.01 USDT tagged · unlocked Start sitting |
| 7 英文 walkthrough | https://www.sanguoxiangqi.cn/celo-junshi/demo.mp4 |
| 8 公开仓 push | https://github.com/rectinajh/dapan-junshi-celo |

## 提交

- [x] `loops project create --confirm` · projectId `98092646-0116-52e5-bb2d-f8a71eb0017f` · tag `celo_a7a9f0d41fd3`

## 可选

- Self Protocol 真挂载（当前 hire 闸门用 `SELF_VERIFIED=1`）  
- Agent Vault 登录截图  
- `JUNSHI_REQUIRE_PAYMENT=1` + `INFERENCE_PAYMENT_TX=<hash>` 打开推理 402 闸  
