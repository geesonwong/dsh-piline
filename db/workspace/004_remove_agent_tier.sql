-- PiLine workspace migration v3 -> v4: drop the Agent tier field.
-- Any agent can take L1/L2 duties now; `kind` still separates agent from human.
-- Rebuild the table (SQLite cannot drop a column used by a CHECK constraint)
-- and recreate the FK-referenced name index and L1 guards without tier.
DROP TRIGGER IF EXISTS trg_na_agent_kind_ins;
DROP TRIGGER IF EXISTS trg_na_agent_kind_upd;
DROP TRIGGER IF EXISTS trg_nodes_assignee_kind_ins;
DROP TRIGGER IF EXISTS trg_nodes_assignee_kind_upd;
DROP TRIGGER IF EXISTS trg_tasks_l1_kind_ins;
DROP TRIGGER IF EXISTS trg_tasks_l1_kind_upd;
DROP TRIGGER IF EXISTS trg_gv_default_l1_ins;
DROP TRIGGER IF EXISTS trg_gv_default_l1_upd;

CREATE TABLE agents_new (
  id           TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  kind         TEXT NOT NULL CHECK (kind IN ('agent','human')),
  name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
  display_name TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#475569',
  avatar_seed  TEXT NOT NULL DEFAULT 'default' CHECK (length(avatar_seed) BETWEEN 1 AND 64),
  base_prompt  TEXT NOT NULL DEFAULT '',
  model        TEXT NOT NULL DEFAULT '',
  models_json  TEXT NOT NULL DEFAULT '[]',
  deleted_at   INTEGER,
  created_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at   INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

INSERT INTO agents_new
  (id, workspace_id, kind, name, display_name, role, avatar_color, avatar_seed, base_prompt, model, models_json, deleted_at, created_at, updated_at)
SELECT id, workspace_id, kind, name, display_name, role, avatar_color, avatar_seed, base_prompt, model, models_json, deleted_at, created_at, updated_at
FROM agents;

DROP TABLE agents;
ALTER TABLE agents_new RENAME TO agents;
CREATE UNIQUE INDEX ux_agents_name ON agents(workspace_id, name) WHERE deleted_at IS NULL;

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

CREATE TRIGGER trg_gv_default_l1_ins
BEFORE INSERT ON graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_gv_default_l1_upd
BEFORE UPDATE OF default_l1_agent_id ON graph_versions
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'graph_versions: default_l1_agent_id must be an agent')
  WHERE NOT EXISTS (SELECT 1 FROM agents WHERE id = NEW.default_l1_agent_id AND kind = 'agent');
END;

CREATE TRIGGER trg_na_agent_kind_ins
BEFORE INSERT ON node_assignments
FOR EACH ROW WHEN NEW.agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'node_assignments: agent kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.agent_id) IS NOT NEW.node_kind;
END;

CREATE TRIGGER trg_na_agent_kind_upd
BEFORE UPDATE OF agent_id, node_kind ON node_assignments
FOR EACH ROW WHEN NEW.agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'node_assignments: agent kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.agent_id) IS NOT NEW.node_kind;
END;

CREATE TRIGGER trg_nodes_assignee_kind_ins
BEFORE INSERT ON nodes
FOR EACH ROW WHEN NEW.assignee_agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'nodes: assignee kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) IS NOT NEW.kind;
END;

CREATE TRIGGER trg_nodes_assignee_kind_upd
BEFORE UPDATE OF assignee_agent_id, kind ON nodes
FOR EACH ROW WHEN NEW.assignee_agent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'nodes: assignee kind mismatch')
  WHERE (SELECT kind FROM agents WHERE id = NEW.assignee_agent_id) IS NOT NEW.kind;
END;
