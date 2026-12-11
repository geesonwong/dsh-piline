-- PiLine global migration v4 -> v5: strip legacy L1/L2 prefixes from role labels.
UPDATE global_agents
SET role = substr(role, 6)
WHERE role LIKE 'L1 · %' OR role LIKE 'L2 · %';
