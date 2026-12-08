import assert from 'node:assert/strict';

// Fija la regla de lectura vigente de productos y cursos (AC-201, INVENTARIO-AUTORIZACION).
// Describe lo que hace el código hoy, no una política aprobada: si N01–N04 cambian la regla, este archivo cambia con ella.
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const cookies = new Map<string, string>();
  const headers = require('next/headers');
  headers.cookies = async () => ({ get: (key: string) => cookies.has(key) ? { value: cookies.get(key) } : undefined });
  const { canReadCourse, canReadProduct } = await import('@/lib/valux/data');
  const { ACADEMIA_COOKIE, academiaCookieValue } = await import('@/lib/valux/session');
  const { GET } = await import('@/app/api/academia/descargas/[kind]/[id]/route');

  const people: [string, string, boolean?][] = [
    ['m-usuario', 'usuario'], ['m-inactivo', 'usuario', false], ['m-comprador', 'usuario'],
    ['m-reembolsado', 'usuario'], ['m-otro-producto', 'usuario'], ['m-autor', 'usuario'],
    ['m-autor-inactivo', 'usuario', false], ['m-junta', 'junta'], ['m-suscriptor', 'suscriptor'],
    ['m-asociado', 'asociado'], ['m-asociado-vencido', 'asociado'], ['m-esencial', 'usuario'],
    ['m-no-renueva', 'usuario'], ['m-periodo-vencido', 'usuario'], ['m-cancelada', 'usuario'],
    ['m-sin-plan', 'usuario'], ['m-plan-cero', 'usuario'], ['m-plan-borrado', 'usuario'],
    ['m-profesor', 'profesor'], ['m-otro-profesor', 'profesor'], ['m-profesor-pausado', 'profesor'],
    ['m-pausado', 'junta'],
  ];
  for (const [id, role, active = true] of people) {
    await sql`INSERT INTO valux_people (id, name, email, role, is_active)
      VALUES (${id}, 'Prueba', ${`${id}@example.test`}, ${role}, ${active})`;
  }
  await sql`INSERT INTO valux_plans (id, name, level) VALUES ('matriz-cero', 'Cero', 0)`;
  const subscriptions: [string, string, string, string | null][] = [
    ['m-asociado-vencido', 'vencida', '-1 day', 'pro'], ['m-esencial', 'activa', '1 day', 'esencial'],
    ['m-no-renueva', 'no_renueva', '1 day', 'pro'], ['m-periodo-vencido', 'activa', '-1 second', 'premium'],
    ['m-cancelada', 'cancelada', '1 day', 'premium'], ['m-sin-plan', 'activa', '1 day', null],
    ['m-plan-cero', 'activa', '1 day', 'matriz-cero'], ['m-plan-borrado', 'activa', '1 day', 'plan-inexistente'],
  ];
  for (const [person, status, offset, plan] of subscriptions) {
    await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, plan_id)
      VALUES (${`sub-${person}`}, ${person}, ${status}, now() + ${offset}::interval, ${plan})`;
  }
  await sql`INSERT INTO valux_products (id, creator_id, title, price_cents, download_url, review_status) VALUES
    ('m-producto', 'm-autor', 'Producto', 5000, 'https://example.test/m-producto.zip', 'publicado'),
    ('m-otro', 'm-autor', 'Otro', 5000, 'https://example.test/m-otro.zip', 'publicado'),
    ('m-gratis', NULL, 'Gratis', 0, 'https://example.test/m-gratis.zip', 'publicado'),
    ('m-pendiente', 'm-autor', 'Pendiente', 5000, 'https://example.test/m-pendiente.zip', 'pendiente'),
    ('m-sin-archivo', 'm-autor', 'Sin archivo', 5000, '', 'publicado')`;
  await sql`INSERT INTO valux_sales (id, kind, buyer_id, product_id, period_ym, refunded_at) VALUES
    ('m-venta', 'producto', 'm-comprador', 'm-producto', '2026-11', NULL),
    ('m-venta-inactivo', 'producto', 'm-inactivo', 'm-producto', '2026-11', NULL),
    ('m-venta-reembolsada', 'producto', 'm-reembolsado', 'm-producto', '2026-11', now()),
    ('m-venta-otro', 'producto', 'm-otro-producto', 'm-otro', '2026-11', NULL)`;
  await sql`INSERT INTO lms_courses (id, slug, title, price_cents, published, plan_level, teacher_id) VALUES
    ('m-curso', 'm-curso', 'Curso', 10000, true, 2, 'm-profesor'),
    ('m-curso-gratis', 'm-curso-gratis', 'Gratis', 0, true, 0, ''),
    ('m-curso-fuera', 'm-curso-fuera', 'Fuera de membresía', 10000, true, 0, '')`;
  await sql`INSERT INTO lms_enrollments (id, course_id, person_id) VALUES
    ('m-matricula', 'm-curso', 'm-comprador'), ('m-matricula-inactivo', 'm-curso', 'm-inactivo')`;
  for (const [person, course] of [['m-pausado', 'm-curso'], ['m-pausado', 'm-curso-gratis'], ['m-profesor-pausado', 'm-curso']]) {
    await sql`INSERT INTO lms_course_access_requests (course_id, person_id, paused, request_id, action, status, reason, requested_by)
      VALUES (${course}, ${person}, true, ${`req-${person}-${course}`}, 'pause', 'approved', 'Prueba', 'equipo')`;
  }

  const check = async (label: string, read: (id: string) => Promise<boolean>, expected: Record<string, boolean>) => {
    const actual = Object.fromEntries(await Promise.all(Object.keys(expected).map(async (id): Promise<[string, boolean]> => [id, await read(id)])));
    assert.deepEqual(actual, expected, label);
  };

  const product = { id: 'm-producto', price_cents: 5000, creator_id: 'm-autor' };
  await check('producto de pago', (id) => canReadProduct(id, product), {
    '': false, 'no-existe': false, 'm-usuario': false, 'm-inactivo': false, 'm-comprador': true,
    'm-reembolsado': false, 'm-otro-producto': false, 'm-autor': true, 'm-junta': true,
    'm-suscriptor': true, 'm-asociado': true, 'm-asociado-vencido': false,
    // Cualquier membresía vigente abre todos los productos, sin mirar el nivel (observación 3).
    'm-esencial': true, 'm-no-renueva': true, 'm-periodo-vencido': false, 'm-cancelada': false,
    'm-sin-plan': true, 'm-plan-cero': false, 'm-plan-borrado': false,
    'm-profesor': false, 'm-pausado': true,
  });
  assert.equal(await canReadProduct('m-autor-inactivo', { ...product, creator_id: 'm-autor-inactivo' }), false);
  await check('producto gratuito', (id) => canReadProduct(id, { id: 'm-gratis', price_cents: 0, creator_id: '' }), {
    '': true, 'no-existe': true, 'm-inactivo': true,
  });
  console.log('OK Lectura de productos por compra, reembolso, autoría, rol y membresía');

  const course = { id: 'm-curso', price_cents: 10000, teacher_id: 'm-profesor', plan_level: 2 };
  await check('curso de pago de nivel 2', (id) => canReadCourse(id, course), {
    '': false, 'm-usuario': false, 'm-inactivo': false, 'm-comprador': true, 'm-junta': true,
    'm-profesor': true, 'm-otro-profesor': false, 'm-esencial': false, 'm-no-renueva': true,
    'm-suscriptor': true, 'm-asociado': true, 'm-asociado-vencido': false, 'm-sin-plan': true,
    'm-plan-cero': false, 'm-periodo-vencido': false, 'm-cancelada': false, 'm-pausado': false,
  });
  assert.equal(await canReadCourse('m-profesor-pausado', { ...course, teacher_id: 'm-profesor-pausado' }), false);
  assert.equal(await canReadCourse('m-no-renueva', { id: 'm-curso', price_cents: 10000, teacher_id: 'm-profesor' }), true);
  assert.equal(await canReadCourse('m-esencial', { id: 'm-curso', price_cents: 10000, teacher_id: 'm-profesor' }), false);
  await check('curso de pago fuera de membresía', (id) => canReadCourse(id, { id: 'm-curso-fuera', price_cents: 10000, teacher_id: '', plan_level: 0 }), {
    'm-sin-plan': false, 'm-suscriptor': false, 'm-junta': true,
  });
  await check('curso gratuito', (id) => canReadCourse(id, { id: 'm-curso-gratis', price_cents: 0, teacher_id: '', plan_level: 0 }), {
    '': false, 'no-existe': true, 'm-inactivo': true, 'm-pausado': false,
  });
  console.log('OK Orden de la regla de cursos: pausa, gratuidad, persona, rol, matrícula y nivel');

  const download = async (person: string, id: string, kind = 'producto') => {
    if (person) cookies.set(ACADEMIA_COOKIE, academiaCookieValue(person));
    else cookies.delete(ACADEMIA_COOKIE);
    const response = await GET(new Request('http://localhost:3000/api/academia/descargas'), { params: Promise.resolve({ kind, id }) });
    return response.status === 302 ? response.headers.get('location') : response.status;
  };
  assert.equal(await download('', 'm-gratis'), 'https://example.test/m-gratis.zip');
  assert.equal(await download('', 'm-producto'), 404);
  assert.equal(await download('m-comprador', 'm-producto'), 'https://example.test/m-producto.zip');
  assert.equal(await download('m-reembolsado', 'm-producto'), 404);
  assert.equal(await download('m-inactivo', 'm-producto'), 404);
  assert.equal(await download('m-junta', 'm-pendiente'), 404);
  assert.equal(await download('m-junta', 'm-sin-archivo'), 404);
  assert.equal(await download('m-junta', 'm-producto', 'otro'), 404);
  console.log('OK Descarga de productos: gratuito sin sesión, compra, reembolso, revisión y archivo');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
