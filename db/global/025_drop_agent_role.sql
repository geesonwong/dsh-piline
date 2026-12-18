-- v25：删除 global_agents.role（调整18，D15=A 连库表列一并删除）。
-- 无索引、触发器、视图或 CHECK 引用该列；只删这一列，其余列与行保持不动。
ALTER TABLE global_agents DROP COLUMN role;
