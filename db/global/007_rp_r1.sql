-- PiLine global migration v6 -> v7 (RP R1 parity bump).
-- The global database has no events/dispatches tables; all R1 changes live in
-- the workspace database (007_rp_r1.sql there). This file exists only so the
-- global schema_version advances in lockstep with the workspace database.
SELECT 1;
