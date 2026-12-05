# 需人工完成的主网步骤（截止前）

代码与演示站已就绪；下列项依赖你的 Loops 登录、私钥与独立用户钱包，**本地无法代签**。

## 1. Loops 登录与报名（拿 tag）

**已完成（2026-12-05）：** 已登录 `rectinajh@gmail.com`，已 enroll。

| | |
|--|--|
| Attribution tag | `celo_a7a9f0d41fd3` |
| dataSuffix | `0x63656c6f5f613761396630643431666433110080218021802180218021802180218021` |

已写入本地 `.env` 与服务器 `hire.env`（`attributionTagPresent=true`）。

下一步还缺：`PRIVATE_KEY`（注册 8004 / 打标交易）、`X402_PAYTO`（收银地址，可与 agent 钱包相同）。

## 2. ERC-8004 注册

先把 `agent/agent.json` 部署在 `https://www.sanguoxiangqi.cn/celo-junshi/agent.json`（已部署），再：

```bash
PRIVATE_KEY=0x… ATTRIBUTION_TAG=… AGENT_URI=https://www.sanguoxiangqi.cn/celo-junshi/agent.json \
  npm run register:8004
```

把返回的 `agentId` 填回 `agent.json` 的 `registrations` 并再上传；Self Agent ID 按 [Self 文档](https://docs.self.xyz/docs/agent-id/overview) 绑同一军师。

## 3. Altana session

按 [`scripts/altana-session.md`](../scripts/altana-session.md) 创建钱包、grant、revoke；hash 写入 `SUBMIT.md`。

## 4. 独立用户雇佣

用**团队外**钱包付一笔打标 USDT/小额 CELO 到 PayTo → 在演示站粘贴 tx → 验单解锁 → 坐镇一局。自转不计分。

## 5. 提交

```bash
loops project create --event agents-open-for-business \
  --name "Dapan Junshi" \
  --repoUrl https://github.com/rectinajh/dapan-junshi-celo \
  --tagline "Hire a capped three-sided-chess counselor on Celo" \
  --demoUrl https://www.sanguoxiangqi.cn/celo-junshi/
# 先看 draft，确认后再加 --confirm
```
