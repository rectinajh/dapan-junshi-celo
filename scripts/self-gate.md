# Self Agent ID 门槛

官方：[Self Agent ID](https://docs.self.xyz/docs/agent-id/overview)

## 本仓实现

`server/hire-proxy.mjs` 用环境变量 `SELF_VERIFIED=0|1` 控制是否允许收费：

- `0`：`/verify` 与 `/demo-unlock` 均拒绝（未验身军师不能上桌收费）  
- `1`：允许验单 / demo（演示或 Self 验身完成后打开）

生产应改为调用 Self API 查询军师 agentId 是否已挂 proof-of-human，再写回 `SELF_VERIFIED` 或运行时缓存。

## 提交证据

- Self 仪表盘截图 / agent 链接  
- 未验证时 API 返回错误的 curl 记录（对照）  
