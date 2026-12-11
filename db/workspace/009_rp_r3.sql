-- PiLine workspace migration v8 -> v9 (RP R3: consult between agents).
-- agent_messages.kind gains 'consult' (a question from one node's agent to
-- another node's agent) and 'consult_reply' (the routed agent's answer). The
-- kind CHECK cannot be altered in place, so the table is rebuilt; every old
-- row and all foreign keys are carried over, and the four indexes are
-- recreated after the rename. New nullable columns: which ask a reply points
-- to, which node/session the consult was routed to, the reply text and its
-- timestamp. status reuses pending / adds replied / unroutable (NULL = not
-- applicable, e.g. notify rows and pre-R2 rows). Value domains beyond the
-- CHECK are enforced app-side.
CREATE TABLE agent_messages_v9 (
  id                      TEXT PRIMARY KEY NOT NULL,
  root_session_id         TEXT NOT NULL,
  task_id                 TEXT,
  node_id                 TEXT,
  from_kind               TEXT NOT NULL CHECK (from_kind IN ('agent_instance','l0','human')),
  from_agent_instance_id  TEXT,
  from_session_id         TEXT,
  from_agent_id           TEXT,
  to_kind                 TEXT NOT NULL CHECK (to_kind IN ('agent_instance','l0','human')),
  to_agent_instance_id    TEXT,
  to_session_id           TEXT,
  to_agent_id             TEXT,
  kind                    TEXT NOT NULL CHECK (kind IN ('report','ask','escalate','notify','consult','consult_reply')),
  summary                 TEXT NOT NULL DEFAULT '',
  options_json            TEXT,
  multi                   INTEGER NOT NULL DEFAULT 0,
  answer                  TEXT,
  answered_at             INTEGER,
  answered_by_session     TEXT,
  timeout_at              INTEGER,
  status                  TEXT,
  reply_to_message_id     TEXT,
  target_node_id          TEXT,
  target_session_id       TEXT,
  reply_text              TEXT,
  replied_at              INTEGER,
  created_at              INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE SET NULL,
  FOREIGN KEY (from_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  FOREIGN KEY (from_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  FOREIGN KEY (to_agent_instance_id) REFERENCES agent_instances(id) ON DELETE SET NULL,
  FOREIGN KEY (to_agent_id) REFERENCES agents(id) ON DELETE SET NULL,
  CHECK ((from_kind = 'agent_instance' AND from_agent_instance_id IS NOT NULL AND from_session_id IS NULL AND from_agent_id IS NULL) OR (from_kind = 'l0' AND from_session_id IS NOT NULL AND from_agent_instance_id IS NULL AND from_agent_id IS NULL) OR (from_kind = 'human' AND from_agent_id IS NOT NULL AND from_agent_instance_id IS NULL AND from_session_id IS NULL)),
  CHECK ((to_kind = 'agent_instance' AND to_agent_instance_id IS NOT NULL AND to_session_id IS NULL AND to_agent_id IS NULL) OR (to_kind = 'l0' AND to_session_id IS NOT NULL AND to_agent_instance_id IS NULL AND to_agent_id IS NULL) OR (to_kind = 'human' AND to_agent_id IS NOT NULL AND to_agent_instance_id IS NULL AND to_session_id IS NULL))
) STRICT;

INSERT INTO agent_messages_v9
  (id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,
   to_kind,to_agent_instance_id,to_session_id,to_agent_id,kind,summary,options_json,multi,answer,
   answered_at,answered_by_session,timeout_at,status,created_at)
SELECT id,root_session_id,task_id,node_id,from_kind,from_agent_instance_id,from_session_id,from_agent_id,
   to_kind,to_agent_instance_id,to_session_id,to_agent_id,kind,summary,options_json,multi,answer,
   answered_at,answered_by_session,timeout_at,status,created_at
FROM agent_messages;

DROP TABLE agent_messages;
ALTER TABLE agent_messages_v9 RENAME TO agent_messages;

CREATE INDEX ix_messages_task ON agent_messages(task_id, created_at);
CREATE INDEX ix_messages_root ON agent_messages(root_session_id, created_at);
CREATE INDEX ix_messages_from ON agent_messages(from_agent_instance_id) WHERE from_agent_instance_id IS NOT NULL;
CREATE INDEX ix_messages_to ON agent_messages(to_agent_instance_id) WHERE to_agent_instance_id IS NOT NULL;
