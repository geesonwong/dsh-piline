-- PiLine workspace migration v10 -> v11: tasks.module (模块标签).
-- Scope: one free-form display label per task; '' means "no module". No index
-- and no new table: the task page groups/filters module in memory, and the
-- column is not used by any query predicate.
-- MUST run with PRAGMA foreign_keys=OFF: the lifecycle runner disables FKs for
-- every migration transaction, and a manual run must do the same.
-- SQLite adds a NOT NULL column with a constant default in place (no table
-- rebuild), because every existing row gets the default ''.
ALTER TABLE tasks ADD COLUMN module TEXT NOT NULL DEFAULT '';
