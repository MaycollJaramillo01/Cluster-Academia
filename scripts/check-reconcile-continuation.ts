import assert from 'node:assert/strict';

// AC-209: conciliación nocturna con varias páginas, interrupción, dos ejecuciones, reintento y revisión,
// con Stripe simulado. Completa check-delivery-queues, que prueba la reserva del día sin Stripe.
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const headers = require('next/headers');
  headers.cookies = async () => ({ get: () => undefined });
  headers.headers = async () => new Headers({ host: 'localhost:3000' });
  require('next/cache').revalidatePath = () => {};
  process.env.STRIPE_SECRET_KEY = 'sk_test_local_simulado';

  // Stripe simulado: quince páginas de una sesión; cada página se pide con la última sesión de la anterior.
  const pages = Array.from({ length: 15 }, (_, index) => `cs_other_${index + 1}`);
  pages[1] = 'cs_cont_a';
  pages[5] = 'cs_cont_flaky';
  pages[7] = 'cs_cont_short';
  pages[13] = 'cs_cont_b';
  let listing = true;
  let failAfter: string | null = null;
  let flaky = 1;
  const listed: string[] = [];
  const windows = new Set<string>();
  const network = globalThis.fetch;
  globalThis.fetch = (async (url, init) => {
    const target = String(url);
    if (target.includes('api.resend.com')) return new Response('{}');
    if (target.startsWith('https://api.stripe.com/v1/checkout/sessions?')) {
      const params = new URL(target).searchParams;
      const after = params.get('starting_after') || '';
      listed.push(after);
      windows.add(`${params.get('created[gte]')}-${params.get('created[lte]')}`);
      if (!listing) return Response.json({ data: [], has_more: false });
      if (after === failAfter) {
        failAfter = null;
        return Response.json({ error: 'no disponible' }, { status: 503 });
      }
      const index = after ? pages.indexOf(after) + 1 : 0;
      return Response.json({ data: [{ id: pages[index], payment_status: 'paid' }], has_more: index < pages.length - 1 });
    }
    const session = target.match(/^https:\/\/api\.stripe\.com\/v1\/checkout\/sessions\/(cs_\w+)$/)?.[1];
    if (session === 'cs_cont_flaky' && flaky > 0) {
      flaky -= 1;
      return Response.json({ error: 'no disponible' }, { status: 503 });
    }
    if (session?.startsWith('cs_bulk_')) return Response.json({ payment_status: 'unpaid' });
    if (session) return Response.json({ payment_status: 'paid', currency: 'hnl', amount_total: session === 'cs_cont_short' ? 5000 : 10000 });
    return network(url, init);
  }) as typeof fetch;

  const { runReconcile, nightlyReconcile } = await import('@/lib/valux/reconcile');
  const sales = (order: string) => sql`SELECT id FROM valux_sales WHERE paypal_order_id = ${order}`;
  const intent = (order: string) => sql`
    INSERT INTO valux_intents (id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months)
    VALUES (${`intent-${order}`}, ${order}, 'curso', 'rcn-course', 'Comprador', ${`${order}@example.test`}, 10000, 1)`;
  const progress = async () => (await sql`SELECT progress FROM crm_reconcile_runs WHERE run_day = '2026-11-28'`)[0].progress;
  const expire = () => sql`UPDATE crm_reconcile_runs SET locked_until = now() - interval '1 second' WHERE run_day = '2026-11-28'`;
  await sql`INSERT INTO lms_courses (id, slug, title, price_cents, published) VALUES ('rcn-course', 'rcn-course', 'Conciliación', 10000, true)`;

  // 1. Más de 100 intenciones pendientes: se recorren todas por cursor. Stripe no las da por pagadas, así que van a revisión.
  await sql`
    INSERT INTO valux_intents (id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months, payment_validated_at)
    SELECT 'intent-bulk-' || n, 'cs_bulk_' || lpad(n::text, 3, '0'), 'curso', 'rcn-course', 'Lote', 'bulk@example.test', 10000, 1, now()
    FROM generate_series(1, 101) AS n`;
  listing = false;
  const bulk = await runReconcile();
  assert.deepEqual([bulk.checked, bulk.review, bulk.granted, bulk.complete], [101, 101, 0, true]);
  await sql`DELETE FROM valux_intents WHERE paypal_order_id LIKE 'cs_bulk_%'`;
  listing = true;
  listed.length = 0;
  windows.clear();
  console.log('OK intenciones pendientes en más de una página');

  // 2. Primera ejecución del día: entrega la intención validada y las primeras páginas; Stripe falla en la cuarta.
  await intent('cs_cont_validated');
  await sql`UPDATE valux_intents SET payment_validated_at = now() WHERE paypal_order_id = 'cs_cont_validated'`;
  for (const order of ['cs_cont_a', 'cs_cont_flaky', 'cs_cont_short', 'cs_cont_b']) await intent(order);
  await sql`INSERT INTO crm_reconcile_runs (run_day, claim_token, locked_until) VALUES ('2026-11-20', 'anterior', now())`;
  const date = new Date('2026-11-28T12:00:00.000Z');
  failAfter = pages[2];
  await assert.rejects(nightlyReconcile(date));
  assert.deepEqual(listed, ['', pages[0], pages[1], pages[2]]);
  assert.equal((await progress()).cursor, pages[2]);
  assert.equal((await progress()).intent, null);
  for (const order of ['cs_cont_validated', 'cs_cont_a']) assert.equal((await sales(order)).length, 1);

  // 3. Dos ejecuciones simultáneas: una sola sigue desde el cursor, con diez páginas como máximo. Una sesión
  // falla y queda para reintento; la de importe menor queda en revisión. El día sigue abierto.
  await expire();
  listed.length = 0;
  const [first, second] = await Promise.all([nightlyReconcile(date), nightlyReconcile(date)]);
  const partial = first || second;
  assert.ok(partial && !(first && second));
  assert.deepEqual([partial.complete, partial.failed, partial.review, partial.openDays], [false, 1, 1, 1]);
  assert.deepEqual(listed, pages.slice(2, 12));
  assert.deepEqual((await progress()).retry, ['cs_cont_flaky']);
  assert.equal(await nightlyReconcile(date), null);
  console.log('OK interrupción, dos ejecuciones y tope de páginas');

  // 4. La ejecución siguiente repite la sesión que falló, termina la lista y cierra el día.
  await expire();
  listed.length = 0;
  const done = await nightlyReconcile(date);
  assert.ok(done);
  assert.deepEqual([done.complete, done.granted, done.failed, done.review], [true, 2, 0, 1]);
  assert.deepEqual(listed, [pages[12], pages[13]]);
  assert.equal(await nightlyReconcile(date), null);
  const final = await progress();
  assert.deepEqual([final.retry, final.review], [[], ['cs_cont_short']]);
  assert.deepEqual([...windows], [`${date.getTime() / 1000 - 48 * 3600}-${date.getTime() / 1000}`]);
  for (const order of ['cs_cont_validated', 'cs_cont_a', 'cs_cont_flaky', 'cs_cont_b']) assert.equal((await sales(order)).length, 1);
  assert.equal((await sales('cs_cont_short')).length, 0);
  const [summary] = await sql`SELECT value FROM crm_meta WHERE key = 'academia_reconcile'`;
  assert.deepEqual([JSON.parse(summary.value).complete, JSON.parse(summary.value).from], [true, '2026-11-26T12:00:00.000Z']);
  console.log('OK reintento, revisión y cierre del día con una venta por pago');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
