import assert from 'node:assert/strict';

// AC-306: recuperación de colas con Resend simulado. Completa check-delivery-queues y check-lms-security con la
// cola de correo de la academia, las campañas y las tandas de seguimientos ante rechazo, caída y respuesta perdida.
/* eslint-disable @typescript-eslint/no-require-imports */
async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa npm run test:lms para aislar los datos');
  const { crm } = require('@/lib/crm/db') as typeof import('@/lib/crm/db');
  const sql = await crm();
  require('next/headers').headers = async () => new Headers({ host: 'localhost:3000' });
  require('next/cache').revalidatePath = () => {};
  process.env.RESEND_API_KEY = 'test';
  process.env.ALERT_EMAIL = 'alertas@example.test';

  // Resend simulado: guarda un mensaje por llave de idempotencia, como el real. Puede estar caído (503),
  // rechazar un destinatario (422) o aceptar y perder las próximas respuestas.
  const rejected = new Set<string>();
  const accepted = new Map<string, string>();
  let down = false;
  let cut = 0;
  let calls: { to: string; key: string | null }[] = [];
  const network = globalThis.fetch;
  globalThis.fetch = (async (url, init) => {
    if (!String(url).includes('api.resend.com')) return network(url, init);
    const to = String(JSON.parse(String(init?.body)).to);
    const key = new Headers(init?.headers).get('idempotency-key');
    calls.push({ to, key });
    if (down) return Response.json({ name: 'internal_server_error' }, { status: 503 });
    if (rejected.has(to)) return Response.json({ name: 'validation_error' }, { status: 422 });
    accepted.set(key ?? crypto.randomUUID(), to);
    if (cut > 0) {
      cut -= 1;
      throw new Error('Respuesta perdida');
    }
    return Response.json({ id: 'mensaje' });
  }) as typeof fetch;

  const { sendQueuedAcademiaMail, retryAcademiaMail } = await import('@/lib/valux/mail-queue');
  const { processCampaignSends } = await import('@/lib/crm/campaigns');
  const { sendExpiringMemberships, sendPaymentFailed } = await import('@/lib/valux/followups');
  const queue = (id: string, email: string) => sql`INSERT INTO academia_mail_queue (id, email, subject, body) VALUES (${id}, ${email}, 'Acceso', 'Tu acceso')`;
  const queued = async (id: string) => (await sql`SELECT sent_at, next_attempt > now() AS waiting FROM academia_mail_queue WHERE id = ${id}`)[0];

  // 1. Correo de la academia: dos ejecutores sobre la misma fila y dos pasadas del cron envían una vez cada fila.
  await queue('mail-parallel', 'parallel@example.test');
  const both = await Promise.all([sendQueuedAcademiaMail('mail-parallel'), sendQueuedAcademiaMail('mail-parallel')]);
  assert.deepEqual(both.sort(), [false, true]);
  assert.equal(calls.length, 1);
  await queue('mail-cron-a', 'cron-a@example.test');
  await queue('mail-cron-b', 'cron-b@example.test');
  calls = [];
  const passes = await Promise.all([retryAcademiaMail(), retryAcademiaMail()]);
  assert.equal(passes[0].sent + passes[1].sent, 2);
  assert.equal(calls.length, 2);

  // 2. Proceso caído después de reservar: la fila espera a que venza la reserva y sale una vez.
  await sql`INSERT INTO academia_mail_queue (id, email, subject, body, locked_until)
    VALUES ('mail-crashed', 'crashed@example.test', 'Acceso', 'Tu acceso', now() + interval '5 minutes')`;
  calls = [];
  assert.deepEqual(await retryAcademiaMail(), { pending: 0, sent: 0 });
  await sql`UPDATE academia_mail_queue SET locked_until = now() - interval '1 second' WHERE id = 'mail-crashed'`;
  assert.deepEqual(await retryAcademiaMail(), { pending: 1, sent: 1 });
  assert.equal(calls.length, 1);

  // 3. Resend acepta y la respuesta se pierde en los tres intentos: la fila queda pendiente y el reintento
  // usa la misma llave, así que Resend guarda un solo mensaje.
  await queue('mail-cut', 'cut@example.test');
  calls = [];
  cut = 3;
  assert.equal(await sendQueuedAcademiaMail('mail-cut'), false);
  assert.equal((await queued('mail-cut')).waiting, true);
  await sql`UPDATE academia_mail_queue SET next_attempt = now() WHERE id = 'mail-cut'`;
  assert.equal(await sendQueuedAcademiaMail('mail-cut'), true);
  assert.equal(calls.length, 4);
  assert.equal(new Set(calls.map((call) => call.key)).size, 1);
  assert.equal([...accepted.values()].filter((to) => to === 'cut@example.test').length, 1);

  // 4. Comportamiento vigente (observación 3 del inventario de colas): un rechazo confirmado queda pendiente
  // como una respuesta perdida y el cron lo repite cada 5 minutos, sin estado de revisión.
  rejected.add('rejected@example.test');
  await queue('mail-rejected', 'rejected@example.test');
  calls = [];
  assert.equal(await sendQueuedAcademiaMail('mail-rejected'), false);
  assert.equal(calls.length, 1);
  const rejectedMail = await queued('mail-rejected');
  assert.equal(rejectedMail.sent_at, null);
  assert.equal(rejectedMail.waiting, true);
  console.log('OK cola de correo: dos ejecutores, reserva vencida, respuesta perdida y rechazo');

  // 5. Campañas, comportamiento vigente: respuesta perdida y rechazo terminan igual, en revisión manual.
  await sql`INSERT INTO campaigns (id, name, channel, kind, status, body) VALUES ('recovery-campaign', 'Prueba', 'email', 'regular', 'enviada', 'Hola')`;
  await sql`INSERT INTO subscribers (id, name, email) VALUES ('recovery-cut', 'Cortada', 'campaign-cut@example.test'), ('recovery-rejected', 'Rechazada', 'rejected@example.test')`;
  await sql`INSERT INTO campaign_sends (id, campaign_id, channel, recipient) VALUES
    ('send-cut', 'recovery-campaign', 'email', 'campaign-cut@example.test'), ('send-rejected', 'recovery-campaign', 'email', 'rejected@example.test')`;
  calls = [];
  cut = 1;
  assert.deepEqual(await processCampaignSends(10, 'recovery-campaign'), { sent: 0, failed: 2, skipped: 0 });
  assert.equal(calls.length, 2);
  assert.deepEqual((await sql`SELECT status FROM campaign_sends WHERE campaign_id = 'recovery-campaign' ORDER BY id`).map((row) => row.status), ['revision', 'revision']);
  console.log('OK campañas: rechazo y respuesta perdida pasan a revisión');

  // 6. Seguimientos: con Resend caído la tanda se corta y libera la reserva; nada queda como enviado.
  await sql`INSERT INTO valux_people (id, name, email) VALUES ('follow-ok', 'Uno', 'follow-ok@example.test'), ('follow-rejected', 'Dos', 'rejected@example.test')`;
  await sql`INSERT INTO valux_subscriptions (id, person_id, status, current_period_end, plan_id) VALUES
    ('follow-sub-ok', 'follow-ok', 'no_renueva', now() + interval '2 days', 'pro'),
    ('follow-sub-rejected', 'follow-rejected', 'no_renueva', now() + interval '2 days', 'pro')`;
  const notices = () => sql`SELECT email, delivered FROM academia_followups WHERE kind = 'vence' ORDER BY email`;
  calls = [];
  down = true;
  await assert.rejects(sendExpiringMemberships(), /se reintentará/);
  down = false;
  assert.equal(calls.length, 3);
  assert.equal((await notices()).length, 0);
  // Un destinatario rechazado ya no frena la tanda: el otro recibe su aviso y el equipo una alerta.
  calls = [];
  assert.equal(await sendExpiringMemberships(), 1);
  assert.deepEqual((await notices()).map((row) => [row.email, row.delivered]), [['follow-ok@example.test', true]]);
  assert.equal(calls.filter((call) => call.to === 'rejected@example.test').length, 1);
  assert.equal((await sql`SELECT 1 FROM crm_meta WHERE key = 'alert:correo de seguimiento rechazado'`).length, 1);
  assert.equal(calls.filter((call) => call.to === 'alertas@example.test').length, 1);
  // La pasada siguiente solo repite el rechazado, sin duplicar el aviso entregado ni la alerta de esa hora.
  calls = [];
  assert.equal(await sendExpiringMemberships(), 0);
  assert.deepEqual(calls.map((call) => call.to), ['rejected@example.test']);
  // El aviso de cobro fallido del webhook sigue fallando para que Stripe reintente.
  await assert.rejects(sendPaymentFailed({ invoiceId: 'in_recovery', email: 'rejected@example.test', amountCents: 800, payUrl: '' }), /rechazó/);
  console.log('OK seguimientos: una caída corta la tanda y un rechazo no frena a los demás');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
