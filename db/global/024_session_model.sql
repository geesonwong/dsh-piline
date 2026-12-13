-- PiLine global migration v23 -> v24 (v0.4 M10: 默认模型归属改到会话，与工作区同规则).
-- Geeson 拍板：默认模型属于「会话」，不属于 Agent，也不属于节点；一个会话只有一个默认模型。
-- Step 1: global_graph_sessions 加列 model TEXT NOT NULL DEFAULT ''（provider/model 形态，空串表示沿用默认）。
-- Step 2: global_agents 移除 model / models_json，global_graph_nodes 移除 models_json（历史非空值直接丢弃，不迁移）。
-- 依赖核查：上述三列在索引、触发器、视图、外键与 CHECK 中均零引用；Node 26 内置 SQLite (3.46+)
-- 原生支持事务内 ALTER TABLE ... DROP COLUMN，失败整步回滚；幂等性由 ensureDatabase 重入版本检查保证。

ALTER TABLE global_graph_sessions ADD COLUMN model TEXT NOT NULL DEFAULT '';
ALTER TABLE global_agents DROP COLUMN model;
ALTER TABLE global_agents DROP COLUMN models_json;
ALTER TABLE global_graph_nodes DROP COLUMN models_json;
