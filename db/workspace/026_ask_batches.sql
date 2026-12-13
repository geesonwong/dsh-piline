-- PiLine workspace migration v25 -> v26 (v0.4.0: 提问成组与一次性提交).
-- 同一任务 + 同一环节 + 同一发问 Agent 实例的未答问题归为一组（batch_id），组内按 seq 排序；
-- 题目新增描述（detail）；options_json 自 v26 起存 [{label, description, recommended}]，
-- 历史行保持原样（字符串数组），由读取方归一化。全局库无 human_asks 表，保持 v24。

ALTER TABLE human_asks ADD COLUMN batch_id TEXT NOT NULL DEFAULT '';
ALTER TABLE human_asks ADD COLUMN seq INTEGER NOT NULL DEFAULT 0;
ALTER TABLE human_asks ADD COLUMN detail TEXT NOT NULL DEFAULT '';

-- 历史提问各自成组，编号沿用行 id，保证组编号非空且稳定。
UPDATE human_asks SET batch_id = id WHERE batch_id = '';
