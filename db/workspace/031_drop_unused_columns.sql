-- v31：删除 4 个零引用列（T014 S5，R1 probe-schema-usage 证实源码 0 引用）。
-- tasks.source_session_id / agent_skills.source_root / agent_skills.validated_at 直接 DROP；
-- task_artifacts.created_by_agent_id 在 FOREIGN KEY 子句中（SQLite 禁止直接 DROP），整表重建保行数。
ALTER TABLE agent_skills DROP COLUMN source_root;
ALTER TABLE agent_skills DROP COLUMN validated_at;
ALTER TABLE tasks DROP COLUMN source_session_id;
CREATE TABLE task_artifacts_v31 (
  id                           TEXT PRIMARY KEY NOT NULL,
  task_id                      TEXT NOT NULL,
  node_id                      TEXT,
  kind                         TEXT NOT NULL,
  title                        TEXT NOT NULL DEFAULT '',
  value                        TEXT NOT NULL,
  created_by_session_id        TEXT,
  created_at                   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_session_id) REFERENCES agent_sessions(id) ON DELETE SET NULL
) STRICT;
INSERT INTO task_artifacts_v31 (id, task_id, node_id, kind, title, value, created_by_session_id, created_at)
  SELECT id, task_id, node_id, kind, title, value, created_by_session_id, created_at FROM task_artifacts;
DROP TABLE task_artifacts;
ALTER TABLE task_artifacts_v31 RENAME TO task_artifacts;
CREATE INDEX ix_artifacts_task ON task_artifacts(task_id);
