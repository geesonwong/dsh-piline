-- PiLine workspace migration v5 -> v6: per-node Skills and models.
-- Same shape as agents.models_json: ordered JSON arrays, the first entry is the
-- default. Skills and models are node attributes; skills merge with the assigned
-- Agent's skills at run time, models[0] overrides the Agent's first model.
ALTER TABLE graph_nodes ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE graph_nodes ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]';