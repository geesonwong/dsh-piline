-- PiLine workspace migration v7 -> v8 (RP R2: ask_user / notify_user /
-- decision inbox). agent_messages gains nullable columns for questions to the
-- human: options, multi-select flag, the answer and who answered, the 24h
-- timeout deadline and the ask lifecycle status (pending / answered /
-- expired; NULL = not applicable, e.g. notify rows and all pre-R2 rows).
-- SQLite cannot add CHECKs via ALTER TABLE: value domains are enforced
-- app-side in PilineService (createAsk / answerAsk / expireAsk).
ALTER TABLE agent_messages ADD COLUMN options_json TEXT;
ALTER TABLE agent_messages ADD COLUMN multi INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agent_messages ADD COLUMN answer TEXT;
ALTER TABLE agent_messages ADD COLUMN answered_at INTEGER;
ALTER TABLE agent_messages ADD COLUMN answered_by_session TEXT;
ALTER TABLE agent_messages ADD COLUMN timeout_at INTEGER;
ALTER TABLE agent_messages ADD COLUMN status TEXT;
