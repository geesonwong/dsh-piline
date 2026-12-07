# PiLine v0.9 Gemini 独立代码审查与修复记录

- 审查 Agent：`gemini-review-3`
- 模型：`xlue-openai / gemini-4-argon`
- 审查方式：零共享上下文、只读、全量工作区代码；允许跑测试，禁止改文件。
- 审查结果：3 P0 + 9 P1 + 5 P2。

## 已修复

| 编号 | 问题 | 修复 |
|---|---|---|
| P0-1 | 任务「工作流视图」缺 `t.layout` / `t.edges`，必现 `TypeError` | `pMapTask` 补齐节点 x/y、layout、edges；EGO 实测画布正常 |
| P0-2 | 全局设计库缺已发布不可变、单草稿、Start/End、Rework、人工/Agent 匹配约束 | `db/global/design.sql` 增加唯一索引与可增量的触发器；`globalAction graph.save` 增加前置校验 |
| P0-3 | 无 `sessionId` 请求复用 `currentSessionId`，多工作区可能串库 | 移除默认回退；无 session 时只用第一个工作区，未知 session 返回 404；内部动作显式传当前 session |
| P1-1 | `pApply` 把 `avatarSeed` / `basePrompt` 映射成 `seed` / `prompt`，界面读 `a.avatarSeed` / `a.base` 得到 undefined | 同时写入两个别名，Agent 头像是/提示词恢复 |
| P1-2 | 开始任务后 Focus 看不到就绪节点；Agent 节点无 UI 完成入口；后续人工节点提前亮红点 | `startTask` 激活全部首节点；Focus 纳入 `isReady`；人工节点就绪置 `blocked/human`；抽屉补「完成环节」；只对已就绪人工节点显示确认 |
| P1-3 | 发布后仍停在编辑器，再点保存草稿报 immutable | 发布成功后回图库并清空编辑态 |
| P1-4 | 编辑器缺 `@L1` 选项，默认 L1 漏 `tier='both'` | 补 `@L1` 选项；默认 L1 过滤 L1 + both |
| P1-5 | 任务节点负责人用 displayName 查 `AG`，共享/改名 Agent 头像退化 | `state` 返回 `l1AgentId` / `assigneeAgentId`；前端按 ID 查，克隆 ID 映射回共享 ID |
| P1-6 | 抽屉内确认/完成后抽屉不刷新 | `pApply` 保留 selection 并重开抽屉；节点完成后实测状态同步 |
| P1-7 | `reworkTask` 不校验上限、不置回跳节点 ready、超限 500 | 校验 rework 边与 max_iterations；置目标 ready，重开任务并 reconcile |
| P1-8 | 全局名称/Agent 配置变更后工作区 clone 不同步 | 更新 clone graph 名称/描述；clone Agent 同步 display/role/tier/model/头像/提示词/Skills |
| P1-9 | 空白无连边工作流也能发布，任务必卡死 | 工作区和全局 publish 增加 Start→全部节点、全部节点→End 的连通性校验 |

## 仍保留的 P2（不在本轮功能修复内）

- `client.js` 里保留了一段旧 React UI 死代码（实际只挂 iframe 壳），可下一轮清理。
- `db/apply-global.mjs` / `db/verify.mjs` 还没把 `global/design.sql` / `seed.sql` 纳入 CLI 验证；旧 v0.7 单库文件仍留在 `db/`。
- `state()` 仍有 N+1 查询；数据量大时再合并批量查询。
- 全局 seed 每次启动重跑（INSERT OR IGNORE），可纳入 schema_version 迁移管理。

## 修复后验证

- `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test dsh-plugin/tests/*.test.mjs`：**40 pass / 0 fail**
- `db/verify.mjs`：**ALL PASS**
- EGO 实测：
  - 任务工作流画布正常
  - Agent 头像种子/基础提示词正常
  - 任务开始后首节点在 Focus 可见、可完成
  - 节点完成后抽屉同步刷新
  - 全局设计页、右栏、共享工作流任务保持可用
