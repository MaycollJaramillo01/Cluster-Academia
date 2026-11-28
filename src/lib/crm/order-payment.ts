import { crm } from './db';
import { paypalOrderPaid } from '@/lib/valux/paypal';
import { readStripeCheckout } from '@/lib/valux/stripe';

export async function fulfillCrmOrder(gatewayId: string, gateway: 'stripe' | 'paypal') {
  const sql = await crm();
  const orders = await sql`SELECT id, amount_cents FROM orders WHERE gateway_id = ${gatewayId} LIMIT 2`;
  if (!orders.length) return { matched: false, paid: false, confirmed: false };
  if (orders.length !== 1) throw new Error('La referencia de pago está vinculada a varios pedidos');
  const order = orders[0];

  const expected = Number(order.amount_cents);
  const payment = gateway === 'stripe'
    ? await readStripeCheckout(gatewayId)
    : await paypalOrderPaid(gatewayId, expected);
  if (!payment.paid || payment.currency !== 'USD' || payment.amountCents !== expected) {
    return { matched: true, paid: false, confirmed: payment.paid };
  }
  const updated = await sql`
    UPDATE orders SET status = 'pagado'
    WHERE id = ${order.id} AND gateway_id = ${gatewayId} AND amount_cents = ${expected}
    RETURNING id
  `;
  if (!updated.length) throw new Error('El pedido cambió durante la confirmación del pago');
  return { matched: true, paid: true, confirmed: true };
}
