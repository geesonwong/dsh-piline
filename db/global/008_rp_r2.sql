-- PiLine global migration v7 -> v8 (RP R2 parity bump).
-- The global database has no agent_messages table; all R2 changes live in the
-- workspace database (008_rp_r2.sql there). This file exists only so the
-- global schema_version advances in lockstep with the workspace database.
SELECT 1;
