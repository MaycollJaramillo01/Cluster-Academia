import { crm } from '@/lib/crm/db';
import { readStripeSubscription } from './stripe';
import { readPaypalSubscription } from './paypal';
import { subscriptionCanceled } from './fulfill';

// Un webhook es un aviso, no necesariamente el último estado. La reserva evita que
// dos lecturas simultáneas de Stripe se escriban en orden inverso.
type SubscriptionTarget = 'activa' | 'no_renueva' | 'vencida' | null;

async function syncSubscription(gatewayId: string, readTarget: () => Promise<SubscriptionTarget>) {
  if (!gatewayId) return;
  const sql = await crm();
  const token = crypto.randomUUID();
  const claimed = await sql`
    UPDATE valux_subscriptions SET sync_token = ${token}, sync_locked_until = now() + interval '5 minutes'
    WHERE gateway_id = ${gatewayId} AND status <> 'cancelada'
      AND (sync_locked_until IS NULL OR sync_locked_until < now())
    RETURNING id
  `;
  if (!claimed.length) {
    const [known] = await sql`SELECT status FROM valux_subscriptions WHERE gateway_id = ${gatewayId}`;
    if (known && known.status !== 'cancelada') throw new Error('Suscripción en sincronización; reintentar');
    return;
  }
  try {
    const target = await readTarget();
    const rows = await sql`
      UPDATE valux_subscriptions SET
        status = CASE WHEN status = 'cancelada' OR ${target}::text IS NULL THEN status
          WHEN ${target} IN ('activa', 'no_renueva') AND current_period_end <= now() THEN 'vencida' ELSE ${target} END,
        sync_token = NULL, sync_locked_until = NULL
      WHERE gateway_id = ${gatewayId} AND sync_token = ${token} AND sync_locked_until > now()
      RETURNING id, person_id, status
    `;
    if (!rows.length) throw new Error('La reserva de sincronización venció');
    const row = rows[0] as { id: string; person_id: string; status: string };
    if (row.status === 'no_renueva' || row.status === 'vencida') await subscriptionCanceled(row.id, row.person_id, row.status);
  } catch (error) {
    await sql`UPDATE valux_subscriptions SET sync_token = NULL, sync_locked_until = NULL WHERE gateway_id = ${gatewayId} AND sync_token = ${token}`;
    throw error;
  }
}

export async function syncStripeSubscription(gatewayId: string) {
  return syncSubscription(gatewayId, async () => {
    const remote = await readStripeSubscription(gatewayId);
    if (remote.status === 'canceled' || remote.status === 'incomplete_expired') return 'vencida';
    if ((remote.status === 'active' || remote.status === 'trialing') && remote.cancelAtPeriodEnd !== null) {
      return remote.cancelAtPeriodEnd ? 'no_renueva' : 'activa';
    }
    return null;
  });
}

export async function syncPaypalSubscription(gatewayId: string) {
  return syncSubscription(gatewayId, async () => {
    const remote = await readPaypalSubscription(gatewayId);
    if (remote.status === 'ACTIVE') return 'activa';
    if (remote.status === 'SUSPENDED' || remote.status === 'CANCELLED') return 'no_renueva';
    if (remote.status === 'EXPIRED') return 'vencida';
    return null;
  });
}
