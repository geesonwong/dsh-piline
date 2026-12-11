-- PiLine global migration v10 -> v11: placeholder, no schema change.
-- tasks live in the workspace database only, so the module column added by
-- workspace migration 011 has no global counterpart. The file exists so both
-- migration chains reach the same SCHEMA_VERSION (the lifecycle runner updates
-- the meta row only for migrations that exist); it must stay side-effect free.
-- MUST run with PRAGMA foreign_keys=OFF, same rule as every migration.
SELECT 1;
