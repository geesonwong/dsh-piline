-- PiLine workspace migration v26 -> v27 (v0.4.0 M2: Task 暂停升格与归档分离).
-- 1) tasks.status CHECK 改为 5 态：not_started / running / paused / completed / terminated（取消任务级 blocked）。
-- 2) 旧暂停 blocked + status_reason='paused' → status='paused' + status_reason=NULL。
--    其余 blocked（旧「负责人退出」/「打回超限」残留）→ running（D14/D17 取消任务级 blocked；
--    打回超限降级为环节受阻 + 关注标记），status_reason 清空。
-- 3) SQLite 改 CHECK 需重建表：tasks_new → 拷数据 → DROP tasks → RENAME → 重建索引与触发器。
-- 外键引用 tasks 的子表（nodes / agent_instances / agent_sessions / task_events / human_asks /
-- agent_consults / task_notices / dispatches / task_artifacts / node_leases）不做改动；
-- 迁移器 ensureDatabase 在事务外已置 PRAGMA foreign_keys=OFF，并在 COMMIT 前跑 foreign_key_check。
-- 本文件由 ensureDatabase 的 withImmediateTx 单事务执行，任一步失败整步回滚。

CREATE TABLE tasks_new (
  id                    TEXT PRIMARY KEY NOT NULL,
  workspace_id          TEXT NOT NULL,
  display_id            TEXT NOT NULL,
  root_session_id       TEXT NOT NULL,
  source_session_id     TEXT NOT NULL DEFAULT '',
  graph_id              TEXT NOT NULL,
  graph_version_id      TEXT NOT NULL,
  title                 TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description           TEXT NOT NULL DEFAULT '',
  l1_agent_id           TEXT NOT NULL,
  l1_agent_instance_id  TEXT,
  status                TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','running','paused','completed','terminated')),
  status_reason         TEXT,
  completed_end_node_id TEXT,
  outcome               TEXT CHECK (outcome IS NULL OR outcome IN ('success','cancel','abort')),
  created_at            INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at            INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  closed_at             INTEGER,
  priority              INTEGER NOT NULL DEFAULT 2 CHECK (priority BETWEEN 0 AND 4),
  cycle                 TEXT NOT NULL DEFAULT '',
  module                TEXT NOT NULL DEFAULT '',
  temp_dir              TEXT NOT NULL DEFAULT '',
  note                  TEXT NOT NULL DEFAULT '{}',
  revision              INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  archived_at           INTEGER,
  UNIQUE (workspace_id, display_id),
  FOREIGN KEY (graph_id) REFERENCES graphs(id) ON DELETE RESTRICT,
  FOREIGN KEY (graph_version_id) REFERENCES graph_versions(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_agent_id) REFERENCES agents(id) ON DELETE RESTRICT,
  FOREIGN KEY (l1_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (completed_end_node_id) REFERENCES nodes(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED
) STRICT;

INSERT INTO tasks_new (
  id, workspace_id, display_id, root_session_id, source_session_id, graph_id, graph_version_id,
  title, description, l1_agent_id, l1_agent_instance_id, status, status_reason, completed_end_node_id,
  outcome, created_at, updated_at, closed_at, priority, cycle, module, temp_dir, note, revision, archived_at
)
SELECT
  id, workspace_id, display_id, root_session_id, source_session_id, graph_id, graph_version_id,
  title, description, l1_agent_id, l1_agent_instance_id,
  CASE WHEN status = 'blocked' AND status_reason = 'paused' THEN 'paused'
       WHEN status = 'blocked' THEN 'running'
       ELSE status END,
  CASE WHEN status = 'blocked' THEN NULL ELSE status_reason END,
  completed_end_node_id, outcome, created_at, updated_at, closed_at, priority, cycle, module, temp_dir, note, revision, archived_at
FROM tasks;

DROP TABLE tasks;
ALTER TABLE tasks_new RENAME TO tasks;

CREATE INDEX ix_tasks_root ON tasks(root_session_id, status);
CREATE INDEX ix_tasks_graph ON tasks(graph_id, graph_version_id, status);
CREATE INDEX ix_tasks_active ON tasks(archived_at, created_at DESC);
CREATE INDEX ix_tasks_l1 ON tasks(l1_agent_id);

CREATE TRIGGER trg_tasks_l1_kind_ins
BEFORE INSERT ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_tasks_l1_kind_upd
BEFORE UPDATE OF l1_agent_id ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_tasks_graph_version_ins
BEFORE INSERT ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: graph_version must be published and belong to graph')
  WHERE NOT EXISTS (SELECT 1 FROM graph_versions WHERE id = NEW.graph_version_id AND graph_id = NEW.graph_id AND status = 'published');
END;

CREATE TRIGGER trg_tasks_graph_version_upd
BEFORE UPDATE OF graph_id, graph_version_id ON tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'tasks: graph_version must be published and belong to graph')
  WHERE NOT EXISTS (SELECT 1 FROM graph_versions WHERE id = NEW.graph_version_id AND graph_id = NEW.graph_id AND status = 'published');
END;
