import { crm } from '@/lib/crm/db';
import { normalizeApplication } from './crm';
import { notifyApplication } from './email';
import type { Application } from './types';

export async function processApplicationNotifications(limit = 20, applicationId = '') {
  const sql = await crm();
  await sql`UPDATE careers_notification_jobs SET status = 'revision', claim_token = NULL, locked_until = NULL, updated_at = now()
    WHERE status = 'enviando' AND locked_until < now()`;
  const result = { sent: 0, review: 0 };
  for (let index = 0; index < limit; index += 1) {
    const token = crypto.randomUUID();
    const rows = await sql`
      UPDATE careers_notification_jobs SET status = 'enviando', claim_token = ${token},
        locked_until = now() + interval '5 minutes', updated_at = now()
      WHERE application_id = (
        SELECT application_id FROM careers_notification_jobs
        WHERE status = 'pendiente' AND (${applicationId} = '' OR application_id = ${applicationId})
        ORDER BY created_at, application_id LIMIT 1 FOR UPDATE SKIP LOCKED
      ) RETURNING application_id, webhook_delivered_at, email_delivered_at
    `;
    const id = String(rows[0]?.application_id || '');
    if (!id) break;
    let ok = false;
    try {
      const [row] = await sql`SELECT data FROM careers_applications WHERE id = ${id}`;
      const application = normalizeApplication((row as { data?: Application } | undefined)?.data);
      if (application) ok = await notifyApplication(application, {
        webhook: Boolean(rows[0]?.webhook_delivered_at), email: Boolean(rows[0]?.email_delivered_at),
      }, async (channel) => {
        const updated = channel === 'webhook'
          ? await sql`UPDATE careers_notification_jobs SET webhook_delivered_at = now() WHERE application_id = ${id} AND status = 'enviando' AND claim_token = ${token} AND locked_until > now() RETURNING application_id`
          : await sql`UPDATE careers_notification_jobs SET email_delivered_at = now() WHERE application_id = ${id} AND status = 'enviando' AND claim_token = ${token} AND locked_until > now() RETURNING application_id`;
        if (!updated.length) throw new Error('La reserva del aviso venció');
      });
    } catch (error) {
      console.error('[careers] aviso de postulación no confirmado:', error);
    }
    await sql`UPDATE careers_notification_jobs SET status = ${ok ? 'enviado' : 'revision'},
      claim_token = NULL, locked_until = NULL, updated_at = now()
      WHERE application_id = ${id} AND status = 'enviando' AND claim_token = ${token}`;
    if (ok) result.sent += 1;
    else result.review += 1;
  }
  return result;
}
