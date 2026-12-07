# 全局共享定义

## 规则

- 全局工作流 / Agent 是 profile 级共享模板，所有工作区可见。
- 工作区看到的是**只读引用**；要定制先复制成工作区定义。
- 工作区可以直接用全局工作流创建任务。创建任务时：
  1. 取全局最新已发布版本；
  2. 把版本、节点、边和节点分配复制成工作区里的本地快照；
  3. 任务钉住这个本地快照，全局后续改版不影响已有任务。
- 工作区工作流可以指派全局 Agent；保存时会把该 Agent 复制到工作区本地，节点仍走工作区库。
- 全局 Agent / 工作流修改会立即影响之后新建的工作区任务和之后复制的定义。

## 数据表

全局库新增：

- `global_agents` / `global_agent_skills`
- `global_graphs` / `global_graph_versions`
- `global_graph_nodes` / `global_graph_edges`
- `global_node_assignments`

工作区不直接引用全局表（两个 SQLite 文件无法跨库外键），所以使用带前缀的本地副本：

- 运行任务用的隐藏快照：`clone:graph:*` / `clone:version:*` / `clone:agent:*`
- 用户手动复制的可见定义：正常 UUID，名称带「工作区副本」

## API

- `GET /api/piline/global/state`：全局工作流 / Agent
- `POST /api/piline/global/action`：`graph.create/save/publish/newDraft`、`agent.create/save/avatar`
- `GET /api/piline/global/export?graphId=...`
- `POST /api/piline/global/import`
- 工作区同名接口仍是 `/api/piline/state|action|export|import`，带 `sessionId`。
