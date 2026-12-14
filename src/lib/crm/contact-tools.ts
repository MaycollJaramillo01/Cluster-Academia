'use server';

import { createHash } from 'node:crypto';
import { operationsEnabled } from './automations';
import { freshContacts, insertContacts, parseContacts } from './contact-csv';
import { contactFilters } from './segments';
import { requireDashboard } from './session';
import { crm } from './db';

export async function updateSegment(data: FormData) {
  await requireDashboard();
  const sql = await crm();
  const id = String(data.get('remove') || '');
  if (id) {
    await sql`DELETE FROM contact_segments WHERE id = ${id}`;
    return { path: '' };
  }
  const name = String(data.get('name') || '').trim();
  const filters = contactFilters(Object.fromEntries(new URLSearchParams(String(data.get('query') || ''))));
  if (!name || name.length > 80 || !Object.keys(filters).length) return { error: 'Aplica filtros y elige un nombre.' };
  const created = await sql`INSERT INTO contact_segments(id,name,filters)
    VALUES (${crypto.randomUUID()},${name},${JSON.stringify(filters)}::jsonb) ON CONFLICT DO NOTHING RETURNING id`;
  return created.length ? { path: '' } : { error: 'Ya hay un segmento con ese nombre.' };
}

export async function reviewCsv(data: FormData) {
  await requireDashboard();
  const file = data.get('file');
  if (!(file instanceof File) || !file.size || file.size > 2_000_000) return { error: 'Selecciona un CSV de hasta 2 MB.' };
  let parsed;
  try {
    parsed = parseContacts(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()));
  } catch {
    return { error: 'Revisa el formato UTF-8, los encabezados y las comillas. Se admiten entre 1 y 5000 contactos.' };
  }
  const fresh = await freshContacts(parsed.valid);
  const digest = createHash('sha256').update(JSON.stringify(fresh)).digest('hex');
  const token = data.get('confirm');
  if (!token) return { preview: {
    digest, total: parsed.total, ready: fresh.length, duplicates: parsed.total - fresh.length - parsed.invalid.length,
    invalid: parsed.invalid.length, lines: parsed.invalid.slice(0,10), sample: fresh.slice(0,3),
  } };
  if (digest !== token || !fresh.length) return { error: 'Cambió la lista de altas. Revisa el archivo otra vez.' };
  const enqueue = data.get('flows') === 'on';
  if (enqueue && !operationsEnabled()) return { error: 'Los flujos están deshabilitados.' };
  const imported = await insertContacts(fresh, enqueue);
  return { path: '/dashboard/contactos?importados=' + imported + '&omitidos=' + (parsed.total - imported) };
}
