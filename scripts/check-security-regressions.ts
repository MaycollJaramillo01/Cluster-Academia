import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const headers = require('next/headers');
  const { academiaCookieValue, academiaPersonId } = await import('@/lib/valux/session');
  const { issueSession, PRIMARY_ADMIN } = await import('@/lib/crm/session');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  let cookie = academiaCookieValue('person.test');
  headers.cookies = async () => ({ get: () => ({ value: cookie }) });
  assert.equal(await academiaPersonId(), 'person.test');
  const originalNow = Date.now;
  try {
    Date.now = () => originalNow() + 91 * 24 * 60 * 60 * 1000;
    assert.equal(await academiaPersonId(), '');
  } finally { Date.now = originalNow; }
  cookie = `${cookie.slice(0, -1)}x`;
  assert.equal(await academiaPersonId(), '');

  await sql`INSERT INTO contacts (id, name, email) SELECT 'export-' || i, CASE WHEN i = 1 THEN '=1+1' ELSE 'Contacto' END, 'export-' || i || '@example.test' FROM generate_series(1, 201) AS i`;
  const { GET } = await import('@/app/dashboard/(panel)/contactos/exportar/route');
  const session = issueSession(PRIMARY_ADMIN, 'Admin', 'superadmin');
  headers.cookies = async () => ({ get: (name: string) => name === 'cluster_dashboard' ? { value: session } : undefined });
  let response = await GET(new Request('https://example.test/dashboard/contactos/exportar'));
  assert.equal(response.status, 200);
  const csv = await response.text();
  assert.match(csv, /"'=1\+1"/);
  assert.equal(csv.trim().split('\n').length, 202);
  await sql`INSERT INTO crm_staff (email, name, role) VALUES ('teacher@example.test', 'Docente', 'profesor')`;
  const teacher = issueSession('teacher@example.test', 'Docente', 'profesor');
  headers.cookies = async () => ({ get: (name: string) => name === 'cluster_dashboard' ? { value: teacher } : undefined });
  response = await GET(new Request('https://example.test/dashboard/contactos/exportar'));
  assert.equal(response.status, 403);
  const { captureLead } = await import('@/lib/crm/leads');
  await Promise.all(Array.from({ length: 10 }, () => captureLead({ name: 'Lead', email: 'race@example.test', automate: false })));
  const [leadCount] = await sql`SELECT count(*)::int AS count FROM contacts WHERE email = 'race@example.test'`;
  const [formCount] = await sql`SELECT count(*)::int AS count FROM form_submits WHERE email = 'race@example.test' AND contact_id IS NOT NULL`;
  assert.equal(leadCount.count, 1);
  assert.equal(formCount.count, 10);
  await sql`UPDATE contacts SET phone = '+50411111111' WHERE email = 'race@example.test'`;
  await captureLead({ name: 'Lead', email: 'race@example.test', phone: '+50422222222', automate: false });
  const [originalContact] = await sql`SELECT phone FROM contacts WHERE email = 'race@example.test'`;
  assert.equal(originalContact.phone, '+50411111111');
  const { saveInbound } = await import('@/lib/crm/inbound');
  await Promise.all(Array.from({ length: 5 }, () => saveInbound({ channel: 'email', from: 'inbound@example.test', body: 'Hola', providerId: 'message-test' })));
  const [messageCount] = await sql`SELECT count(*)::int AS count FROM messages WHERE channel = 'email' AND provider_id = 'message-test'`;
  assert.equal(messageCount.count, 1);
  await sql`INSERT INTO contacts (id, name, email, phone) VALUES ('phone-one', 'Uno', 'phone-one@example.test', '+50412345678')`;
  await saveInbound({ channel: 'sms', from: '+50512345678', body: 'Hola', providerId: 'sms-test' });
  const [phoneMessage] = await sql`SELECT contact_id FROM messages WHERE provider_id = 'sms-test'`;
  assert.notEqual(phoneMessage.contact_id, 'phone-one');
  await Promise.all([
    saveInbound({ channel: 'sms', from: '+50612345678', body: 'SMS', providerId: 'phone-race-sms' }),
    saveInbound({ channel: 'whatsapp', from: '+50612345678', body: 'WhatsApp', providerId: 'phone-race-wa' }),
  ]);
  const phoneContacts = await sql`SELECT DISTINCT contact_id FROM messages WHERE provider_id IN ('phone-race-sms', 'phone-race-wa')`;
  assert.equal(phoneContacts.length, 1);
  const { login } = await import('@/lib/crm/access');
  const loginForm = new FormData();
  loginForm.set('email', 'unknown@example.test');
  loginForm.set('password', 'incorrect-password');
  const attempts = await Promise.all(Array.from({ length: 11 }, () => login({ error: '', email: '', attempt: 0 }, loginForm)));
  assert.equal(attempts.filter((attempt) => attempt.error === 'limite').length, 1);
  const steps = JSON.stringify([{ kind: 'etiqueta', detail: 'prueba' }]);
  await sql`INSERT INTO automations (id, name, status, steps) VALUES ('race-flow', 'Prueba', 'activa', ${steps})`;
  const { queueAutomations } = await import('@/lib/crm/automations');
  await Promise.all(Array.from({ length: 5 }, () => queueAutomations('phone-one')));
  const [jobs] = await sql`SELECT count(*)::int AS count FROM automation_jobs WHERE automation_id = 'race-flow' AND contact_id = 'phone-one'`;
  assert.equal(jobs.count, 1);
  const originalFetch = globalThis.fetch;
  process.env.RESEND_INBOUND_WEBHOOK_SECRET = `whsec_${Buffer.from('webhook-secret').toString('base64')}`;
  process.env.RESEND_API_KEY = 'test';
  const raw = JSON.stringify({ type: 'email.received', data: { email_id: 'incoming-test', from: 'sender@example.test', subject: 'Asunto' } });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', 'webhook-secret').update(`event-test.${stamp}.${raw}`).digest('base64');
  const request = () => new Request('https://example.test/api/crm/correo', { method: 'POST', body: raw,
    headers: { 'svix-id': 'event-test', 'svix-timestamp': stamp, 'svix-signature': `v1,${signature}` } });
  try {
    const { POST } = await import('@/app/api/crm/correo/route');
    globalThis.fetch = async (input, init) => String(input).includes('api.resend.com/emails/receiving/')
      ? new Response('', { status: 503 }) : originalFetch(input, init);
    assert.equal((await POST(request())).status, 500);
    globalThis.fetch = async (input, init) => String(input).includes('api.resend.com/emails/receiving/')
      ? Response.json({ text: 'Cuerpo recuperado' }) : originalFetch(input, init);
    assert.equal((await POST(request())).status, 200);
    assert.equal((await POST(request())).status, 200);
    const received = await sql`SELECT body FROM messages WHERE provider_id = 'incoming-test'`;
    assert.equal(received.length, 1);
    assert.match(String(received[0].body), /Cuerpo recuperado/);
  } finally { globalThis.fetch = originalFetch; }
  console.log('OK caducidad, firma, permisos y exportación CSV completa');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
