import assert from 'node:assert/strict';
import { mock } from 'node:test';

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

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

  // Correos simulados: los rechazados devuelven 422 y los caídos, 503.
  const mails: string[] = [];
  let down = false;
  let duringCancel: (() => Promise<unknown>) | null = null;
  const network = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('api.resend.com')) {
      const to = String(JSON.parse(String(init?.body)).to);
      if (down) return new Response('{}', { status: 503 });
      if (to.startsWith('rechazado')) return new Response('{}', { status: 422 });
      mails.push(to);
      return new Response('{}');
    }
    if (url === 'https://api.stripe.com/v1/subscriptions/sub_avisos') {
      await duringCancel?.();
      return Response.json({ status: 'active', cancel_at_period_end: true, current_period_end: Math.floor(Date.now() / 1000) + 86400 });
    }
    return network(input, init);
  }) as typeof fetch;

  const { listFormNames, overview } = await import('@/lib/crm/queries');
  const { courseStudentProgress } = await import('@/lib/crm/course-reports');
  const { listTransfers } = await import('@/lib/valux/transfers');
  const { retryAcademiaMail } = await import('@/lib/valux/mail-queue');
  const { cancelMySubscription, createPerson, reviewPost, setApplicationStatus } = await import('@/lib/valux/actions');
  const { todayStamp } = await import('@/lib/careers/crm');
  const { ACADEMIA_COOKIE, academiaCookieValue } = await import('@/lib/valux/session');
  const { SESSION_COOKIE, issueSession } = await import('@/lib/crm/session');

  // 1. El mes de las citas es el de Honduras, sin canceladas; el embudo abierto excluye lo ganado y lo perdido.
  await sql`
    WITH month AS (
      SELECT date_trunc('month', now() AT TIME ZONE 'America/Tegucigalpa') AS start
    ), cases (id, at, status) AS (
      SELECT 'mes-inicio', start + interval '1 minute', 'confirmada' FROM month
      UNION ALL SELECT 'mes-fin', start + interval '1 month' - interval '1 minute', 'confirmada' FROM month
      UNION ALL SELECT 'mes-cancelada', start + interval '1 day', 'cancelada' FROM month
      UNION ALL SELECT 'mes-anterior', start - interval '1 minute', 'confirmada' FROM month
      UNION ALL SELECT 'mes-siguiente', start + interval '1 month' + interval '1 minute', 'confirmada' FROM month
    )
    INSERT INTO bookings (id, title, starts_at, ends_at, status)
    SELECT id, 'Cita', at AT TIME ZONE 'America/Tegucigalpa', (at + interval '30 seconds') AT TIME ZONE 'America/Tegucigalpa', status FROM cases
  `;
  await sql`INSERT INTO contacts (id, name, email) VALUES ('embudo', 'Prueba', 'embudo@example.test')`;
  await sql`INSERT INTO opportunities (id, contact_id, title, stage, value_cents) VALUES
    ('abierta', 'embudo', 'A', 'propuesta', 100), ('ganada', 'embudo', 'B', 'ganado', 1000), ('perdida', 'embudo', 'C', 'perdido', 10000)`;
  const summary = await overview();
  assert.equal(summary.bookings, 2);
  assert.equal(summary.pipeline, 100);
  console.log('OK citas del mes en hora de Honduras y embudo abierto');

  // 2. Las fechas del reporte y el día de Postulaciones son los de Honduras.
  await sql`INSERT INTO lms_courses (id, slug, title, published) VALUES ('reporte', 'reporte', 'Reporte', true)`;
  await sql`INSERT INTO lms_lessons (id, course_id, slug, title) VALUES ('reporte-clase', 'reporte', 'clase', 'Clase')`;
  await sql`INSERT INTO valux_people (id, name, email) VALUES ('reporte-alumno', 'Alumno', 'reporte@example.test')`;
  await sql`INSERT INTO lms_enrollments (id, course_id, person_id, created_at) VALUES ('reporte-matricula', 'reporte', 'reporte-alumno', '2026-01-02T03:00:00Z')`;
  await sql`INSERT INTO lms_progress (id, lesson_id, person_id, completed_at) VALUES ('reporte-avance', 'reporte-clase', 'reporte-alumno', '2026-02-01T05:30:00Z')`;
  const [progress] = await courseStudentProgress('reporte');
  assert.equal(progress.enrolled, '2026-01-01');
  assert.equal(progress.last_completion, '2026-01-31');
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-02T03:00:00Z') });
  assert.equal(todayStamp(), '2026-01-01');
  mock.timers.reset();
  console.log('OK fechas del reporte y de Postulaciones en hora de Honduras');

  // 3. Los límites no esconden trabajo pendiente ni formularios antiguos.
  await sql`INSERT INTO valux_transfers (id, reference, kind, buyer_name, buyer_email, amount_cents, status, expires_at)
    SELECT s || n, upper(s || n), 'curso', 'Prueba', 'transferencia@example.test', 100, s, now() + interval '1 day'
    FROM unnest(ARRAY['pendiente', 'aprobando', 'rechazada']) s, generate_series(1, 205) n`;
  assert.equal((await listTransfers('pendiente')).length, 205);
  assert.equal((await listTransfers('aprobando')).length, 205);
  assert.equal((await listTransfers('rechazada')).length, 200);
  assert.equal((await listTransfers()).length, 200);
  await sql`INSERT INTO form_submits (id, form_name, name, email, created_at)
    SELECT 'envio' || n, CASE WHEN n = 0 THEN 'antiguo' ELSE 'reciente' END, 'Prueba', 'envio@example.test',
      now() - CASE WHEN n = 0 THEN interval '1 year' ELSE interval '1 day' END
    FROM generate_series(0, 201) n`;
  assert.deepEqual(await listFormNames(), ['reciente', 'antiguo']);
  console.log('OK transferencias pendientes completas y filtro con todos los formularios');

  // 4. Cincuenta destinatarios rechazados no bloquean un correo posterior.
  await sql`INSERT INTO academia_mail_queue (id, email, subject, body, created_at, next_attempt)
    SELECT 'rechazado' || n, 'rechazado' || n || '@example.test', 'Prueba', 'Prueba', now() - interval '1 day', now() - interval '1 minute'
    FROM generate_series(1, 50) n`;
  await sql`INSERT INTO academia_mail_queue (id, email, subject, body) VALUES ('posterior', 'posterior@example.test', 'Prueba', 'Prueba')`;
  assert.deepEqual(await retryAcademiaMail(), { pending: 50, sent: 0 });
  // Pasan los cinco minutos y los rechazados vuelven a tener turno.
  await sql`UPDATE academia_mail_queue SET next_attempt = now() WHERE id LIKE 'rechazado%'`;
  assert.equal((await retryAcademiaMail()).sent, 1);
  assert.deepEqual(mails, ['posterior@example.test']);
  await sql`DELETE FROM academia_mail_queue`;
  console.log('OK la cola de correo rota aunque haya rechazos permanentes');

  // 5. Dos publicaciones simultáneas de una nota avisan una vez a cada suscriptor.
  await sql`INSERT INTO crm_staff (email, name, role) VALUES ('contenido-avisos@example.test', 'Contenido', 'contenido')`;
  cookies.set(SESSION_COOKIE, issueSession('contenido-avisos@example.test', 'Contenido', 'contenido'));
  await sql`INSERT INTO valux_posts (id, slug, title, status) VALUES ('nota', 'nota', 'Nota', 'pendiente')`;
  await sql`INSERT INTO valux_newsletter (id, email) VALUES ('lector', 'lector@example.test')`;
  mails.length = 0;
  await Promise.all([1, 2].map(() => reviewPost(form({ id: 'nota', status: 'publicado' }))));
  await reviewPost(form({ id: 'nota', status: 'publicado' }));
  assert.deepEqual(mails, ['lector@example.test']);
  assert.ok((await sql`SELECT published_at FROM valux_posts WHERE id = 'nota'`)[0].published_at);
  console.log('OK aviso único al publicar una nota');

  // 6. Una ficha se acepta una vez: guardar sus notas no repite el correo ni cambia otra vez el rol.
  await sql`INSERT INTO valux_applications (id, email, full_name, status) VALUES ('ficha', 'ficha@example.test', 'Ficha', 'nueva')`;
  down = true;
  await Promise.all([1, 2].map(() => setApplicationStatus(form({ id: 'ficha', status: 'aceptada' }))));
  down = false;
  const queued = await sql`SELECT sent_at FROM academia_mail_queue WHERE email = 'ficha@example.test'`;
  assert.equal(queued.length, 1, 'El correo debe quedar en la cola una sola vez');
  assert.equal(queued[0].sent_at, null);
  const role = async () => (await sql`SELECT role FROM valux_people WHERE email = 'ficha@example.test'`)[0].role;
  assert.equal(await role(), 'asociado');
  await sql`UPDATE valux_people SET role = 'profesor' WHERE email = 'ficha@example.test'`;
  await setApplicationStatus(form({ id: 'ficha', status: 'aceptada', notes: 'Nota nueva' }));
  assert.equal(await role(), 'profesor');
  assert.equal((await sql`SELECT notes FROM valux_applications WHERE id = 'ficha'`)[0].notes, 'Nota nueva');
  assert.equal((await sql`SELECT id FROM academia_mail_queue WHERE email = 'ficha@example.test'`).length, 1);
  console.log('OK ficha aceptada una sola vez y correo recuperable');

  // 7. Volver a dar de alta a una persona no borra los campos que llegan vacíos.
  await sql`UPDATE valux_people SET paypal_email = 'cobros@example.test', bio = 'Biografía', niche = 'Ventas' WHERE email = 'ficha@example.test'`;
  await createPerson(form({ name: 'Ficha', email: 'ficha@example.test', role: 'profesor', niche: 'Diseño' }));
  const [person] = await sql`SELECT paypal_email, bio, niche, role FROM valux_people WHERE email = 'ficha@example.test'`;
  assert.deepEqual(person, { paypal_email: 'cobros@example.test', bio: 'Biografía', niche: 'Diseño', role: 'profesor' });
  console.log('OK el alta repetida conserva los datos guardados');

  // 8. Si el equipo corta la membresía mientras el alumno cancela, el acceso no vuelve.
  await sql`INSERT INTO valux_people (id, name, email) VALUES ('baja', 'Baja', 'baja@example.test')`;
  await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, gateway_id)
    VALUES ('baja-membresia', 'baja', 'activa', now() + interval '10 days', 'sub_avisos')`;
  cookies.set(ACADEMIA_COOKIE, academiaCookieValue('baja'));
  duringCancel = () => sql`UPDATE valux_subscriptions SET status = 'cancelada' WHERE id = 'baja-membresia'`;
  await assert.rejects(cancelMySubscription(), (error: unknown) =>
    String((error as { digest?: string }).digest).includes('/academia/suscripcion?cancelada=1'));
  assert.equal((await sql`SELECT status FROM valux_subscriptions WHERE id = 'baja-membresia'`)[0].status, 'cancelada');
  console.log('OK la baja del alumno no reabre una membresía cancelada');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
