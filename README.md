# dsh-plugin — PiLine 的 DSH 插件版

把 PiLine 的「任务 + 流水线 + L1/L2 子代理」压缩成 DSH 侧边栏里的一个本地插件。

- 状态：设计 v0.8；v1 单库 schema 是原型，正在重构为「全局库 + 每 workspace 独立库」；Host/Client 尚未开始。
- 数据：每 workspace 一个 SQLite（`<ws>/.dsh/dsh-piline/piline.db`），DSH 实例级 `global.db` 放 meta/settings；双库方案见 `docs/storage-layout-v0.8.md`；不连远程服务。
- 形态：DSH bundle（Host 端 + Client 端 + patch + locale）。
