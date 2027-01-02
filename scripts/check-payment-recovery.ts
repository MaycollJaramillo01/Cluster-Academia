import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// AC-205: fallos y solicitudes paralelas en compras de la academia con Stripe simulado.
// Completa check-lms-access-delivery: firma, importe, bump, devolución manual y compra repetida sin sesión.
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
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_recovery_simulado';

  // Importe que Stripe informa por sesión; las sesiones que crea la academia se numeran.
  const charged = new Map<string, number>();
  const created: { id: string; idempotencyKey: string | null }[] = [];
  const network = globalThis.fetch;
  globalThis.fetch = (async (url, init) => {
    const target = String(url);
    if (target.includes('api.resend.com')) return new Response('{}');
    if (target === 'https://api.stripe.com/v1/checkout/sessions' && init?.method === 'POST') {
      const id = `cs_recovery_${created.length + 1}`;
      created.push({ id, idempotencyKey: new Headers(init.headers).get('idempotency-key') });
      return Response.json({ id, url: `https://checkout.example.test/${id}` });
    }
    if (target.startsWith('https://api.stripe.com/v1/checkout/sessions?')) return Response.json({ data: [], has_more: false });
    const session = target.match(/^https:\/\/api\.stripe\.com\/v1\/checkout\/sessions\/(cs_\w+)$/)?.[1] || '';
    if (charged.has(session)) return Response.json({ payment_status: 'paid', currency: 'hnl', amount_total: charged.get(session) });
    return network(url, init);
  }) as typeof fetch;

  const { POST } = await import('@/app/api/academia/stripe/route');
  const { fulfillStripeSession, activateSubscription, recordSubscriptionPayment } = await import('@/lib/valux/fulfill');
  const { runReconcile } = await import('@/lib/valux/reconcile');
  const { buyCourse, refundSale } = await import('@/lib/valux/actions');
  const { getPersonByEmail } = await import('@/lib/valux/data');
  const { ACADEMIA_COOKIE, academiaCookieValue } = await import('@/lib/valux/session');
  const { SESSION_COOKIE, issueSession } = await import('@/lib/crm/session');

  const send = (id: string, type: string, object: Record<string, unknown>, secret = 'whsec_recovery_simulado') => {
    const payload = JSON.stringify({ id, type, data: { object } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
    return POST(new Request('http://localhost/api/academia/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` } }));
  };
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  const redirectedTo = (target: string) => (error: unknown) => (error as { digest?: string } | null)?.digest?.split(';')[2] === target;
  const sales = (order: string) => sql`SELECT id, amount_cents, refunded_at FROM valux_sales WHERE paypal_order_id = ${order}`;
  const intent = (order: string, cents: number, email: string, bump = false) => sql`
    INSERT INTO valux_intents (id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months, bump_item_id, bump_cents)
    VALUES (${`intent-${order}`}, ${order}, 'curso', 'rec-main', 'Comprador', ${email}, ${cents}, 1, ${bump ? 'rec-bump' : null}, ${bump ? 3000 : 0})`;
  await sql`INSERT INTO lms_courses (id, slug, title, price_cents, published) VALUES
    ('rec-main', 'rec-main', 'Principal', 10000, true), ('rec-bump', 'rec-bump', 'Adicional', 3000, true),
    ('rec-repeat', 'rec-repeat', 'Repetido', 5000, true)`;

  // 1. Un evento firmado con otro secreto se rechaza sin registrarse.
  assert.equal((await send('evt_rec_forged', 'checkout.session.completed', { id: 'cs_rec_short' }, 'whsec_otro')).status, 400);
  assert.equal((await sql`SELECT 1 FROM stripe_events WHERE id = 'evt_rec_forged'`).length, 0);

  // 2. Dos centavos menos no entregan ni por el retorno ni por el webhook; un centavo menos se acepta.
  await intent('cs_rec_short', 10000, 'short@example.test');
  charged.set('cs_rec_short', 9998);
  assert.equal(await fulfillStripeSession('cs_rec_short'), null);
  assert.equal((await send('evt_rec_short', 'checkout.session.completed', { id: 'cs_rec_short' })).status, 500);
  const [shortEvent] = await sql`SELECT processed_at, error FROM stripe_events WHERE id = 'evt_rec_short'`;
  assert.equal(shortEvent.processed_at, null);
  assert.match(String(shortEvent.error), /monto/);
  assert.equal((await sales('cs_rec_short')).length, 0);
  assert.equal((await sql`SELECT payment_validated_at FROM valux_intents WHERE paypal_order_id = 'cs_rec_short'`)[0].payment_validated_at, null);
  charged.set('cs_rec_short', 9999);
  assert.equal((await send('evt_rec_short', 'checkout.session.completed', { id: 'cs_rec_short' })).status, 200);
  assert.equal((await sales('cs_rec_short')).length, 1);
  console.log('OK firma inválida e importe menor rechazados sin entrega');

  // 3. Si la entrega del bump falla, el curso principal queda y el reenvío completa solo el bump.
  await intent('cs_rec_bump', 13000, 'bump@example.test', true);
  charged.set('cs_rec_bump', 13000);
  await sql`ALTER TABLE lms_enrollments ADD CONSTRAINT rec_block_bump CHECK (course_id <> 'rec-bump') NOT VALID`;
  assert.equal((await send('evt_rec_bump', 'checkout.session.completed', { id: 'cs_rec_bump' })).status, 500);
  assert.equal((await sales('cs_rec_bump')).length, 1);
  assert.equal((await sales('cs_rec_bump:bump')).length, 0);
  await sql`ALTER TABLE lms_enrollments DROP CONSTRAINT rec_block_bump`;
  assert.equal((await send('evt_rec_bump', 'checkout.session.completed', { id: 'cs_rec_bump' })).status, 200);
  const buyer = await getPersonByEmail('bump@example.test');
  assert.ok(buyer);
  assert.equal(Number((await sales('cs_rec_bump'))[0].amount_cents), 10000);
  assert.equal(Number((await sales('cs_rec_bump:bump'))[0].amount_cents), 3000);
  assert.equal((await sql`SELECT 1 FROM lms_enrollments WHERE person_id = ${buyer.id}`).length, 2);
  assert.equal((await sql`SELECT 1 FROM academia_mail_queue WHERE email = 'bump@example.test'`).length, 2);
  // Intención antigua sin validación registrada: la conciliación repone el bump que falta.
  await sql`DELETE FROM lms_enrollments WHERE person_id = ${buyer.id} AND course_id = 'rec-bump'`;
  await sql`DELETE FROM valux_sales WHERE paypal_order_id = 'cs_rec_bump:bump'`;
  await sql`UPDATE valux_intents SET fulfilled_at = NULL, payment_validated_at = NULL WHERE paypal_order_id = 'cs_rec_bump'`;
  assert.equal((await runReconcile()).granted, 1);
  assert.equal((await sales('cs_rec_bump')).length, 1);
  assert.equal((await sales('cs_rec_bump:bump')).length, 1);
  assert.equal((await sql`SELECT 1 FROM lms_enrollments WHERE person_id = ${buyer.id}`).length, 2);
  console.log('OK bump fallido se completa por reenvío y por conciliación sin duplicar la venta principal');

  // 4. Devolución manual: dos clics devuelven la venta principal y su bump una sola vez.
  await sql`INSERT INTO crm_staff (email, name, role) VALUES ('finanzas-rec@example.test', 'Finanzas', 'finanzas')`;
  cookies.set(SESSION_COOKIE, issueSession('finanzas-rec@example.test', 'Finanzas', 'finanzas'));
  const mainSale = String((await sales('cs_rec_bump'))[0].id);
  const clicks = await Promise.allSettled([refundSale(form({ id: mainSale })), refundSale(form({ id: mainSale }))]);
  assert.ok(clicks.every((click) => click.status === 'rejected' && redirectedTo('/dashboard/cursos/ventas')(click.reason)));
  assert.ok((await sales('cs_rec_bump'))[0].refunded_at);
  assert.ok((await sales('cs_rec_bump:bump'))[0].refunded_at);
  assert.equal((await sql`SELECT 1 FROM lms_enrollments WHERE person_id = ${buyer.id}`).length, 0);
  assert.equal((await sql`SELECT 1 FROM academia_events WHERE name = 'refund_issued' AND person_id = ${buyer.id}`).length, 2);
  // Devolver solo el bump conserva el curso principal.
  await intent('cs_rec_bump_only', 13000, 'bump-only@example.test', true);
  charged.set('cs_rec_bump_only', 13000);
  assert.ok(await fulfillStripeSession('cs_rec_bump_only'));
  const bumpOnly = await getPersonByEmail('bump-only@example.test');
  assert.ok(bumpOnly);
  const bumpSale = String((await sales('cs_rec_bump_only:bump'))[0].id);
  await assert.rejects(refundSale(form({ id: bumpSale })), redirectedTo('/dashboard/cursos/ventas'));
  assert.equal((await sales('cs_rec_bump_only'))[0].refunded_at, null);
  assert.deepEqual((await sql`SELECT course_id FROM lms_enrollments WHERE person_id = ${bumpOnly.id}`).map((row) => row.course_id), ['rec-main']);
  // Comportamiento vigente (observación 1 del mapa de pagos, N04): la devolución manual de un cobro de
  // membresía con Stripe no cancela la membresía ni llama a Stripe.
  await activateSubscription({ gatewayId: 'sub_rec', email: 'member-rec@example.test', name: 'Miembro', planId: 'pro', periodEnd: new Date(Date.now() + 30 * 86400000) });
  assert.equal(await recordSubscriptionPayment({ gatewayId: 'sub_rec', paymentId: 'in_rec', amountCents: 20000 }), true);
  await assert.rejects(refundSale(form({ id: String((await sales('in_rec'))[0].id) })), redirectedTo('/dashboard/cursos/ventas'));
  assert.ok((await sales('in_rec'))[0].refunded_at);
  assert.equal((await sql`SELECT status FROM valux_subscriptions WHERE gateway_id = 'sub_rec'`)[0].status, 'activa');
  console.log('OK devolución manual simultánea, bump por separado y membresía sin cancelar');

  // 5. Comportamiento vigente (observación 5): sin sesión no se comprueba si el correo ya tiene el curso
  // y la sesión de Stripe se crea sin Idempotency-Key; dos pagos dejan dos ventas y una matrícula.
  const purchase = form({ slug: 'rec-repeat', name: 'Repetido', email: 'repeat@example.test', metodo: 'tarjeta' });
  await assert.rejects(buyCourse(purchase), redirectedTo('https://checkout.example.test/cs_recovery_1'));
  charged.set('cs_recovery_1', 5000);
  assert.ok(await fulfillStripeSession('cs_recovery_1'));
  await assert.rejects(buyCourse(purchase), redirectedTo('https://checkout.example.test/cs_recovery_2'));
  charged.set('cs_recovery_2', 5000);
  assert.ok(await fulfillStripeSession('cs_recovery_2'));
  assert.deepEqual(created.map((item) => item.idempotencyKey), [null, null]);
  const repeat = await getPersonByEmail('repeat@example.test');
  assert.ok(repeat);
  assert.equal((await sql`SELECT 1 FROM valux_sales WHERE buyer_id = ${repeat.id} AND refunded_at IS NULL`).length, 2);
  assert.equal((await sql`SELECT 1 FROM lms_enrollments WHERE person_id = ${repeat.id}`).length, 1);
  // Con sesión, quien ya tiene el curso vuelve a él sin crear otro pago.
  cookies.set(ACADEMIA_COOKIE, academiaCookieValue(repeat.id));
  await assert.rejects(buyCourse(purchase), redirectedTo('/academia/rec-repeat'));
  assert.equal(created.length, 2);
  console.log('OK compra repetida sin sesión documentada; con sesión no se cobra de nuevo');

  // 6. Cupón: un uso por pago aunque lleguen el webhook, el retorno y un reintento, y ningún pago confirmado sin curso.
  const { grantAccess } = await import('@/lib/valux/fulfill');
  const { applyCoupon } = await import('@/lib/valux/coupons');
  await sql`INSERT INTO valux_coupons (code, percent, max_uses) VALUES ('ULTIMO', 20, 1), ('VENCE', 20, 5), ('GRATIS', 100, 1)`;
  const uses = async (code: string) => Number((await sql`SELECT uses FROM valux_coupons WHERE code = ${code}`)[0].uses);
  const enrolled = async (email: string) => (await sql`
    SELECT 1 FROM lms_enrollments e JOIN valux_people p ON p.id = e.person_id WHERE p.email = ${email} AND e.course_id = 'rec-main'`).length;
  const couponIntent = async (order: string, email: string, code: string) => {
    await intent(order, 8000, email);
    await sql`UPDATE valux_intents SET coupon_code = ${code} WHERE paypal_order_id = ${order}`;
    charged.set(order, 8000);
  };
  await couponIntent('cs_cup_first', 'cup-first@example.test', 'ULTIMO');
  await couponIntent('cs_cup_second', 'cup-second@example.test', 'ULTIMO');
  const [event, back] = await Promise.all([
    send('evt_cup_first', 'checkout.session.completed', { id: 'cs_cup_first' }),
    fulfillStripeSession('cs_cup_first'),
  ]);
  assert.equal(event.status, 200);
  assert.ok(back);
  assert.ok(await fulfillStripeSession('cs_cup_first'));
  assert.equal((await sales('cs_cup_first')).length, 1);
  assert.equal(await uses('ULTIMO'), 1);
  // La segunda persona inició el pago cuando aún quedaba cupo: se entrega y el uso de más queda a la vista.
  assert.equal((await send('evt_cup_second', 'checkout.session.completed', { id: 'cs_cup_second' })).status, 200);
  assert.equal((await sales('cs_cup_second')).length, 1);
  assert.equal(await enrolled('cup-second@example.test'), 1);
  assert.equal(await uses('ULTIMO'), 2);
  const spent = await applyCoupon('ULTIMO', 'rec-main', 10000);
  assert.ok(!spent.ok && spent.reason === 'agotado');
  // Vencer o desactivar el cupón después de iniciar el pago tampoco retiene el curso.
  await couponIntent('cs_cup_late', 'cup-late@example.test', 'VENCE');
  await sql`UPDATE valux_coupons SET active = false, expires_at = now() - interval '1 hour' WHERE code = 'VENCE'`;
  assert.ok(await fulfillStripeSession('cs_cup_late'));
  assert.equal(await enrolled('cup-late@example.test'), 1);
  assert.equal(await uses('VENCE'), 1);
  // Sin cobro el tope sí es estricto: una sola inscripción, y repetirla no gasta otro uso ni falla.
  const free = (email: string) => grantAccess({ kind: 'curso', itemId: 'rec-main', name: 'Gratis', email, amountCents: 0, couponCode: 'GRATIS' });
  const guests = ['cup-free-a@example.test', 'cup-free-b@example.test'];
  const results = await Promise.all(guests.map(free));
  assert.deepEqual(results.map((item) => item.path).sort(), ['/academia/rec-main?error=cupon-agotado', '/academia/rec-main?ok=1']);
  const winner = results.findIndex((item) => item.path.endsWith('?ok=1'));
  assert.equal(await enrolled(guests[winner]), 1);
  assert.equal(await enrolled(guests[1 - winner]), 0);
  assert.equal((await free(guests[winner])).path, '/academia/rec-main?ok=1');
  assert.equal(await uses('GRATIS'), 1);
  console.log('OK cupón: un uso por pago, ningún pago confirmado sin curso y tope estricto sin cobro');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
