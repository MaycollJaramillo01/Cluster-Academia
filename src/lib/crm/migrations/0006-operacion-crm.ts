export const statements = [
  `CREATE TABLE IF NOT EXISTS contact_segments (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, filters JSONB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sales_tasks (
    id TEXT PRIMARY KEY,
    opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    due_date DATE NOT NULL,
    completed_at TIMESTAMPTZ,
    revision INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS sales_tasks_by_opportunity ON sales_tasks(opportunity_id, due_date)`,
  `ALTER TABLE email_templates ADD COLUMN IF NOT EXISTS body TEXT NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE automations ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0`,
];
