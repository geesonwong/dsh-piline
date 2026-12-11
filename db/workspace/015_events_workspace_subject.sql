-- PiLine workspace migration v14 -> v15：events.subject_kind CHECK 增加 'workspace'。
-- 背景：项目提示词（workspace.prompt.save）是无任务的工作区级事件，旧 CHECK 只允许
-- ('task','node','run','task_agent','agent')，工作区事件只能错标 'task'。
-- SQLite 不能原地改 CHECK：按标准 12 步重建 events（本表不被任何其他表引用，
-- 迁移事务内 foreign_keys=OFF；表上无触发器，触发器总数 25 不变；
-- 重建后原样重建 ix_events_task / ix_events_node，索引总数 43 不变）。
CREATE TABLE events_new (
  id                      TEXT PRIMARY KEY NOT NULL,
  task_id                 TEXT,
  node_id                 TEXT,
  run_id                  TEXT,
  subject_kind            TEXT NOT NULL CHECK (subject_kind IN ('task','node','run','task_agent','agent','workspace')),
  type                    TEXT NOT NULL,
  from_status             TEXT,
  to_status               TEXT,
  actor_agent_id          TEXT,
  actor_agent_instance_id TEXT,
  actor_session           TEXT,
  actor_kind              TEXT,
  note                    TEXT NOT NULL DEFAULT '',
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (run_id) REFERENCES node_runs(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL
) STRICT;

INSERT INTO events_new (id,task_id,node_id,run_id,subject_kind,type,from_status,to_status,actor_agent_id,actor_agent_instance_id,actor_session,actor_kind,note,created_at)
  SELECT id,task_id,node_id,run_id,subject_kind,type,from_status,to_status,actor_agent_id,actor_agent_instance_id,actor_session,actor_kind,note,created_at FROM events;

DROP TABLE events;
ALTER TABLE events_new RENAME TO events;

CREATE INDEX ix_events_task ON events(task_id, created_at);
CREATE INDEX ix_events_node ON events(node_id, created_at) WHERE node_id IS NOT NULL;
