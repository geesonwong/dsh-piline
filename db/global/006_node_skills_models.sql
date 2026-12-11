-- PiLine global migration v5 -> v6: per-node Skills and models for shared graphs.
-- Same shape as global_agents.models_json: ordered JSON arrays, the first entry
-- is the default. Copied into a workspace graph node on `graph.copyGlobal`.
ALTER TABLE global_graph_nodes ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE global_graph_nodes ADD COLUMN models_json TEXT NOT NULL DEFAULT '[]';