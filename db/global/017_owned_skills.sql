-- 017: 归属技能（ownedSkills）。全局模板存技能全文，工作区副本只记名字。
-- 全局库与工作区库各自一条，schema_version 同步前进到 17。
ALTER TABLE global_agents ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE global_graph_nodes ADD COLUMN owned_skills_json TEXT NOT NULL DEFAULT '[]';
