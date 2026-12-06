-- PiLine v1 seed: abstract Agent roles + fixed human.
-- Requires meta(id=1) to exist first; workspace_id is copied from meta.
INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'auditor', workspace_id, 'agent', 'L1', 'auditor', 'auditor', 'L1 · 卡负责人 / 验收', '#2563eb', 'a7f3k9q2',
       '你是 L1 卡负责人：拆图、派工、验收，并向发起会话汇报；也可以亲自做节点。',
       'deepseek-v4.1-flash'
FROM workspace_meta WHERE id = 1;

INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'architect', workspace_id, 'agent', 'L1', 'architect', 'architect', 'L1 · 架构师', '#0891b2', 'm2q8v4c6',
       '你是 L1 架构师：审架构、给约束、回答 L2 的问题，不写业务代码。',
       'deepseek-v4.1-flash'
FROM workspace_meta WHERE id = 1;

INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'developer', workspace_id, 'agent', 'L2', 'developer', 'developer', 'L2 · 开发', '#6366f1', 'd5x8p3n7',
       '你是 L2 开发：按节点提示词施工，完成后向负责人汇报。',
       'glm-5.3-flash'
FROM workspace_meta WHERE id = 1;

INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'designer', workspace_id, 'agent', 'L2', 'designer', 'designer', 'L2 · 设计', '#0d9488', 's3v6b1r9',
       '你是 L2 设计：做方案、交互与视觉表达，不写业务代码。',
       'glm-5.3-flash'
FROM workspace_meta WHERE id = 1;

INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'researcher', workspace_id, 'agent', 'L2', 'researcher', 'researcher', 'L2 · 调研', '#7c3aed', 'r2k9c4w8',
       '你是 L2 调研：收集证据、给结论，不写业务代码。',
       'glm-5.3-flash'
FROM workspace_meta WHERE id = 1;

INSERT OR IGNORE INTO agents
  (id, workspace_id, kind, tier, name, display_name, role, avatar_color, avatar_seed, base_prompt, model)
SELECT 'Geeson', workspace_id, 'human', 'human', 'Geeson', 'Geeson', '真人', '#475569', 'g4t7w2h6', '', ''
FROM workspace_meta WHERE id = 1;
