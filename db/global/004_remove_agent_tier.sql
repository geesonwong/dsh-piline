DROP TRIGGER IF EXISTS trg_global_assign_kind_ins;
DROP TRIGGER IF EXISTS trg_global_assign_kind_upd;

-- PiLine global migration v3 -> v4: drop the shared Agent tier field.
-- Any agent can take L1/L2 duties now; `kind` still separates agent from human.
CREATE TABLE global_agents_new (
  id           TEXT PRIMARY KEY NOT NULL,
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

INSERT INTO global_agents_new
  (id, kind, name, display_name, role, avatar_color, avatar_seed, base_prompt, model, models_json, deleted_at, created_at, updated_at)
SELECT id, kind, name, display_name, role, avatar_color, avatar_seed, base_prompt, model, models_json, deleted_at, created_at, updated_at
FROM global_agents;

DROP TABLE global_agents;
ALTER TABLE global_agents_new RENAME TO global_agents;

CREATE TRIGGER trg_global_assign_kind_ins
BEFORE INSERT ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;

CREATE TRIGGER trg_global_assign_kind_upd
BEFORE UPDATE OF node_kind, assignee_kind, agent_id ON global_node_assignments
WHEN NEW.assignee_kind IN ('agent','human') AND NEW.agent_id IS NOT NULL
  AND (SELECT kind FROM global_agents WHERE id = NEW.agent_id) <> NEW.node_kind
BEGIN SELECT RAISE(ABORT, 'global assignment agent kind mismatch'); END;
