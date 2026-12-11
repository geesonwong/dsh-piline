-- PiLine workspace migration v6 -> v7 (RP R1: 人工动作留痕 + 终止通知归属).
-- events: who performed the action (UI chat session) and what kind of actor
-- it was (engine / agent / human / ui). Both nullable: engine-written rows
-- keep NULL and old rows stay untouched. Value domain is enforced app-side,
-- because SQLite cannot add a CHECK via ALTER TABLE.
ALTER TABLE events ADD COLUMN actor_session TEXT;
ALTER TABLE events ADD COLUMN actor_kind TEXT;
-- dispatches: the session that initiated the dispatch (termination notices
-- record the terminating session; delivery rows stay NULL).
ALTER TABLE dispatches ADD COLUMN actor_session TEXT;
