-- PiLine workspace migration v11 -> v12: tasks.note (任务笔记，U2).
-- Scope: one JSON-object TEXT column per task; single-level KV map whose values
-- are always strings. '{}'' means "no note yet". Validation (key charset/length,
-- value size, total size, key count) lives in the Host service, not in SQL —
-- SQLite cannot express it as CHECK without parsing JSON on every write.
-- MUST run with PRAGMA foreign_keys=OFF: the lifecycle runner disables FKs for
-- every migration transaction, and a manual run must do the same.
-- SQLite adds a NOT NULL column with a constant default in place (no table
-- rebuild), because every existing row gets the default '{}'.
ALTER TABLE tasks ADD COLUMN note TEXT NOT NULL DEFAULT '{}';
