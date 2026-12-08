import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
import { erasedAccount, erasedAddress, getPerson, personSubscription } from '@/lib/valux/data';
import { stopSubscriptionRenewal } from '@/lib/valux/subscription-stop';

export class AccountError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function deleteOwnAccount(personId: string) {
  const person = await getPerson(personId);
  if (!person || !person.is_active || erasedAccount(person.email)) {
    throw new AccountError('Tu cuenta ya no está activa.', 403);
  }
  if (await staffRole(person.email)) {
    throw new AccountError('Las cuentas del equipo se administran en el panel.', 403);
  }

  const subscription = await personSubscription(personId);
  const gateway = subscription?.status === 'activa' ? subscription.gateway_id : '';
  if (gateway.startsWith('I-') || gateway.startsWith('sub_')) {
    try {
      await stopSubscriptionRenewal(gateway, true);
    } catch {
      throw new AccountError('No se pudo cancelar la suscripción. Inténtalo de nuevo antes de borrar la cuenta.', 502);
    }
  }

  const email = person.email.trim().toLowerCase();
  const erased = erasedAddress(person.id);
  const sql = await crm();
  await sql`
    UPDATE valux_subscriptions
    SET status = 'cancelada', current_period_end = LEAST(current_period_end, now())
    WHERE person_id = ${personId} AND status <> 'cancelada'
  `;
  await sql`DELETE FROM valux_applications WHERE lower(email) = ${email}`;
  await sql`DELETE FROM valux_newsletter WHERE lower(email) = ${email}`;
  await sql`DELETE FROM academia_logins WHERE lower(email) = ${email}`;
  await sql`DELETE FROM lms_lesson_notes WHERE person_id = ${personId}`;
  await sql`DELETE FROM lms_lesson_questions WHERE person_id = ${personId}`;
  await sql`DELETE FROM lms_assignment_submissions WHERE person_id = ${personId}`;
  await sql`UPDATE lms_course_reviews SET body = '' WHERE person_id = ${personId}`;
  await sql`
    UPDATE lms_course_certificates
    SET student_name = 'Cuenta eliminada', share_code = NULL
    WHERE person_id = ${personId}
  `;
  await sql`
    UPDATE valux_donations
    SET payer_email = NULL, payer_name = 'Cuenta eliminada'
    WHERE lower(payer_email) = ${email}
  `;
  await sql`
    UPDATE valux_intents
    SET buyer_email = ${erased}, buyer_name = 'Cuenta eliminada'
    WHERE lower(buyer_email) = ${email}
  `;
  await sql`
    UPDATE valux_transfers
    SET buyer_email = ${erased}, buyer_name = 'Cuenta eliminada', receipt_url = NULL
    WHERE lower(buyer_email) = ${email}
  `;
  const updated = await sql`
    UPDATE valux_people
    SET name = 'Cuenta eliminada',
        email = ${erased},
        phone = '',
        paypal_email = NULL,
        is_active = false,
        bio = '',
        niche = '',
        instagram_url = NULL,
        portfolio_url = NULL,
        photo_url = '',
        source = NULL,
        utm = NULL,
        consent_email = false,
        consent_whatsapp = false
    WHERE id = ${personId} AND is_active = true
    RETURNING id
  `;
  if (!updated.length) throw new AccountError('Tu cuenta ya no está activa.', 403);
}
