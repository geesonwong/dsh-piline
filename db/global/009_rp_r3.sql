-- PiLine global migration v8 -> v9 (RP R3 parity bump).
-- The global database has no agent_messages table; all R3 changes live in the
-- workspace database (009_rp_r3.sql there). This file exists only so the
-- global schema_version advances in lockstep with the workspace database.
SELECT 1;
