-- PiLine global migration v2 -> v3: multiple models per shared Agent.
-- `model` stays as the primary/legacy string; `models_json` is the ordered list
-- the panel edits. Existing rows keep `[]` and fall back to `model` at read time.
ALTER TABLE global_agents ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]';
