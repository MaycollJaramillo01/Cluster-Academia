export const statements = [
  `CREATE TABLE IF NOT EXISTS sales_events (
    id BIGSERIAL PRIMARY KEY, actor TEXT NOT NULL, kind TEXT NOT NULL,
    label TEXT NOT NULL, opportunity_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sales_events_actor_idx ON sales_events(actor,id DESC)`,
  `CREATE TABLE IF NOT EXISTS sales_marks (
    actor TEXT NOT NULL, marker TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (actor,marker)
  )`,
  `CREATE TABLE IF NOT EXISTS sales_settings (
    id INTEGER PRIMARY KEY CHECK (id=1), config TEXT NOT NULL, revision INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sales_quotes (
    id TEXT PRIMARY KEY, number BIGSERIAL UNIQUE, opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    document TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'borrador', revision INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sales_quotes_opportunity ON sales_quotes(opportunity_id)`,
  `ALTER TABLE messages ADD COLUMN IF NOT EXISTS resolved BOOLEAN NOT NULL DEFAULT FALSE, ADD COLUMN IF NOT EXISTS subject TEXT`,
  `CREATE TABLE IF NOT EXISTS sales_replies (
    actor TEXT NOT NULL, contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    body TEXT NOT NULL, subject TEXT NOT NULL, PRIMARY KEY(actor,contact_id)
  )`,
];
