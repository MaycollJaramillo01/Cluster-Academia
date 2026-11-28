import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  process.env.STRIPE_SECRET_KEY = 'test';
  process.env.STRIPE_WEBHOOK_SECRET = 'stripe-sync-test';
  process.env.PAYPAL_CLIENT_ID = 'test';
  process.env.PAYPAL_CLIENT_SECRET = 'test';
  process.env.PAYPAL_WEBHOOK_ID = 'test';
  delete process.env.RESEND_API_KEY;
  let status = 'active';
  let cancel = false;
  let cancelAt: number | null = null;
  let fail = false;
  let paypalStatus = 'ACTIVE';
  let gate: Promise<void> | null = null;
  let notifyStarted: (() => void) | null = null;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/oauth2/token')) return Response.json({ access_token: 'test' });
    if (url.includes('/notifications/verify-webhook-signature')) return Response.json({ verification_status: 'SUCCESS' });
    if (url.endsWith('/v1/billing/subscriptions/I-SYNC')) return Response.json({ status: paypalStatus });
    if (!url.endsWith('/subscriptions/sub-sync')) return originalFetch(input, init);
    if (fail) return Response.json({ error: 'unavailable' }, { status: 503 });
    if (gate) { notifyStarted?.(); await gate; }
    return Response.json({ status, cancel_at_period_end: cancel, cancel_at: cancelAt, current_period_end: Math.floor(Date.now() / 1000) + 86400 });
  };
  try {
    await sql`INSERT INTO valux_people (id, name, email) VALUES ('sync-person', 'Prueba', 'sync@example.test')`;
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id) VALUES ('sync-sub', 'sync-person', 'no_renueva', now() + interval '1 day', 'sub-sync')`;
    const { POST } = await import('@/app/api/academia/stripe/route');
    const request = (id: string, type: string, item: object) => {
      const body = JSON.stringify({ id, type, data: { object: { id: 'sub-sync', ...item } } });
      const stamp = Math.floor(Date.now() / 1000);
      const sig = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!).update(`${stamp}.${body}`).digest('hex');
      return new Request('https://example.test/api/academia/stripe', { method: 'POST', body, headers: { 'stripe-signature': `t=${stamp},v1=${sig}` } });
    };
    let response = await POST(request('evt-stale', 'customer.subscription.updated', { cancel_at_period_end: true }));
    assert.equal(response.status, 200);
    let [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'activa');
    cancel = true;
    response = await POST(request('evt-cancel', 'customer.subscription.updated', { cancel_at_period_end: false }));
    assert.equal(response.status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    status = 'past_due';
    assert.equal((await POST(request('evt-past-due', 'customer.subscription.updated', {}))).status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    status = 'active';
    cancel = false;
    cancelAt = Math.floor(Date.now() / 1000) + 3600;
    assert.equal((await POST(request('evt-scheduled', 'customer.subscription.updated', {}))).status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    cancelAt = null;
    cancel = true;
    let release: () => void = () => {};
    gate = new Promise<void>((resolve) => { release = resolve; });
    const started = new Promise<void>((resolve) => { notifyStarted = resolve; });
    const running = POST(request('evt-lock-first', 'customer.subscription.updated', {}));
    await started;
    const concurrent = await POST(request('evt-lock-second', 'customer.subscription.updated', {}));
    assert.equal(concurrent.status, 500);
    gate = null;
    release();
    assert.equal((await running).status, 200);
    assert.equal((await POST(request('evt-lock-second', 'customer.subscription.updated', {}))).status, 200);
    fail = true;
    response = await POST(request('evt-error', 'customer.subscription.updated', {}));
    assert.equal(response.status, 500);
    [record] = await sql`SELECT status, sync_token FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    assert.equal(record.sync_token, null);
    fail = false;
    status = 'canceled';
    response = await POST(request('evt-error', 'customer.subscription.updated', {}));
    assert.equal(response.status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'vencida');
    await sql`UPDATE valux_subscriptions SET status = 'cancelada' WHERE id = 'sync-sub'`;
    status = 'active';
    response = await POST(request('evt-protected', 'customer.subscription.updated', {}));
    assert.equal(response.status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'cancelada');
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id)
      VALUES ('paypal-sync-sub', 'sync-person', 'no_renueva', now() + interval '1 day', 'I-SYNC')`;
    const paypal = await import('@/app/api/academia/paypal/route');
    const paypalRequest = (eventType: string) => new Request('https://example.test/api/academia/paypal', {
      method: 'POST', body: JSON.stringify({ event_type: eventType, resource: { id: 'I-SYNC' } }),
    });
    assert.equal((await paypal.POST(paypalRequest('BILLING.SUBSCRIPTION.SUSPENDED'))).status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'paypal-sync-sub'`;
    assert.equal(record.status, 'activa');
    paypalStatus = 'SUSPENDED';
    assert.equal((await paypal.POST(paypalRequest('BILLING.SUBSCRIPTION.UPDATED'))).status, 200);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'paypal-sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    console.log('OK estado actual de Stripe, fallo recuperable y cancelación protegida');
  } finally { globalThis.fetch = originalFetch; }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
