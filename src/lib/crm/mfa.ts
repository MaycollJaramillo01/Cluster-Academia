import { crm } from './db';
import { newTotpSecret, verifyTotp } from './totp';

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

type MfaRow = { secret: string | null; pending: string | null; last_step: unknown; fails: unknown; locked_until: string | null };

async function row(email: string) {
  const sql = await crm();
  const rows = await sql`SELECT secret, pending, last_step, fails, locked_until FROM crm_mfa WHERE email = ${email}`;
  return rows[0] as MfaRow | undefined;
}

export async function mfaEnrolled(email: string) {
  return Boolean((await row(email))?.secret);
}

// Alta: el secreto queda "pendiente" hasta que la persona escribe un código válido con él.
export async function pendingSecret(email: string) {
  const current = await row(email);
  if (current?.secret) return '';
  if (current?.pending) return current.pending;
  const secret = newTotpSecret();
  const sql = await crm();
  await sql`
    INSERT INTO crm_mfa (email, pending) VALUES (${email}, ${secret})
    ON CONFLICT (email) DO UPDATE SET pending = COALESCE(crm_mfa.pending, EXCLUDED.pending)
  `;
  return (await row(email))?.pending || secret;
}

// 5 códigos malos bloquean 15 minutos. Un código ya usado no se acepta otra vez.
export async function checkMfa(email: string, code: string): Promise<'ok' | 'bad' | 'locked'> {
  const current = await row(email);
  if (!current) return 'bad';
  if (current.locked_until && new Date(current.locked_until).getTime() > Date.now()) return 'locked';
  const secret = current.secret || current.pending;
  if (!secret) return 'bad';
  const step = verifyTotp(secret, code.replace(/\s/g, ''), Number(current.last_step) || 0);
  const sql = await crm();
  if (step === null) {
    const [updated] = await sql`
      UPDATE crm_mfa SET
        fails = CASE WHEN fails + 1 >= ${MAX_FAILS} THEN 0 ELSE fails + 1 END,
        locked_until = CASE WHEN fails + 1 >= ${MAX_FAILS}
          THEN now() + ${`${LOCK_MINUTES} minutes`}::interval ELSE locked_until END
      WHERE email = ${email} AND (locked_until IS NULL OR locked_until <= now())
        AND COALESCE(secret, pending) = ${secret}
      RETURNING locked_until
    `;
    if (!updated) {
      const latest = await row(email);
      return latest?.locked_until && new Date(latest.locked_until).getTime() > Date.now() ? 'locked' : 'bad';
    }
    return updated.locked_until && new Date(String(updated.locked_until)).getTime() > Date.now() ? 'locked' : 'bad';
  }
  // Paso guardado con condición: dos envíos simultáneos del mismo código no entran los dos.
  const claimed = await sql`
    UPDATE crm_mfa SET
      secret = COALESCE(secret, pending), pending = NULL, last_step = ${step}, fails = 0, locked_until = NULL
    WHERE email = ${email} AND last_step < ${step}
      AND (locked_until IS NULL OR locked_until <= now()) AND COALESCE(secret, pending) = ${secret}
    RETURNING email
  `;
  return claimed.length ? 'ok' : 'bad';
}

export async function resetMfa(email: string) {
  const sql = await crm();
  await sql`DELETE FROM crm_mfa WHERE email = ${email.trim().toLowerCase()}`;
}
