import assert from 'node:assert/strict';

// AC-210: con las reglas vigentes (N01–N04), retirar una fuente de acceso no retira otra válida ni borra el avance.
// Describe lo que hace el código hoy, no una política aprobada: si N01–N04 cambian la regla, este archivo cambia con ella.
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const network = globalThis.fetch;
  globalThis.fetch = (async (url, init) =>
    String(url).includes('api.resend.com') ? new Response('{}') : network(url, init)) as typeof fetch;
  const { grantAccess, revokeSales } = await import('@/lib/valux/fulfill');
  const { canReadCourse, canReadProduct } = await import('@/lib/valux/data');

  await sql`INSERT INTO lms_courses (id, slug, title, price_cents, published, plan_level) VALUES
    ('ind-course', 'ind-course', 'Curso', 10000, true, 2), ('ind-other', 'ind-other', 'Otro', 10000, true, 0)`;
  await sql`INSERT INTO lms_lessons (id, course_id, slug, title, content, sort_order) VALUES ('ind-lesson', 'ind-course', 'uno', 'Uno', '', 1)`;
  await sql`INSERT INTO valux_products (id, title, price_cents, download_url, review_status)
    VALUES ('ind-product', 'Producto', 5000, 'https://example.test/ind.zip', 'publicado')`;
  const course = { id: 'ind-course', price_cents: 10000, teacher_id: '', plan_level: 2 };
  const other = { id: 'ind-other', price_cents: 10000, teacher_id: '', plan_level: 0 };
  const product = { id: 'ind-product', price_cents: 5000, creator_id: '' };
  const buy = async (email: string, order: string, itemId = 'ind-course', kind: 'curso' | 'producto' = 'curso') =>
    (await grantAccess({ kind, itemId, name: 'Prueba', email, paypalOrderId: order })).personId;
  const member = (id: string, personId: string) => sql`
    INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, plan_id, gateway_id)
    VALUES (${id}, ${personId}, 'activa', now() + interval '20 days', 'pro', ${`gw-${id}`})`;
  const enrolled = async (personId: string) =>
    (await sql`SELECT course_id FROM lms_enrollments WHERE person_id = ${personId} ORDER BY course_id`).map((row) => row.course_id);

  // 1. Compra y membresía: devolver la compra deja el acceso de la membresía y el avance; lo demás no se toca.
  const both = await buy('ind-both@example.test', 'ind-both-course');
  await buy('ind-both@example.test', 'ind-both-other', 'ind-other');
  await member('ind-both-sub', both);
  await sql`INSERT INTO lms_progress (id, person_id, lesson_id, completed_at) VALUES ('ind-progress', ${both}, 'ind-lesson', now())`;
  const progress = async () => (await sql`SELECT 1 FROM lms_progress WHERE id = 'ind-progress' AND completed_at IS NOT NULL`).length;
  assert.equal(await revokeSales(['ind-both-course'], 'reembolso'), 1);
  assert.deepEqual(await enrolled(both), ['ind-other']);
  assert.equal(await canReadCourse(both, course), true);
  assert.equal(await canReadCourse(both, other), true);
  assert.equal((await sql`SELECT status FROM valux_subscriptions WHERE id = 'ind-both-sub'`)[0].status, 'activa');
  assert.equal(await progress(), 1);
  // Al perder también la membresía se corta la lectura, pero el avance sigue guardado.
  await revokeSales(['gw-ind-both-sub'], 'disputa');
  assert.equal(await canReadCourse(both, course), false);
  assert.equal(await canReadCourse(both, other), true);
  assert.equal(await progress(), 1);
  console.log('OK devolver la compra conserva la membresía, el otro curso y el avance');

  // 2. El caso inverso: una disputa de la membresía conserva la compra.
  const buyer = await buy('ind-buyer@example.test', 'ind-buyer-course');
  await member('ind-buyer-sub', buyer);
  await revokeSales(['gw-ind-buyer-sub'], 'disputa');
  assert.equal((await sql`SELECT status FROM valux_subscriptions WHERE id = 'ind-buyer-sub'`)[0].status, 'cancelada');
  assert.deepEqual(await enrolled(buyer), ['ind-course']);
  assert.equal(await canReadCourse(buyer, course), true);
  console.log('OK una disputa de la membresía conserva el curso comprado');

  // 3. Dos compras del mismo curso: el acceso dura hasta devolver la última.
  const twice = await buy('ind-twice@example.test', 'ind-twice-a');
  await buy('ind-twice@example.test', 'ind-twice-b');
  await revokeSales(['ind-twice-a'], 'reembolso');
  assert.equal(await canReadCourse(twice, course), true);
  await revokeSales(['ind-twice-b'], 'reembolso');
  assert.equal(await canReadCourse(twice, course), false);
  // 4. El acceso manual no depende de la venta.
  const manual = await buy('ind-manual@example.test', 'ind-manual-course');
  await sql`UPDATE lms_enrollments SET manual_access = true WHERE person_id = ${manual}`;
  await revokeSales(['ind-manual-course'], 'reembolso');
  assert.equal(await canReadCourse(manual, course), true);
  console.log('OK otra compra vigente y el acceso manual sobreviven a una devolución');

  // 5. Productos: otra compra vigente o una membresía conservan la lectura.
  const reader = await buy('ind-reader@example.test', 'ind-reader-a', 'ind-product', 'producto');
  await buy('ind-reader@example.test', 'ind-reader-b', 'ind-product', 'producto');
  await revokeSales(['ind-reader-a'], 'reembolso');
  assert.equal(await canReadProduct(reader, product), true);
  await member('ind-reader-sub', reader);
  await revokeSales(['ind-reader-b'], 'reembolso');
  assert.equal(await canReadProduct(reader, product), true);
  await revokeSales(['gw-ind-reader-sub'], 'disputa');
  assert.equal(await canReadProduct(reader, product), false);
  console.log('OK productos con otra compra o membresía vigente');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
