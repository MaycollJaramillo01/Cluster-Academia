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
    if (url.endsWith('/v1/billing/subscriptions/I-SYNC') || url.endsWith('/v1/billing/subscriptions/I-EARLY')) return Response.json({ status: paypalStatus });
    if (!url.endsWith('/subscriptions/sub-sync') && !url.endsWith('/subscriptions/sub-early') && !url.endsWith('/subscriptions/sub-create')) return originalFetch(input, init);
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
    const early = JSON.stringify({ id: 'evt-early', type: 'customer.subscription.updated', data: { object: {
      id: 'sub-early', metadata: { kind: 'suscripcion', buyer_email: 'sync@example.test' },
    } } });
    const earlyStamp = Math.floor(Date.now() / 1000);
    const earlySig = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!).update(`${earlyStamp}.${early}`).digest('hex');
    assert.equal((await POST(new Request('https://example.test/api/academia/stripe', { method: 'POST', body: early,
      headers: { 'stripe-signature': `t=${earlyStamp},v1=${earlySig}` } }))).status, 200);
    const foreign = JSON.stringify({ id: 'evt-foreign', type: 'customer.subscription.updated', data: { object: { id: 'sub-foreign', metadata: { kind: 'otro' } } } });
    const foreignSig = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!).update(`${earlyStamp}.${foreign}`).digest('hex');
    assert.equal((await POST(new Request('https://example.test/api/academia/stripe', { method: 'POST', body: foreign,
      headers: { 'stripe-signature': `t=${earlyStamp},v1=${foreignSig}` } }))).status, 200);
    const [foreignPending] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'sub-foreign'`;
    assert.equal(foreignPending.count, 0);
    let [pending] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'sub-early'`;
    assert.equal(pending.count, 1);
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id)
      VALUES ('early-sub', 'sync-person', 'no_renueva', now() + interval '1 day', 'sub-early')`;
    const { retryPendingSubscriptionSync, queueMissingSubscription } = await import('@/lib/valux/subscription-sync');
    await queueMissingSubscription('stripe', 'sub-create');
    const { activateSubscription } = await import('@/lib/valux/fulfill');
    await activateSubscription({ gatewayId: 'sub-create', email: 'sync@example.test', name: 'Prueba', periodEnd: new Date(Date.now() + 86400000) });
    const [afterCreate] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'sub-create'`;
    assert.equal(afterCreate.count, 0);
    const processed = await Promise.all([retryPendingSubscriptionSync(), retryPendingSubscriptionSync()]);
    assert.equal(processed.reduce((sum, item) => sum + item.processed, 0), 1);
    [pending] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'sub-early'`;
    assert.equal(pending.count, 0);
    const [earlySub] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'early-sub'`;
    assert.equal(earlySub.status, 'activa');
    await queueMissingSubscription('stripe', 'sub-early');
    let releasePending: () => void = () => {};
    gate = new Promise<void>((resolve) => { releasePending = resolve; });
    const pendingStarted = new Promise<void>((resolve) => { notifyStarted = resolve; });
    const processingPending = retryPendingSubscriptionSync();
    await pendingStarted;
    await queueMissingSubscription('stripe', 'sub-early');
    gate = null;
    releasePending();
    assert.equal((await processingPending).processed, 2);
    [pending] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'sub-early'`;
    assert.equal(pending.count, 0);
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
    const [beforePastDue] = await sql`SELECT current_period_end FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal((await POST(request('evt-past-due', 'customer.subscription.updated', {}))).status, 200);
    [record] = await sql`SELECT status, current_period_end FROM valux_subscriptions WHERE id = 'sync-sub'`;
    assert.equal(record.status, 'no_renueva');
    assert.equal(String(record.current_period_end), String(beforePastDue.current_period_end));
    const { canReadCourse } = await import('@/lib/valux/data');
    const course = { id: 'past-due-course', price_cents: 100, teacher_id: '', plan_level: 1 };
    await sql`INSERT INTO valux_people (id, name, email) VALUES ('past-due-person', 'Prueba', 'past-due@example.test')`;
    await sql`UPDATE valux_subscriptions SET person_id = 'past-due-person' WHERE id = 'sync-sub'`;
    assert.equal(await canReadCourse('past-due-person', course), true);
    await sql`UPDATE valux_subscriptions SET current_period_end = now() - interval '1 minute' WHERE id = 'sync-sub'`;
    assert.equal(await canReadCourse('past-due-person', course), false);
    await sql`UPDATE valux_subscriptions SET person_id = 'sync-person', current_period_end = now() + interval '1 day' WHERE id = 'sync-sub'`;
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
    await sql`INSERT INTO valux_intents (id, paypal_order_id, kind, buyer_name, buyer_email, amount_cents)
      VALUES ('early-paypal-intent', 'I-EARLY', 'suscripcion', 'Prueba', 'sync@example.test', 100)`;
    assert.equal((await paypal.POST(new Request('https://example.test/api/academia/paypal', { method: 'POST',
      body: JSON.stringify({ event_type: 'BILLING.SUBSCRIPTION.SUSPENDED', resource: { id: 'I-EARLY' } }) }))).status, 200);
    [pending] = await sql`SELECT count(*)::int AS count FROM subscription_sync_pending WHERE gateway_id = 'I-EARLY'`;
    assert.equal(pending.count, 1);
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id)
      VALUES ('early-paypal-sub', 'sync-person', 'activa', now() + interval '1 day', 'I-EARLY')`;
    assert.equal((await retryPendingSubscriptionSync()).processed, 1);
    [record] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'early-paypal-sub'`;
    assert.equal(record.status, 'no_renueva');
    await queueMissingSubscription('stripe', 'sub-early');
    fail = true;
    assert.equal((await retryPendingSubscriptionSync()).failed, 1);
    fail = false;
    await sql`UPDATE subscription_sync_pending SET next_attempt = now() WHERE gateway_id = 'sub-early'`;
    assert.equal((await retryPendingSubscriptionSync()).processed, 1);
    console.log('OK estado actual de Stripe, fallo recuperable y cancelación protegida');
  } finally { globalThis.fetch = originalFetch; }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
