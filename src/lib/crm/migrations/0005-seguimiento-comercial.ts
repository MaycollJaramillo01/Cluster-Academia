export const statements = [
  `ALTER TABLE opportunities
    ADD COLUMN IF NOT EXISTS owner_email TEXT,
    ADD COLUMN IF NOT EXISTS follow_up DATE,
    ADD COLUMN IF NOT EXISTS next_step TEXT,
    ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0`,
  `CREATE INDEX IF NOT EXISTS opportunities_owner_follow_up ON opportunities(owner_email, follow_up)`,
];
