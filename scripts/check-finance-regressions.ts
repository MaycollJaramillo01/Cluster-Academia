import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// Los módulos de Next se sustituyen para ejecutar las acciones sin una petición real.
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const headers = require('next/headers');
  const { issueSession, PRIMARY_ADMIN } = require('@/lib/crm/session') as typeof import('@/lib/crm/session');
  const token = issueSession(PRIMARY_ADMIN, 'Prueba', 'superadmin');
  headers.cookies = async () => ({ get: (name: string) => name === 'cluster_dashboard' ? { value: token } : undefined });
  require('next/cache').revalidatePath = () => {};

  process.env.PAYPAL_CLIENT_ID = 'test';
  process.env.PAYPAL_CLIENT_SECRET = 'test';
  process.env.PAYPAL_WEBHOOK_ID = 'test-webhook';
  process.env.STRIPE_SECRET_KEY = 'test';
  process.env.STRIPE_WEBHOOK_SECRET = 'finance-webhook-test';
  let createdAmount = '';
  let captured = false;
  let paypalAmount = '100.00';
  let paypalCurrency = 'USD';
  let payoutCalls = 0;
  let payoutStatus = 'PENDING';
  let payoutBehavior: 'normal' | 'lost' | 'duplicate' | 'hostile' = 'normal';
  const payoutRequests: { sender_batch_header: { sender_batch_id: string }; items: { receiver: string; amount: { value: string } }[] }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/oauth2/token')) return Response.json({ access_token: 'test' });
    if (url.includes('/notifications/verify-webhook-signature')) return Response.json({ verification_status: 'SUCCESS' });
    if (url.endsWith('/v1/payments/payouts')) {
      payoutCalls++;
      payoutRequests.push(JSON.parse(String(init?.body)));
      if (payoutBehavior === 'lost') throw new Error('Respuesta perdida');
      if (payoutBehavior === 'duplicate') return Response.json({ links: [{ href: 'https://api-m.sandbox.paypal.com/v1/payments/payouts/batch-uncertain' }] }, { status: 400 });
      if (payoutBehavior === 'hostile') return Response.json({ links: [{ href: 'https://untrusted.example/v1/payments/payouts/batch-uncertain' }] }, { status: 400 });
      return Response.json({ batch_header: { batch_status: 'PENDING', payout_batch_id: 'batch-test' } });
    }
    if (url.endsWith('/v1/payments/payouts/batch-test')) return Response.json({
      batch_header: { sender_batch_header: { sender_batch_id: 'finance-payout' } },
      items: [{ transaction_status: payoutStatus, payout_item: { sender_item_id: 'finance-payout' } }],
    });
    if (url.endsWith('/v1/payments/payouts/batch-uncertain')) return Response.json({
      batch_header: { sender_batch_header: { sender_batch_id: 'finance-uncertain' } },
      items: [{ transaction_status: 'SUCCESS', payout_item: { sender_item_id: 'finance-uncertain' } }],
    });
    if (url.endsWith('/v1/billing/subscriptions/I-FINANCE')) return Response.json({ status: 'CANCELLED' });
    if (url.endsWith('/v2/checkout/orders') && init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      createdAmount = body.purchase_units[0].amount.value;
      return Response.json({ id: 'test-order', links: [{ rel: 'approve', href: 'https://example.test' }] });
    }
    if (url.includes('/v2/checkout/orders/test-order') || url.includes('/v2/checkout/orders/webhook-order') || url.includes('/v2/checkout/orders/academy-order')) {
      if (url.endsWith('/capture')) {
        if (captured) return Response.json({ error: 'already_captured' }, { status: 422 });
        captured = true;
      }
      return Response.json({ status: captured ? 'COMPLETED' : 'APPROVED', purchase_units: [{ amount: { value: paypalAmount, currency_code: paypalCurrency } }] });
    }
    if (url.endsWith('/checkout/sessions/cs_finance') || url.endsWith('/checkout/sessions/cs_finance_early')) {
      return Response.json({ payment_status: 'paid', currency: 'usd', amount_total: 10000 });
    }
    if (url.endsWith('/checkout/sessions/cs_mismatch')) {
      return Response.json({ payment_status: 'paid', currency: 'usd', amount_total: 370 });
    }
    if (url.includes('api.stripe.com')) return Response.json({ error: 'unavailable' }, { status: 503 });
    if (url.includes('api.resend.com')) return Response.json({ id: 'test' });
    return originalFetch(input, init);
  };

  try {
    const { createPaypalOrder } = await import('@/lib/valux/paypal');
    const { GET } = await import('@/app/dashboard/(panel)/tienda/retorno/route');
    const { POST } = await import('@/app/api/academia/stripe/route');
    const paypalWebhook = await import('@/app/api/academia/paypal/route');
    const { grantAccess, fulfillPaypalOrder } = await import('@/lib/valux/fulfill');
    const { setSubscriptionStatus, markPayout, reconcilePayout, recoverPaypalPayout } = await import('@/lib/valux/actions');

    await createPaypalOrder({ amountCents: 10000, currency: 'USD', description: 'Prueba', returnUrl: 'https://example.test', cancelUrl: 'https://example.test' });
    assert.equal(createdAmount, '100.00');
    await createPaypalOrder({ amountCents: 27000, description: 'Prueba', returnUrl: 'https://example.test', cancelUrl: 'https://example.test' });
    assert.equal(createdAmount, '10.00');

    await sql`INSERT INTO products (id, name, price_cents) VALUES ('finance-product', 'Prueba', 10000)`;
    await sql`INSERT INTO orders (id, product_id, amount_cents, status, gateway_id) VALUES ('finance-order', 'finance-product', 10000, 'pendiente', 'test-order')`;
    paypalAmount = '3.70';
    let response = await GET(new Request('https://example.test/dashboard/tienda/retorno?token=test-order'));
    assert.match(response.headers.get('location') || '', /error=pago/);
    assert.equal(captured, false);
    paypalAmount = '100.00';
    response = await GET(new Request('https://example.test/dashboard/tienda/retorno?token=test-order'));
    assert.match(response.headers.get('location') || '', /ok=1/);
    assert.equal(captured, true);
    const [order] = await sql`SELECT status FROM orders WHERE id = 'finance-order'`;
    assert.equal(order.status, 'pagado');

    captured = false;
    await sql`INSERT INTO orders (id, product_id, amount_cents, status, gateway_id) VALUES ('finance-paypal-webhook', 'finance-product', 10000, 'pendiente', 'webhook-order')`;
    const paypalResponse = await paypalWebhook.POST(new Request('https://example.test/api/academia/paypal', {
      method: 'POST', body: JSON.stringify({ event_type: 'CHECKOUT.ORDER.APPROVED', resource: { id: 'webhook-order' } }),
    }));
    assert.equal(paypalResponse.status, 200);
    const [paypalOrder] = await sql`SELECT status FROM orders WHERE id = 'finance-paypal-webhook'`;
    assert.equal(paypalOrder.status, 'pagado');
    const paypalRetry = await paypalWebhook.POST(new Request('https://example.test/api/academia/paypal', {
      method: 'POST', body: JSON.stringify({ event_type: 'CHECKOUT.ORDER.APPROVED', resource: { id: 'webhook-order' } }),
    }));
    assert.equal(paypalRetry.status, 200);

    await sql`INSERT INTO orders (id, product_id, amount_cents, status, gateway_id) VALUES ('finance-stripe-order', 'finance-product', 10000, 'pendiente', 'cs_finance')`;
    const body = JSON.stringify({ id: 'evt_finance', type: 'checkout.session.completed', data: { object: { id: 'cs_finance' } } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest('hex');
    response = await POST(new Request('https://example.test/api/academia/stripe', {
      method: 'POST', body, headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` },
    }));
    assert.equal(response.status, 200);
    const [webhookOrder] = await sql`SELECT status FROM orders WHERE id = 'finance-stripe-order'`;
    assert.equal(webhookOrder.status, 'pagado');

    const earlyBody = JSON.stringify({ id: 'evt_store_early', type: 'checkout.session.completed', data: { object: { id: 'cs_finance_early', metadata: { order_id: 'finance-store-early' } } } });
    const earlySignature = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${earlyBody}`).digest('hex');
    const earlyRequest = () => new Request('https://example.test/api/academia/stripe', {
      method: 'POST', body: earlyBody, headers: { 'stripe-signature': `t=${timestamp},v1=${earlySignature}` },
    });
    assert.equal((await POST(earlyRequest())).status, 500);
    await sql`INSERT INTO orders (id, product_id, amount_cents, status, gateway_id) VALUES ('finance-store-early', 'finance-product', 10000, 'pendiente', 'cs_finance_early')`;
    assert.equal((await POST(earlyRequest())).status, 200);
    assert.equal((await sql`SELECT status FROM orders WHERE id = 'finance-store-early'`)[0].status, 'pagado');

    await sql`INSERT INTO orders (id, product_id, amount_cents, status, gateway_id) VALUES ('finance-mismatch', 'finance-product', 10000, 'pendiente', 'cs_mismatch')`;
    const mismatch = await GET(new Request('https://example.test/dashboard/tienda/retorno?session_id=cs_mismatch'));
    assert.match(mismatch.headers.get('location') || '', /error=pago/);
    const [mismatchOrder] = await sql`SELECT status FROM orders WHERE id = 'finance-mismatch'`;
    assert.equal(mismatchOrder.status, 'pendiente');
    const mismatchEvent = JSON.stringify({ id: 'evt_finance_mismatch', type: 'checkout.session.completed', data: { object: { id: 'cs_mismatch' } } });
    const mismatchSignature = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${mismatchEvent}`).digest('hex');
    const mismatchWebhook = await POST(new Request('https://example.test/api/academia/stripe', {
      method: 'POST', body: mismatchEvent, headers: { 'stripe-signature': `t=${timestamp},v1=${mismatchSignature}` },
    }));
    assert.equal(mismatchWebhook.status, 500);
    const [stillPending] = await sql`SELECT status FROM orders WHERE id = 'finance-mismatch'`;
    assert.equal(stillPending.status, 'pendiente');

    await sql`UPDATE valux_settings SET commission_percent = 0 WHERE id = 'valux'`;
    await sql`INSERT INTO valux_people (id, name, email, role) VALUES ('finance-teacher', 'Docente', 'finance-teacher@example.test', 'profesor')`;
    await sql`INSERT INTO lms_courses (id, slug, title, price_cents, teacher_id) VALUES ('finance-course', 'finance-course', 'Curso', 10000, 'finance-teacher')`;
    await sql`INSERT INTO valux_intents (id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months)
      VALUES ('academy-intent', 'academy-order', 'curso', 'finance-course', 'Alumno', 'paypal-student@example.test', 27000, 1)`;
    captured = false;
    paypalAmount = '10.00';
    paypalCurrency = 'JPY';
    assert.equal(await fulfillPaypalOrder('academy-order'), null);
    assert.equal(captured, false);
    paypalCurrency = 'USD';
    paypalAmount = '9.99';
    assert.equal(await fulfillPaypalOrder('academy-order'), null);
    assert.equal(captured, false);
    paypalAmount = '10.00';
    assert.ok(await fulfillPaypalOrder('academy-order'));
    assert.equal(captured, true);
    await grantAccess({ kind: 'curso', itemId: 'finance-course', name: 'Alumno', email: 'finance-student@example.test', paypalOrderId: 'finance-payment', amountCents: 10000 });
    const [sale] = await sql`SELECT fee_cents, seller_cents FROM valux_sales WHERE paypal_order_id = 'finance-payment'`;
    assert.equal(Number(sale.fee_cents), 0);
    assert.equal(Number(sale.seller_cents), 10000);

    await sql`UPDATE valux_people SET paypal_email = 'seller@example.test' WHERE id = 'finance-teacher'`;
    await sql`INSERT INTO valux_payouts (id, seller_id, period_ym, amount_cents, status, due_at) VALUES ('finance-payout', 'finance-teacher', '2026-01', 10000, 'pendiente', now())`;
    const payoutForm = new FormData();
    payoutForm.set('id', 'finance-payout');
    await Promise.all([markPayout(payoutForm), markPayout(payoutForm)]);
    assert.equal(payoutCalls, 1);
    const [payout] = await sql`SELECT status, amount_cents, transferred_at FROM valux_payouts WHERE id = 'finance-payout'`;
    assert.equal(payout.status, 'en revisión');
    assert.equal(Number(payout.amount_cents), 10000);
    assert.equal(payout.transferred_at, null);
    payoutForm.set('batch_id', 'batch-test');
    await reconcilePayout(payoutForm);
    const [pendingPayout] = await sql`SELECT status FROM valux_payouts WHERE id = 'finance-payout'`;
    assert.equal(pendingPayout.status, 'en revisión');
    payoutStatus = 'SUCCESS';
    await reconcilePayout(payoutForm);
    const [paidPayout] = await sql`SELECT status FROM valux_payouts WHERE id = 'finance-payout'`;
    assert.equal(paidPayout.status, 'transferida');
    await sql`INSERT INTO valux_payouts (id, seller_id, period_ym, amount_cents, status, due_at) VALUES ('finance-uncertain', 'finance-teacher', '2026-02', 27000, 'pendiente', now())`;
    payoutForm.set('id', 'finance-uncertain');
    payoutBehavior = 'lost';
    await markPayout(payoutForm);
    assert.equal(payoutCalls, 2);
    await sql`UPDATE valux_people SET paypal_email = 'changed@example.test' WHERE id = 'finance-teacher'`;
    const { listPayouts } = await import('@/lib/valux/data');
    const displayed = (await listPayouts()).find((item) => item.id === 'finance-uncertain');
    assert.equal(displayed?.paypal_email, 'seller@example.test');
    assert.equal(displayed?.paypal_recoverable, true);
    Object.assign(globalThis, { React: await import('react') });
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { default: LiquidacionesPage } = await import('@/app/dashboard/(panel)/cursos/liquidaciones/page');
    const payoutPage = renderToStaticMarkup(await LiquidacionesPage());
    assert.match(payoutPage, /Recuperar solicitud original/);
    payoutBehavior = 'duplicate';
    process.env.PAYPAL_MODE = 'live';
    await recoverPaypalPayout(payoutForm);
    assert.equal(payoutCalls, 2);
    process.env.PAYPAL_MODE = 'sandbox';
    process.env.PAYPAL_CLIENT_ID = 'different-account';
    await recoverPaypalPayout(payoutForm);
    assert.equal(payoutCalls, 2);
    process.env.PAYPAL_CLIENT_ID = 'test';
    await Promise.all([recoverPaypalPayout(payoutForm), recoverPaypalPayout(payoutForm)]);
    assert.equal(payoutCalls, 3);
    assert.deepEqual(payoutRequests[1], payoutRequests[2]);
    assert.equal(payoutRequests[2].items[0].receiver, 'seller@example.test');
    assert.equal(payoutRequests[2].items[0].amount.value, '10.00');
    const [recovered] = await sql`SELECT status, paypal_batch_id FROM valux_payouts WHERE id = 'finance-uncertain'`;
    assert.equal(recovered.status, 'transferida');
    assert.equal(recovered.paypal_batch_id, 'batch-uncertain');
    await sql`INSERT INTO valux_payouts (id, seller_id, period_ym, amount_cents, status, due_at) VALUES ('finance-expired', 'finance-teacher', '2026-03', 27000, 'pendiente', now())`;
    payoutForm.set('id', 'finance-expired');
    payoutBehavior = 'lost';
    await markPayout(payoutForm);
    await sql`UPDATE valux_payouts SET paypal_started_at = now() - interval '30 days' WHERE id = 'finance-expired'`;
    await recoverPaypalPayout(payoutForm);
    assert.equal(payoutCalls, 4);
    await sql`UPDATE valux_payouts SET paypal_started_at = now() WHERE id = 'finance-expired'`;
    payoutBehavior = 'hostile';
    await recoverPaypalPayout(payoutForm);
    const [unverified] = await sql`SELECT status, paypal_batch_id FROM valux_payouts WHERE id = 'finance-expired'`;
    assert.equal(unverified.status, 'en revisión');
    assert.equal(unverified.paypal_batch_id, null);

    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id) VALUES ('finance-sub', 'finance-teacher', 'activa', now() + interval '1 month', 'sub_finance')`;
    const form = new FormData();
    form.set('id', 'finance-sub');
    form.set('status', 'cancelada');
    await assert.rejects(setSubscriptionStatus(form), (error: unknown) => Boolean(error && typeof error === 'object' && 'digest' in error));
    const [subscription] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'finance-sub'`;
    assert.equal(subscription.status, 'activa');
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id) VALUES ('finance-paypal-sub', 'finance-teacher', 'activa', now() + interval '1 month', 'I-FINANCE')`;
    form.set('id', 'finance-paypal-sub');
    await setSubscriptionStatus(form);
    const [paypalSubscription] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'finance-paypal-sub'`;
    assert.equal(paypalSubscription.status, 'cancelada');
    console.log('OK moneda, validación del pago, comisión cero y cancelación fallida');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
