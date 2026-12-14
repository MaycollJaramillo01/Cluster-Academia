// Prueba opcional con ambos repositorios en directorios hermanos. Sin credenciales ni tráfico de proveedores.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { crm } from '@/lib/crm/db';
import { POST } from '@/app/api/crm/ingest/route';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Ejecutar con npm run test:lms -- check-crm-bridge.ts');
  const sql = await crm();
  const sender = path.resolve('../Cluster/src/lib/crm');
  const db = require.resolve(path.join(sender, 'db.ts'));
  require.cache[db] = require.cache[require.resolve('@/lib/crm/db')];
  const { relayLead, retryLeadRelay } = await import(pathToFileURL(path.join(sender, 'ingest-relay.ts')).href);
  await sql`CREATE TABLE crm_ingest_outbox (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_attempt_at TIMESTAMPTZ
  )`;
  const source = 'www.cluster.marketing';
  const token = crypto.randomUUID();
  process.env.CRM_INGEST_KEYS = JSON.stringify({ [source]: token });
  process.env.CRM_INGEST_URL = 'https://academia.example.test/api/crm/ingest';
  process.env.CRM_INGEST_TOKEN = token;
  process.env.CRM_OPERATIONS_ENABLED = 'crm-only';
  const original = globalThis.fetch;
  let lost = true;
  const statuses: number[] = [];
  globalThis.fetch = async (url, init) => {
    if (String(url) !== process.env.CRM_INGEST_URL) return original(url, init);
    const response = await POST(new Request(String(url), init));
    statuses.push(response.status);
    if (lost) throw new Error('Confirmación perdida después de guardar');
    return response;
  };
  try {
    const forms = ['contacto', 'podcast-editorial', 'ruta-local', 'acuerdo-proveedores', 'empleo-qa'];
    for (const form of forms) {
      const req = new Request('https://' + source, { headers: { referer: 'https://' + source + '/es/' + form + '?utm_campaign=qa' } });
      assert.equal(await relayLead(req, { name: 'Prueba', email: form === 'ruta-local' ? '' : 'bridge@example.test',
        phone: '00000000', form, details: { identidad: 'privado', archivos: 'privado' } }), true);
    }
    lost = false;
    assert.equal(await retryLeadRelay(), forms.length);
    assert.equal(await retryLeadRelay(), 0);
    assert.deepEqual(statuses, [...forms.map(() => 201), ...forms.map(() => 200)]);
    assert.equal((await sql`SELECT id FROM contacts`).length, 1);
    const rows = await sql`SELECT form_name, contact_id, details FROM form_submits`;
    assert.deepEqual(rows.map(row => row.form_name).sort(), forms.sort());
    assert.equal(rows.filter(row => !row.contact_id).length, 1);
    assert.ok(!JSON.stringify(rows).includes('privado'));
    assert.equal((await sql`SELECT event_id FROM crm_site_events WHERE source_site = ${source} AND campaign = 'qa'`).length, forms.length);
    console.log('OK Cinco formularios entre repositorios, sin duplicados tras perder las respuestas');
  } finally { globalThis.fetch = original; }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
