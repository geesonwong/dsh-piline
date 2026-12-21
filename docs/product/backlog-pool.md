# dsh-piline 需求池

> 只保留尚未建卡的 todo（需求、非阻塞缺陷、非阻塞技术债）。谁发现谁追加；建卡或修复后删行，追溯看任务／卡片。

| 编号 | 类型 | 发现来源 | 内容 | 证据位置 |
|---|---|---|---|---|
| RQ-20261222-01 | 缺陷 | T020 · S1 摸底 · 2026-12-22 | 历史任务的版本写法不统一（`0.7`、`v0.4.0`、`v0.4.0-verify`、`v0.4` 并存，另有空值），筛选与按版本分组时会被当成不同版本；需定版本号书写口径并决定是否清洗历史数据 | `sqlite3 .piline/db/piline.db "select cycle,count(*) from tasks group by cycle"`；`docs/product/requirements/T020.md` 第 5 节 |
