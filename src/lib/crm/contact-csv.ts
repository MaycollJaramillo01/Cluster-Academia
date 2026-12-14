import { parse } from 'csv-parse/sync';
import { crm } from './db';

export function csvCell(value: string) {
  const safe = /^[\t\r\n]|^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function columns(header: string[]) {
  const labels = header.map(v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim());
  const index = (...names: string[]) => labels.findIndex(label => names.includes(label));
  return {
    name: index('name','nombre'), email: index('email','correo','e-mail'),
    phone: index('telefono','phone'), country: index('pais','country'),
    membership: index('membresia','membership'), tags: index('tag','tags','etiqueta','etiquetas'),
  };
}

export function parseContacts(text: string) {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
  const lines: string[][] = parse(text, { bom: true, delimiter, trim: true, skip_empty_lines: true, relax_column_count: true, max_record_size: 12000 });
  if (!lines.length || text.includes('\0') || lines[0].length > 100) throw Error('Archivo vacío o inválido');
  let map = columns(lines[0]);
  const named = map.email >= 0 && map.name >= 0;
  if (!named) {
    if (map.email >= 0 || !lines[0][1]?.includes('@')) throw Error('Faltan columnas');
    map = { name: 0, email: 1, phone: 2, country: 3, membership: -1, tags: 4 };
  }
  const width = lines[0].length;
  const rows = lines.slice(named ? 1 : 0);
  if (rows.length > 5000 || !rows.length) throw Error('Cantidad inválida');
  const valid = [];
  const invalid: number[] = [];
  const seen = new Set<string>();
  let repeated = 0;
  for (const [i, row] of rows.entries()) {
    const get = (key: keyof typeof map) => (row[map[key]] || '').trim().replace(/^'(?=[=+@-])/, '');
    const name = get('name');
    const email = get('email').toLowerCase();
    const tags = [...new Set(get('tags').split('|').map(t => t.trim()).filter(Boolean))];
    if ((named && width !== row.length) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || row.some(v => v.length > 500) || tags.length > 30) {
      invalid.push(i + (named ? 2 : 1));
      continue;
    }
    if (seen.has(email)) { repeated++; continue; }
    seen.add(email);
    valid.push({ name, email, phone: get('phone'), country: get('country'), membership: get('membership'), tags });
  }
  return { valid, repeated, invalid, total: rows.length };
}

type Entries = ReturnType<typeof parseContacts>['valid'];

export async function freshContacts(entries: Entries) {
  if (!entries.length) return [];
  const sql = await crm();
  const found = await sql`SELECT lower(trim(email)) AS email FROM contacts WHERE lower(trim(email)) = ANY(${entries.map(c => c.email)}::text[])`;
  const known = new Set(found.map(row => row.email));
  return entries.filter(row => !known.has(row.email));
}

// Las etiquetas y las reservas se insertan solo para altas efectivas, en la misma sentencia.
export async function insertContacts(entries: Entries, enqueue: boolean) {
  const sql = await crm();
  const [result] = await sql`
    WITH data AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(entries)}::jsonb)
        AS v(name text, email text, phone text, country text, membership text, tags text[])
    ), added AS (
      INSERT INTO contacts(id, name, email, phone, country, membership, source)
      SELECT gen_random_uuid()::text, name, email, NULLIF(phone,''), NULLIF(country,''), NULLIF(membership,''), 'importacion'
      FROM data WHERE NOT EXISTS (SELECT 1 FROM contacts c WHERE lower(trim(c.email)) = data.email)
      ON CONFLICT (email) DO NOTHING RETURNING id, email
    ), labels AS (
      SELECT added.id, unnest(data.tags) AS tag FROM added JOIN data USING(email)
    ), unique_tags AS (
      INSERT INTO tags(id,name)
      SELECT gen_random_uuid()::text, tag FROM (SELECT DISTINCT tag FROM labels ORDER BY tag) names
      ON CONFLICT(name) DO UPDATE SET name = excluded.name RETURNING id, name
    ), tagged AS (
      INSERT INTO contact_tags(contact_id, tag_id)
      SELECT labels.id, unique_tags.id FROM labels JOIN unique_tags ON unique_tags.name = labels.tag
    ), runs AS (
      INSERT INTO automation_runs(automation_id,contact_id)
      SELECT a.id, added.id FROM automations a CROSS JOIN added
      WHERE ${enqueue} AND a.status='activa' AND jsonb_array_length(a.steps::jsonb) > 0
      ON CONFLICT DO NOTHING RETURNING automation_id, contact_id
    ), jobs AS (
      INSERT INTO automation_jobs(id,automation_id,contact_id,step_index,run_at,steps_snapshot,name_snapshot)
      SELECT gen_random_uuid()::text, a.id, r.contact_id, 0, now(), a.steps, a.name
      FROM runs r JOIN automations a ON a.id = r.automation_id
    ) SELECT count(*)::int AS imported FROM added
  `;
  return Number(result.imported);
}
