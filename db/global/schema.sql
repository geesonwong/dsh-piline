-- PiLine SQLite global schema v1
-- One file per DSH profile at $DSH_PROFILE_DIR/dsh-piline/global.db.
-- Only plugin-level metadata and settings live here; no workspace data.

CREATE TABLE global_meta (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  instance_id    TEXT NOT NULL CHECK (length(trim(instance_id)) > 0),
  plugin_version TEXT NOT NULL CHECK (length(trim(plugin_version)) > 0),
  created_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
  updated_at     INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;

CREATE TABLE global_settings (
  key        TEXT PRIMARY KEY NOT NULL CHECK (length(trim(key)) > 0),
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
) STRICT;
