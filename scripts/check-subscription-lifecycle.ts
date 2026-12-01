import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// AC-206: ciclo de la membresía con Stripe y con PayPal anterior, con proveedores simulados.
// Completa check-subscription-sync (past_due, avisos tempranos) y check-lms-access-delivery (factura antes del alta).
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const cookies = new Map<string, string>();
  const headers = require('next/headers');
  headers.cookies = async () => ({ get: (key: string) => cookies.has(key) ? { value: cookies.get(key) } : undefined });
  headers.headers = async () => new Headers({ host: 'localhost:3000' });
  require('next/cache').revalidatePath = () => {};
  process.env.STRIPE_SECRET_KEY = 'sk_test_local_simulado';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_lifecycle_simulado';
  process.env.PAYPAL_CLIENT_ID = 'test';
  process.env.PAYPAL_CLIENT_SECRET = 'test';
  process.env.PAYPAL_WEBHOOK_ID = 'test';
  delete process.env.PAYPAL_MODE;

  const day = 86400;
  const now = () => Math.floor(Date.now() / 1000);
  // Estado remoto de cada suscripción, como lo devolvería el proveedor.
  const stripe = new Map<string, { status: string; cancel_at_period_end: boolean; current_period_end: number }>();
  const paypal = new Map<string, { status: string; next: string; payments: { id: string; usd: string }[] }>();
  const stripeWrites: string[] = [];
  let stripeDown = false;
  const network = globalThis.fetch;
  globalThis.fetch = (async (url, init) => {
    const target = String(url);
    if (target.includes('api.resend.com')) return new Response('{}');
    if (target === 'https://api.stripe.com/v1/checkout/sessions/cs_life') {
      return Response.json({ payment_status: 'paid', currency: 'hnl', amount_total: 20000, subscription: 'sub_life', invoice: 'in_life_1' });
    }
    const stripeId = target.match(/^https:\/\/api\.stripe\.com\/v1\/subscriptions\/(sub_\w+)$/)?.[1] || '';
    const remote = stripe.get(stripeId);
    if (remote) {
      const method = init?.method || 'GET';
      if (method !== 'GET') {
        stripeWrites.push(`${method} ${stripeId} ${String(init?.body ?? '')}`.trim());
        if (stripeDown) return Response.json({ error: 'unavailable' }, { status: 503 });
        if (method === 'DELETE') remote.status = 'canceled';
        else remote.cancel_at_period_end = true;
      }
      return Response.json(remote);
    }
    if (target.startsWith('https://api-m.sandbox.paypal.com/')) {
      if (target.endsWith('/v1/oauth2/token')) return Response.json({ access_token: 'test' });
      if (target.endsWith('/v1/notifications/verify-webhook-signature')) return Response.json({ verification_status: 'SUCCESS' });
      const [, paypalId = '', transactions] = target.match(/\/v1\/billing\/subscriptions\/(I-[\w-]+)(\/transactions)?/) || [];
      const account = paypal.get(paypalId);
      if (account && transactions) {
        return Response.json({ transactions: account.payments.map((payment) => ({
          id: payment.id, status: 'COMPLETED', amount_with_breakdown: { gross_amount: { value: payment.usd } },
        })) });
      }
      if (account) return Response.json({ status: account.status, billing_info: { next_billing_time: account.next } });
      return Response.json({ error: 'not_found' }, { status: 404 });
    }
    return network(url, init);
  }) as typeof fetch;

  const { POST: stripeWebhook } = await import('@/app/api/academia/stripe/route');
  const { POST: paypalWebhook } = await import('@/app/api/academia/paypal/route');
  const { activateSubscription } = await import('@/lib/valux/fulfill');
  const { cancelMySubscription, setSubscriptionStatus } = await import('@/lib/valux/actions');
  const { canReadCourse } = await import('@/lib/valux/data');
  const { ACADEMIA_COOKIE, academiaCookieValue } = await import('@/lib/valux/session');
  const { SESSION_COOKIE, issueSession } = await import('@/lib/crm/session');

  const sendStripe = (id: string, type: string, object: Record<string, unknown>) => {
    const payload = JSON.stringify({ id, type, data: { object } });
    const timestamp = now();
    const signature = createHmac('sha256', 'whsec_lifecycle_simulado').update(`${timestamp}.${payload}`).digest('hex');
    return stripeWebhook(new Request('http://localhost/api/academia/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` } }));
  };
  const invoicePaid = (invoice: string, subscription: string, periodEnd: number, event = `evt_${invoice}`) => sendStripe(event, 'invoice.paid', {
    id: invoice, subscription, currency: 'hnl', amount_paid: 20000, lines: { data: [{ period: { end: periodEnd } }] },
  });
  const subscriptionEvent = (event: string, type: string, id: string) => sendStripe(event, type, { id });
  const sendPaypal = (eventType: string, resource: Record<string, unknown>) => paypalWebhook(new Request('http://localhost/api/academia/paypal', {
    method: 'POST', body: JSON.stringify({ event_type: eventType, resource }),
  }));
  const membership = async (gateway: string) => (await sql`
    SELECT id, person_id, status, extract(epoch FROM current_period_end)::integer AS ends FROM valux_subscriptions WHERE gateway_id = ${gateway}`)[0];
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  const redirectedTo = (target: string) => (error: unknown) => (error as { digest?: string } | null)?.digest?.split(';')[2] === target;
  const intent = (order: string, email: string) => sql`
    INSERT INTO valux_intents (id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months)
    VALUES (${`intent-${order}`}, ${order}, 'suscripcion', 'pro', 'Miembro', ${email}, 20000, 1)`;
  const planCourse = { id: 'life-course', price_cents: 5000, teacher_id: '', plan_level: 2 };

  // 1. Alta con tarjeta: el retorno de Checkout y la primera factura dejan una membresía, una venta y un aviso.
  const periodOne = now() + 30 * day;
  stripe.set('sub_life', { status: 'active', cancel_at_period_end: false, current_period_end: periodOne });
  await intent('cs_life', 'life@example.test');
  assert.equal((await sendStripe('evt_cs_life', 'checkout.session.completed', { id: 'cs_life' })).status, 200);
  assert.equal((await invoicePaid('in_life_1', 'sub_life', periodOne)).status, 200);
  let life = await membership('sub_life');
  assert.equal(life.status, 'activa');
  assert.equal(life.ends, periodOne);
  assert.equal((await sql`SELECT 1 FROM valux_sales WHERE paypal_order_id = 'in_life_1'`).length, 1);
  assert.equal((await sql`SELECT 1 FROM academia_mail_queue WHERE email = 'life@example.test'`).length, 1);

  // 2. Renovación: suma una venta y extiende el periodo; la factura anterior reenviada no lo mueve.
  const periodTwo = periodOne + 30 * day;
  assert.equal((await invoicePaid('in_life_2', 'sub_life', periodTwo)).status, 200);
  assert.equal((await invoicePaid('in_life_1', 'sub_life', periodOne, 'evt_in_life_1_again')).status, 200);
  life = await membership('sub_life');
  assert.equal(life.ends, periodTwo);
  assert.equal((await sql`SELECT 1 FROM valux_sales WHERE buyer_id = ${life.person_id} AND kind = 'suscripcion'`).length, 2);

  // 3. Periodo vencido sin factura: la sincronización la deja vencida y la renovación tardía la reactiva.
  await sql`UPDATE valux_subscriptions SET current_period_end = now() - interval '1 hour' WHERE gateway_id = 'sub_life'`;
  assert.equal((await subscriptionEvent('evt_life_lapsed', 'customer.subscription.updated', 'sub_life')).status, 200);
  assert.equal((await membership('sub_life')).status, 'vencida');
  const periodThree = now() + 30 * day;
  assert.equal((await invoicePaid('in_life_3', 'sub_life', periodThree)).status, 200);
  life = await membership('sub_life');
  assert.equal(life.status, 'activa');
  assert.equal(life.ends, periodThree);
  console.log('OK alta, renovación, factura repetida y renovación tardía con Stripe');

  // 4. Eventos inversos. Factura y después baja en Stripe: queda vencida.
  stripe.get('sub_life')!.status = 'canceled';
  assert.equal((await subscriptionEvent('evt_life_deleted', 'customer.subscription.deleted', 'sub_life')).status, 200);
  assert.equal((await membership('sub_life')).status, 'vencida');
  // Comportamiento vigente (N03): una factura procesada después de la baja reactiva la membresía que
  // Stripe ya canceló, hasta el fin del periodo cobrado. El resultado depende del orden de llegada.
  const lateEnd = periodThree + 30 * day;
  assert.equal((await invoicePaid('in_life_late', 'sub_life', lateEnd)).status, 200);
  life = await membership('sub_life');
  assert.equal(life.status, 'activa');
  assert.equal(life.ends, lateEnd);
  console.log('OK eventos inversos: el orden de baja y factura cambia el estado final');

  // 5. El alumno cancela: si Stripe falla no cambia nada; si responde, conserva el acceso hasta la baja.
  const studentEnd = now() + 20 * day;
  stripe.set('sub_life_student', { status: 'active', cancel_at_period_end: false, current_period_end: studentEnd });
  const student = await activateSubscription({ gatewayId: 'sub_life_student', email: 'student-life@example.test', name: 'Alumno', planId: 'pro', periodEnd: new Date(studentEnd * 1000) });
  cookies.set(ACADEMIA_COOKIE, academiaCookieValue(student));
  stripeDown = true;
  await assert.rejects(cancelMySubscription(), redirectedTo('/academia/suscripcion?error=cancelar'));
  assert.equal((await membership('sub_life_student')).status, 'activa');
  stripeDown = false;
  await assert.rejects(cancelMySubscription(), redirectedTo('/academia/suscripcion?cancelada=1'));
  assert.equal((await membership('sub_life_student')).status, 'no_renueva');
  assert.deepEqual(stripeWrites, Array(2).fill('POST sub_life_student cancel_at_period_end=true'));
  assert.equal(await canReadCourse(student, planCourse), true);
  assert.equal((await subscriptionEvent('evt_student_updated', 'customer.subscription.updated', 'sub_life_student')).status, 200);
  assert.equal((await membership('sub_life_student')).status, 'no_renueva');
  stripe.get('sub_life_student')!.status = 'canceled';
  assert.equal((await subscriptionEvent('evt_student_deleted', 'customer.subscription.deleted', 'sub_life_student')).status, 200);
  assert.equal((await membership('sub_life_student')).status, 'vencida');
  assert.equal(await canReadCourse(student, planCourse), false);

  // 6. Finanzas cancela en el panel: Stripe la borra, el acceso se corta y una factura tardía no la reabre.
  await sql`INSERT INTO crm_staff (email, name, role) VALUES ('finanzas-life@example.test', 'Finanzas', 'finanzas')`;
  cookies.set(SESSION_COOKIE, issueSession('finanzas-life@example.test', 'Finanzas', 'finanzas'));
  const panelEnd = now() + 25 * day;
  stripe.set('sub_life_panel', { status: 'active', cancel_at_period_end: false, current_period_end: panelEnd });
  const panelMember = await activateSubscription({ gatewayId: 'sub_life_panel', email: 'panel-life@example.test', name: 'Panel', planId: 'pro', periodEnd: new Date(panelEnd * 1000) });
  await setSubscriptionStatus(form({ id: String((await membership('sub_life_panel')).id), status: 'cancelada' }));
  assert.equal(stripe.get('sub_life_panel')!.status, 'canceled');
  assert.equal((await membership('sub_life_panel')).status, 'cancelada');
  assert.equal(await canReadCourse(panelMember, planCourse), false);
  assert.equal((await invoicePaid('in_life_panel', 'sub_life_panel', panelEnd + 30 * day)).status, 200);
  assert.equal((await membership('sub_life_panel')).status, 'cancelada');
  console.log('OK cancelación del alumno al fin del periodo y del panel inmediata');

  // 7. PayPal anterior: alta por ACTIVATED, cobros convertidos a HNL, renovación y vencimiento.
  const nextOne = new Date((now() + 30 * day) * 1000).toISOString();
  paypal.set('I-LIFE', { status: 'ACTIVE', next: nextOne, payments: [{ id: 'PAY-LIFE-1', usd: '7.50' }] });
  await intent('I-LIFE', 'paypal-life@example.test');
  assert.equal((await sendPaypal('BILLING.SUBSCRIPTION.ACTIVATED', { id: 'I-LIFE' })).status, 200);
  assert.equal((await sendPaypal('BILLING.SUBSCRIPTION.ACTIVATED', { id: 'I-LIFE' })).status, 200);
  let legacy = await membership('I-LIFE');
  assert.equal(legacy.status, 'activa');
  assert.equal(legacy.ends, Date.parse(nextOne) / 1000);
  assert.deepEqual((await sql`SELECT amount_cents FROM valux_sales WHERE paypal_order_id = 'PAY-LIFE-1'`).map((row) => Number(row.amount_cents)), [20250]);
  const nextTwo = new Date((now() + 60 * day) * 1000).toISOString();
  paypal.get('I-LIFE')!.next = nextTwo;
  const renewal = { id: 'PAY-LIFE-2', billing_agreement_id: 'I-LIFE', amount: { total: '7.50' } };
  assert.equal((await sendPaypal('PAYMENT.SALE.COMPLETED', renewal)).status, 200);
  assert.equal((await sendPaypal('PAYMENT.SALE.COMPLETED', renewal)).status, 200);
  legacy = await membership('I-LIFE');
  assert.equal(legacy.ends, Date.parse(nextTwo) / 1000);
  assert.equal((await sql`SELECT 1 FROM valux_sales WHERE paypal_order_id = 'PAY-LIFE-2'`).length, 1);
  // El primer cobro llega antes que ACTIVATED: el alta sale de la intención, sin duplicar el cobro.
  paypal.set('I-LIFE-EARLY', { status: 'ACTIVE', next: nextOne, payments: [{ id: 'PAY-EARLY-1', usd: '7.50' }] });
  await intent('I-LIFE-EARLY', 'paypal-early@example.test');
  assert.equal((await sendPaypal('PAYMENT.SALE.COMPLETED', { id: 'PAY-EARLY-1', billing_agreement_id: 'I-LIFE-EARLY', amount: { total: '7.50' } })).status, 200);
  assert.equal((await sendPaypal('BILLING.SUBSCRIPTION.ACTIVATED', { id: 'I-LIFE-EARLY' })).status, 200);
  assert.equal((await membership('I-LIFE-EARLY')).status, 'activa');
  assert.equal((await sql`SELECT 1 FROM valux_sales WHERE paypal_order_id = 'PAY-EARLY-1'`).length, 1);
  paypal.get('I-LIFE')!.status = 'EXPIRED';
  assert.equal((await sendPaypal('BILLING.SUBSCRIPTION.EXPIRED', { id: 'I-LIFE' })).status, 200);
  assert.equal((await membership('I-LIFE')).status, 'vencida');
  console.log('OK PayPal anterior: alta, cobro previo al alta, renovación y vencimiento');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
