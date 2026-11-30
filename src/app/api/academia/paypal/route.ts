import { NextResponse } from 'next/server';
import { fulfillCrmOrder } from '@/lib/crm/order-payment';
import {
  fulfillPaypalOrder,
  fulfillPaypalSubscription,
  recordSubscriptionPayment,
} from '@/lib/valux/fulfill';
import { queueMissingSubscription, syncPaypalSubscription } from '@/lib/valux/subscription-sync';
import { crm } from '@/lib/crm/db';
import { readPaypalSubscription, verifyPaypalEvent } from '@/lib/valux/paypal';
import { usdToHnlCents } from '@/lib/valux/money';

export const runtime = 'nodejs';

type PaypalEvent = {
  event_type?: string;
  resource?: { id?: string; billing_agreement_id?: string; amount?: { total?: string } };
};

// Webhook de PayPal: captura órdenes aprobadas y lleva las renovaciones.
export async function POST(request: Request) {
  let event: PaypalEvent;
  try {
    event = (await request.json()) as PaypalEvent;
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }
  if (!(await verifyPaypalEvent(request.headers, event))) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 400 });
  }
  const resource = event.resource || {};
  const id = resource.id || '';

  try {
    switch (event.event_type) {
      case 'CHECKOUT.ORDER.APPROVED':
        if (!(await fulfillPaypalOrder(id))) {
          const order = await fulfillCrmOrder(id, 'paypal');
          if (order.matched && !order.paid) throw new Error('El pago del pedido no coincide con PayPal');
        }
        break;
      case 'BILLING.SUBSCRIPTION.ACTIVATED':
        await fulfillPaypalSubscription(id);
        await syncPaypalSubscription(id);
        break;
      case 'PAYMENT.SALE.COMPLETED': {
        const subscriptionId = resource.billing_agreement_id || '';
        if (!subscriptionId) break;
        const subscription = await readPaypalSubscription(subscriptionId).catch(() => null);
        const known = await recordSubscriptionPayment({
          gatewayId: subscriptionId,
          paymentId: id,
          amountCents: usdToHnlCents(Math.round(Number(resource.amount?.total || 0) * 100)),
          periodEnd: subscription?.periodEnd ?? null,
        });
        // Primer cobro antes de que el alumno vuelva: se da de alta desde el intento.
        if (!known) await fulfillPaypalSubscription(subscriptionId);
        break;
      }
      case 'BILLING.SUBSCRIPTION.CANCELLED':
      case 'BILLING.SUBSCRIPTION.SUSPENDED':
      case 'BILLING.SUBSCRIPTION.EXPIRED':
      case 'BILLING.SUBSCRIPTION.UPDATED':
        if (id) {
          const sql = await crm();
          const [known] = await sql`SELECT 1 FROM valux_subscriptions WHERE gateway_id = ${id}`;
          if (!known) {
            const [intent] = await sql`SELECT 1 FROM valux_intents WHERE paypal_order_id = ${id} AND kind = 'suscripcion'`;
            if (intent) { await queueMissingSubscription('paypal', id); break; }
          }
        }
        await syncPaypalSubscription(id);
        break;
    }
  } catch (error) {
    const { alertTeam } = await import('@/lib/valux/alerts');
    await alertTeam(`webhook de PayPal (${event.event_type})`, error);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
