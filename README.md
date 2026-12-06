# dsh-plugin — PiLine 的 DSH 插件版

把 PiLine 的「任务 + 流水线 + L1/L2 子代理」压缩成 DSH 侧边栏里的一个本地插件。

- 状态：设计 v0.7；数据库 v1 schema 已落地（`db/`），Host/Client 尚未开始。
- 数据：每个工作区一个隐藏目录（SQLite），v1 schema/seed/verify 在 `db/`，不连远程服务。
- 形态：DSH bundle（Host 端 + Client 端 + patch + locale）。
