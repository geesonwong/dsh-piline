-- PiLine workspace migration v12 -> v13：nodes.skills_json（任务级节点 Skills 快照）。
-- 范围：把「开始/结束」节点与业务节点完全对齐——两者都已有 prompt，本次补齐 skills。
-- 名字与 graph_nodes.skills_json 保持一致（同一 `nodeListJson` 序列化：字符串数组）。
-- 为什么需要任务级快照：graph_nodes 是模板，nodes 是任务实例；派工与核验读实例行，
-- 模板改动不能回改已在跑的任务。
-- SQLite 允许带常量默认值就地加 NOT NULL 列（不重建表），老任务一律得到 '[]'。
-- MUST 与 lifecycle 运行器一致：迁移事务内关闭外键。
ALTER TABLE nodes ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]';