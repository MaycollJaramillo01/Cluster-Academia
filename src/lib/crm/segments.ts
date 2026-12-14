import { crm } from './db';

const keys = ['q','segment','membership','tag','exclude','country','source','opportunity'] as const;
export type ContactFilters = Partial<Record<typeof keys[number],string>>;

export function contactFilters(params: ContactFilters) {
  const result: ContactFilters = {};
  for (const key of keys) {
    const value = params[key];
    if (typeof value === 'string' && value.trim()) result[key] = value.trim();
  }
  return result;
}

export async function contactOptions() {
  const sql = await crm();
  const rows = await sql`
    SELECT 'country' AS kind, country AS value FROM contacts WHERE country IS NOT NULL
    UNION SELECT 'source', source FROM contacts WHERE source IS NOT NULL
    UNION SELECT 'membership', membership FROM contacts WHERE membership IS NOT NULL
    UNION SELECT 'membership', name FROM memberships
    UNION SELECT 'tag', name FROM tags ORDER BY value
  `;
  const values = (key: string) => rows.filter(row => row.kind === key && row.value).map(row => String(row.value));
  const segments = await sql`SELECT id, name, filters FROM contact_segments ORDER BY name`;
  return {
    country: values('country'), source: values('source'), membership: values('membership'), tag: values('tag'),
    segments: segments.map(row => ({ id: String(row.id), name: String(row.name), query: new URLSearchParams(contactFilters(row.filters)).toString() })),
  };
}
