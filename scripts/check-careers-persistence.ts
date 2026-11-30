import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const dir = await mkdtemp(path.join(tmpdir(), 'cluster-careers-store-'));
  await mkdir(path.join(dir, 'data', 'careers', 'applications'), { recursive: true });
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.chdir(dir);
  const { normalizeApplication } = await import('@/lib/careers/crm');
  const { saveApplicationJson, getApplication, listApplications, updateApplication, saveApplicationAsset } = await import('@/lib/careers/store');
  const make = (id: string) => normalizeApplication({ id, name: 'Prueba', email: `${id}@example.test` })!;
  await writeFile(path.join(dir, 'data', 'careers', 'applications', 'legacy.json'), JSON.stringify(make('legacy')));
  await saveApplicationJson(make('new'));
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const { processApplicationNotifications } = await import('@/lib/careers/notification-queue');
  const originalFetch = globalThis.fetch;
  const savedWebhook = process.env.CONTACT_WEBHOOK_URL;
  delete process.env.CONTACT_WEBHOOK_URL;
  process.env.RESEND_API_KEY = 'test';
  let deliveries = 0;
  globalThis.fetch = async (input, init) => {
    if (!String(input).includes('api.resend.com')) return originalFetch(input, init);
    deliveries += 1;
    return Response.json({ id: 'test' });
  };
  try {
    const outcomes = await Promise.all([processApplicationNotifications(), processApplicationNotifications()]);
    assert.equal(outcomes.reduce((sum, result) => sum + result.sent, 0), 1);
    assert.equal(deliveries, 1);
    await saveApplicationJson(make('uncertain'));
    globalThis.fetch = async (input, init) => {
      if (!String(input).includes('api.resend.com')) return originalFetch(input, init);
      deliveries += 1;
      throw new Error('Respuesta perdida');
    };
    assert.equal((await processApplicationNotifications()).review, 1);
    await processApplicationNotifications();
    assert.equal(deliveries, 2);
    const [uncertain] = await sql`SELECT status FROM careers_notification_jobs WHERE application_id = 'uncertain'`;
    assert.equal(uncertain.status, 'revision');
    await sql`UPDATE careers_notification_jobs SET status = 'enviando', locked_until = now() - interval '1 second' WHERE application_id = 'uncertain'`;
    await processApplicationNotifications();
    const [expired] = await sql`SELECT status FROM careers_notification_jobs WHERE application_id = 'uncertain'`;
    assert.equal(expired.status, 'revision');
    await saveApplicationJson(make('partial'));
    process.env.CONTACT_WEBHOOK_URL = 'https://hook.example.test/careers';
    let webhookCalls = 0;
    let emailCalls = 0;
    globalThis.fetch = async (input, init) => {
      if (String(input).includes('hook.example.test')) {
        assert.ok(init?.signal instanceof AbortSignal);
        webhookCalls += 1;
        return Response.json({ ok: true });
      }
      if (String(input).includes('api.resend.com')) {
        assert.ok(init?.signal instanceof AbortSignal);
        emailCalls += 1;
        if (emailCalls === 1) throw new Error('Respuesta perdida');
        return Response.json({ id: 'test' });
      }
      return originalFetch(input, init);
    };
    assert.equal((await processApplicationNotifications(1, 'partial')).review, 1);
    const [partial] = await sql`SELECT status, webhook_delivered_at, email_delivered_at FROM careers_notification_jobs WHERE application_id = 'partial'`;
    assert.equal(partial.status, 'revision');
    assert.ok(partial.webhook_delivered_at);
    assert.equal(partial.email_delivered_at, null);
    await sql`UPDATE careers_notification_jobs SET status = 'pendiente' WHERE application_id = 'partial'`;
    assert.equal((await processApplicationNotifications(1, 'partial')).sent, 1);
    assert.equal(webhookCalls, 1);
    assert.equal(emailCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    if (savedWebhook === undefined) delete process.env.CONTACT_WEBHOOK_URL;
    else process.env.CONTACT_WEBHOOK_URL = savedWebhook;
  }
  assert.deepEqual(new Set((await listApplications()).map((item) => item.id)), new Set(['new', 'legacy', 'uncertain', 'partial']));
  await Promise.all(Array.from({ length: 5 }, (_, index) => updateApplication('legacy', { note: { author: 'Prueba', text: `Nota ${index}` } })));
  const legacy = await getApplication('legacy');
  assert.equal(legacy?.notes.length, 5);
  assert.equal(new Set(legacy?.notes.map((note) => note.text)).size, 5);
  assert.equal((await getApplication('new'))?.name, 'Prueba');
  const { createJob, updateJob, getJob } = await import('@/lib/careers/jobs');
  const created = await Promise.all(Array.from({ length: 5 }, () => createJob({ title: 'Vacante de prueba', summary: 'Trabajo de prueba' })));
  assert.equal(created.filter((item) => item.ok).length, 5);
  assert.equal(new Set(created.map((item) => item.ok ? item.job.slug : '')).size, 5);
  const slug = created[0].ok ? created[0].job.slug : '';
  await Promise.all([updateJob(slug, { location: 'Managua' }), updateJob(slug, { employment: 'Medio tiempo' })]);
  const job = await getJob(slug);
  assert.equal(job?.location, 'Managua');
  assert.equal(job?.employment, 'Medio tiempo');
  process.env.VERCEL = '1';
  await assert.rejects(saveApplicationAsset({ applicationId: 'new', fileId: 'file', originalName: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('test') }));
  console.log('OK postulaciones históricas, ediciones concurrentes y archivos persistentes');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
