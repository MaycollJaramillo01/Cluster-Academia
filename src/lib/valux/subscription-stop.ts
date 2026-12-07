import { crm } from '@/lib/crm/db';
import { personSubscription } from './data';
import { subscriptionCanceled } from './fulfill';
import { cancelPaypalSubscription, paypalConfigured, readPaypalSubscription } from './paypal';
import { cancelStripeSubscription, stripeConfigured } from './stripe';

export async function stopSubscriptionRenewal(gatewayId: string, immediately: boolean) {
  if (!gatewayId) return;
  if (gatewayId.startsWith('I-')) {
    if (!paypalConfigured()) throw new Error('PayPal no está configurado');
    const subscription = await readPaypalSubscription(gatewayId);
    if (!['CANCELLED', 'EXPIRED'].includes(subscription.status)) await cancelPaypalSubscription(gatewayId);
  } else if (gatewayId.startsWith('sub_')) {
    if (!stripeConfigured()) throw new Error('Stripe no está configurado');
    await cancelStripeSubscription(gatewayId, !immediately);
  } else {
    throw new Error('Pasarela de suscripción desconocida');
  }
}

// El alumno deja de renovar y conserva el periodo ya pagado.
export async function cancelOwnSubscription(personId: string): Promise<'absent' | 'gateway' | 'ok'> {
  const current = await personSubscription(personId);
  if (!current || current.status !== 'activa') return 'absent';
  try {
    await stopSubscriptionRenewal(current.gateway_id, false);
  } catch {
    return 'gateway';
  }
  const sql = await crm();
  const changed = await sql`UPDATE valux_subscriptions SET status = 'no_renueva' WHERE id = ${current.id} AND status = 'activa' RETURNING id`;
  if (changed.length) await subscriptionCanceled(current.id, personId, 'alumno');
  return 'ok';
}
