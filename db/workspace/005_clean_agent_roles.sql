-- PiLine workspace migration v4 -> v5: strip legacy L1/L2 prefixes from role labels.
-- Any agent can own L1 or L2 duties; the role text is a free-form label, not a tier.
UPDATE agents
SET role = substr(role, 6)
WHERE role LIKE 'L1 · %' OR role LIKE 'L2 · %';
