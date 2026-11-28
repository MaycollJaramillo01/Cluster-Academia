import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  const headers = require('next/headers');
  const { issueSession, PRIMARY_ADMIN } = require('@/lib/crm/session') as typeof import('@/lib/crm/session');
  const token = issueSession(PRIMARY_ADMIN, 'Prueba', 'superadmin');
  headers.cookies = async () => ({ get: (name: string) => name === 'cluster_dashboard' ? { value: token } : undefined });
  require('next/cache').revalidatePath = () => {};
  const { payoutDueAt } = await import('@/lib/valux/money');
  const oldTz = process.env.TZ;
  process.env.TZ = 'UTC';
  const utc = payoutDueAt('2026-11').toISOString();
  process.env.TZ = 'America/Los_Angeles';
  assert.equal(payoutDueAt('2026-11').toISOString(), utc);
  assert.equal(utc, '2026-12-11T05:59:59.000Z');
  process.env.TZ = oldTz;

  const { listSales, canReadCourse } = await import('@/lib/valux/data');
  await sql`INSERT INTO valux_sales (id, kind, amount_cents, period_ym, created_at)
    SELECT 'page-sale-' || i, 'curso', 100, '2026-01', '2026-01-01T00:00:00Z'::timestamptz FROM generate_series(1, 201) i`;
  const first = await listSales(1);
  const second = await listSales(2);
  assert.equal(first.length, 201);
  assert.equal(second.length, 1);
  assert.equal(new Set([...first.slice(0, 200), ...second].map((item) => item.id)).size, 201);
  const { listSubscribers, listOrders, paidOrdersTotal } = await import('@/lib/crm/queries');
  await sql`INSERT INTO subscribers (id, name, email, status, created_at)
    SELECT 'subscriber-' || i, 'Persona', 'subscriber-' || i || '@example.test', 'subscribed', '2026-02-01T00:00:00Z'::timestamptz
    FROM generate_series(1, 201) i`;
  await sql`INSERT INTO subscribers (id, name, email, status, created_at) VALUES ('subscriber-old', 'Anterior', 'old@example.test', 'unsubscribed', '2020-01-01T00:00:00Z')`;
  assert.equal((await listSubscribers(undefined, 'baja')).length, 1);
  assert.equal((await listSubscribers(undefined, 'activos', 1)).length, 201);
  assert.equal((await listSubscribers(undefined, 'activos', 2)).length, 1);
  await sql`INSERT INTO products (id, name, price_cents) VALUES ('phase-product', 'Producto', 100)`;
  await sql`INSERT INTO orders (id, product_id, amount_cents, status) SELECT 'order-' || i, 'phase-product', 100, 'pagado' FROM generate_series(1, 101) i`;
  assert.equal((await listOrders(1)).length, 101);
  assert.equal((await listOrders(2)).length, 1);
  assert.equal(await paidOrdersTotal(), 10100);
  await sql`INSERT INTO valux_people (id, name, email, role) VALUES ('phase-person', 'Alumno', 'phase@example.test', 'usuario')`;
  await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, plan_id)
    VALUES ('phase-sub', 'phase-person', 'activa', now() + interval '1 month', 'missing-plan')`;
  const course = { id: 'phase-course', price_cents: 100, teacher_id: '', plan_level: 1 };
  assert.equal(await canReadCourse('phase-person', course), false);
  const diagnostic = await sql.query(await readFile(path.join(process.cwd(), 'docs/diagnostico-integridad.sql'), 'utf8'));
  const missingPlans = diagnostic.find((row) => row.relacion === 'valux_subscriptions.plan_id');
  assert.equal(Number(missingPlans?.huerfanos), 1);
  await sql`UPDATE valux_subscriptions SET plan_id = NULL WHERE id = 'phase-sub'`;
  assert.equal(await canReadCourse('phase-person', course), true);
  await sql`UPDATE valux_subscriptions SET status = 'vencida', gateway_id = 'phase-gateway' WHERE id = 'phase-sub'`;
  const { setSubscriptionEnded } = await import('@/lib/valux/fulfill');
  await setSubscriptionEnded('phase-gateway', 'no_renueva');
  const [ended] = await sql`SELECT status FROM valux_subscriptions WHERE id = 'phase-sub'`;
  assert.equal(ended.status, 'vencida');
  await sql`INSERT INTO lms_courses (id, slug, title) VALUES ('phase-course', 'phase-course', 'Curso')`;
  await sql`INSERT INTO lms_lessons (id, course_id, slug, title) VALUES ('phase-lesson-1', 'phase-course', 'uno', 'Uno'), ('phase-lesson-2', 'phase-course', 'dos', 'Dos')`;
  await sql`INSERT INTO lms_progress (id, person_id, lesson_id, completed_at) VALUES
    ('phase-progress-1', 'a', 'phase-lesson-1', '2026-01-03T12:00:00Z'),
    ('phase-progress-2', 'a', 'phase-lesson-2', '2026-02-03T12:00:00Z'),
    ('phase-progress-3', 'b', 'phase-lesson-1', '2025-12-03T12:00:00Z'),
    ('phase-progress-4', 'b', 'phase-lesson-2', '2026-01-04T12:00:00Z'),
    ('phase-progress-5', 'c', 'phase-lesson-1', '2026-01-05T12:00:00Z'),
    ('phase-progress-6', 'c', 'phase-lesson-2', '2026-01-06T12:00:00Z')`;
  const { academyAnalytics } = await import('@/lib/valux/analytics');
  const analytics = await academyAnalytics({ from: '2026-01-01', to: '2026-01-31', courseId: 'phase-course' });
  assert.equal(analytics.started, 2);
  assert.equal(analytics.finished, 1);

  const { createBooking } = await import('@/lib/crm/actions');
  await sql`INSERT INTO operators (id, name) VALUES ('phase-op', 'Operador')`;
  await sql`INSERT INTO booking_events (id, name, duration_min) VALUES ('phase-event', 'Evento', 45)`;
  await sql`INSERT INTO services (id, name, duration_min, price_cents) VALUES ('phase-service', 'Servicio', 90, 0)`;
  const form = new FormData();
  for (const [key, value] of Object.entries({ title: 'Prueba', date: '2026-12-01', time: '10:00', operator_id: 'phase-op', event_id: 'phase-event', service_id: 'phase-service' })) form.set(key, value);
  const outcomes = await Promise.allSettled([createBooking(form), createBooking(form)]);
  assert.equal(outcomes.filter((outcome) => outcome.status === 'fulfilled').length, 1);
  const rows = await sql`SELECT service_id, extract(epoch FROM (ends_at - starts_at))::int AS duration FROM bookings WHERE operator_id = 'phase-op'`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].service_id, 'phase-service');
  assert.equal(rows[0].duration, 90 * 60);
  await sql`INSERT INTO contacts (id, name, email) VALUES ('booking-contact', 'Contacto', 'booking@example.test')`;
  form.set('time', '12:00');
  form.set('contact_id', 'booking-contact');
  await createBooking(form);
  const [notification] = await sql`SELECT notification_status FROM bookings WHERE contact_id = 'booking-contact'`;
  assert.equal(notification.notification_status, 'revision');
  const { saveStaff } = await import('@/lib/crm/staff-actions');
  const staff = new FormData();
  for (const [key, value] of Object.entries({ email: 'staff-phase@example.test', name: 'Miembro', role: 'contenido', password: 'test-password-long' })) staff.set(key, value);
  await sql`CREATE FUNCTION reject_staff_password() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'simulated failure'; END $$`;
  await sql`CREATE TRIGGER reject_staff_password BEFORE INSERT ON crm_admins FOR EACH ROW EXECUTE FUNCTION reject_staff_password()`;
  await assert.rejects(saveStaff(staff));
  const [staffCount] = await sql`SELECT count(*)::int AS count FROM crm_staff WHERE email = 'staff-phase@example.test'`;
  assert.equal(staffCount.count, 0);
  await sql`DROP TRIGGER reject_staff_password ON crm_admins`;
  await assert.rejects(saveStaff(staff), (error: unknown) => Boolean(error && typeof error === 'object' && 'digest' in error));
  const { passwordMatches } = await import('@/lib/crm/admins');
  assert.equal(await passwordMatches('staff-phase@example.test', 'test-password-long'), true);
  const { addAutomationStep, deleteAutomationStep, addBlock, deleteBlock, moveBlock } = await import('@/lib/crm/actions');
  await sql`INSERT INTO automations (id, name) VALUES ('edit-flow', 'Edición')`;
  const stepForms = Array.from({ length: 6 }, (_, index) => {
    const step = new FormData();
    step.set('id', 'edit-flow'); step.set('kind', 'email'); step.set('detail', `Paso ${index}`);
    return step;
  });
  await Promise.all(stepForms.map((step) => addAutomationStep(step)));
  let [flow] = await sql`SELECT steps FROM automations WHERE id = 'edit-flow'`;
  const steps = JSON.parse(String(flow.steps)) as { id: string }[];
  assert.equal(steps.length, 6);
  const removeStep = new FormData(); removeStep.set('id', 'edit-flow'); removeStep.set('step_id', steps[0].id);
  await Promise.all([deleteAutomationStep(removeStep), addAutomationStep(stepForms[0])]);
  [flow] = await sql`SELECT steps FROM automations WHERE id = 'edit-flow'`;
  assert.equal(JSON.parse(String(flow.steps)).length, 6);
  await sql`INSERT INTO sites (id, name, kind) VALUES ('edit-site', 'Sitio', 'landing')`;
  const blockForms = Array.from({ length: 6 }, (_, index) => {
    const block = new FormData(); block.set('site_id', 'edit-site'); block.set('type', 'text'); block.set('text', `Bloque ${index}`);
    return block;
  });
  await Promise.all(blockForms.map((block) => addBlock(block)));
  let [site] = await sql`SELECT blocks FROM sites WHERE id = 'edit-site'`;
  const blocks = JSON.parse(String(site.blocks)) as { id: string }[];
  assert.equal(blocks.length, 6);
  const move = new FormData(); move.set('site_id', 'edit-site'); move.set('block_id', blocks[1].id); move.set('direction', 'up');
  const remove = new FormData(); remove.set('site_id', 'edit-site'); remove.set('block_id', blocks[5].id);
  await Promise.all([moveBlock(move), deleteBlock(remove), addBlock(blockForms[0])]);
  [site] = await sql`SELECT blocks FROM sites WHERE id = 'edit-site'`;
  const edited = JSON.parse(String(site.blocks)) as { id: string }[];
  assert.equal(edited.length, 6);
  assert.equal(edited[0].id, blocks[1].id);
  assert.equal(edited.some((block) => block.id === blocks[5].id), false);
  const { alertTeam } = await import('@/lib/valux/alerts');
  const originalFetch = globalThis.fetch;
  process.env.RESEND_API_KEY = 'test';
  let mailCalls = 0;
  globalThis.fetch = async (input, init) => {
    if (!String(input).includes('api.resend.com')) return originalFetch(input, init);
    mailCalls += 1; return new Response('', { status: 400 });
  };
  try {
    assert.equal(await alertTeam('phase4-test', 'error simulado'), false);
    assert.equal(mailCalls, 1);
    assert.equal(await alertTeam('phase4-test', 'error simulado'), false);
    assert.equal(mailCalls, 1);
    const [alert] = await sql`SELECT value FROM crm_meta WHERE key = 'alert:phase4-test'`;
    const ageMinutes = (Date.now() - new Date(String(alert.value)).getTime()) / 60000;
    assert.ok(ageMinutes >= 54 && ageMinutes <= 56);
  } finally { globalThis.fetch = originalFetch; }
  Object.assign(globalThis, { React: await import('react') });
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: VentasPage } = await import('@/app/dashboard/(panel)/cursos/ventas/page');
  const salesPage = renderToStaticMarkup(await VentasPage({ searchParams: Promise.resolve({ pagina: '2' }) }));
  assert.match(salesPage, /Página 2: 1 venta/);
  assert.match(salesPage, /Anterior/);
  const { default: SchedulePage } = await import('@/app/dashboard/(panel)/citas/agenda/page');
  const schedulePage = renderToStaticMarkup(await SchedulePage({ searchParams: Promise.resolve({ month: '2026-12', day: '2026-12-01' }) }));
  assert.match(schedulePage, /Servicio · 90 min/);
  assert.match(schedulePage, /La invitación no se confirmó/);
  const { default: SubscribersPage } = await import('@/app/dashboard/(panel)/mensajes/suscriptores/page');
  const subscriberPage = renderToStaticMarkup(await SubscribersPage({ searchParams: Promise.resolve({ estado: 'baja' }) }));
  assert.match(subscriberPage, /old@example.test/);
  assert.doesNotMatch(subscriberPage, /subscriber-1@example.test/);
  const { default: StorePage } = await import('@/app/dashboard/(panel)/tienda/page');
  const storePage = renderToStaticMarkup(await StorePage({ searchParams: Promise.resolve({ pagina: '2' }) }));
  assert.match(storePage, /Página 2/);
  console.log('OK zona horaria, paginación, planes huérfanos y reservas concurrentes');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
