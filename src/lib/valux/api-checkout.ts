import { crm } from '@/lib/crm/db';
import { site } from '@/lib/site';
import { advanceStage, trackEvent } from './events';
import { grantAccess, type GrantKind } from './fulfill';
import { createStripeCheckout, stripeConfigured } from './stripe';
import { createTransfer, paymentOptions } from './transfers';

export function academiaBase() {
  return process.env.ACADEMIA_BASE_URL?.trim() || site.url;
}

export type ApiCheckoutResult =
  | { ok: true; status: number; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export async function startApiCheckout(input: {
  email: string;
  name: string;
  kind: GrantKind;
  itemId?: string | null;
  amountCents: number;
  months?: number;
  monthlyCents?: number;
  description: string;
  method?: string;
  couponCode?: string | null;
  bump?: { itemId: string; cents: number; title: string } | null;
  cancelPath: string;
  returnTo?: 'app' | 'web';
  enrolledBody?: Record<string, unknown>;
}): Promise<ApiCheckoutResult> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (!email.includes('@') || !name) return { ok: false, status: 400, error: 'Faltan nombre y correo.' };

  const bump = input.bump && input.bump.cents > 0 && input.kind !== 'suscripcion' ? input.bump : null;
  const total = input.amountCents + (bump?.cents || 0);
  const base = academiaBase();
  const appQuery = input.returnTo === 'web' ? '&web=1' : input.returnTo === 'app' ? '&app=1' : '';

  await trackEvent('checkout_started', {
    email,
    data: { kind: input.kind, item: input.itemId || null, cents: total, method: input.method || 'tarjeta' },
  });
  if (bump) await trackEvent('bump_accepted', { email, data: { item: bump.itemId, cents: bump.cents } });
  await advanceStage({ email }, 'checkout');

  if (total <= 0) {
    const granted = await grantAccess({
      kind: input.kind,
      itemId: input.itemId,
      email,
      name,
      amountCents: 0,
      months: input.months,
      monthlyCents: input.monthlyCents,
      couponCode: input.couponCode,
    });
    if (granted.path.endsWith('?error=cupon-agotado')) return { ok: false, status: 409, error: 'Ese cupón ya no tiene usos.' };
    return { ok: true, status: 200, body: input.enrolledBody || { status: 'enrolled' } };
  }

  const pay = await paymentOptions();
  const method = input.method === 'transferencia' && pay.transfer ? 'transferencia' : pay.card ? 'tarjeta' : pay.transfer ? 'transferencia' : null;
  if (!method) return { ok: false, status: 503, error: 'No hay métodos de pago configurados.' };

  if (method === 'transferencia') {
    try {
      const reference = await createTransfer({
        kind: input.kind,
        itemId: input.itemId,
        description: input.description,
        email,
        name,
        amountCents: total,
        months: input.months,
        bump,
        couponCode: input.couponCode,
      });
      return {
        ok: true,
        status: 200,
        body: {
          status: 'transfer',
          reference,
          transferUrl: `${base}/academia/transferencia/${encodeURIComponent(reference)}`,
        },
      };
    } catch (error) {
      console.error('[academia] transferencia:', error);
      return { ok: false, status: 502, error: 'No se pudo crear la transferencia.' };
    }
  }

  if (!stripeConfigured()) return { ok: false, status: 503, error: 'Stripe no está configurado.' };
  try {
    const recurring = input.kind === 'suscripcion';
    const checkout = await createStripeCheckout({
      amountCents: input.amountCents,
      extra: bump ? { description: bump.title, amountCents: bump.cents } : undefined,
      description: input.description,
      email,
      recurring,
      metadata: {
        kind: input.kind,
        item_id: input.itemId || '',
        buyer_name: name,
        buyer_email: email,
        months: String(input.months || 1),
        monthly_cents: String(input.monthlyCents || 0),
      },
      successUrl: `${base}/academia/stripe/retorno?session_id={CHECKOUT_SESSION_ID}${appQuery}`,
      cancelUrl: `${base}${input.cancelPath}${appQuery ? `${input.cancelPath.includes('?') ? '&' : '?'}${input.returnTo === 'web' ? 'web=1' : 'app=1'}` : ''}`,
    });
    const sql = await crm();
    await sql`
      INSERT INTO valux_intents (
        id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months, bump_item_id, bump_cents, coupon_code
      ) VALUES (
        ${crypto.randomUUID()}, ${checkout.id}, ${input.kind}, ${input.itemId || null},
        ${name}, ${email}, ${total}, ${input.months || 1},
        ${bump?.itemId || null}, ${bump?.cents || 0}, ${input.couponCode || null}
      )
    `;
    return { ok: true, status: 200, body: { status: 'checkout', checkoutUrl: checkout.url } };
  } catch (error) {
    console.error('[academia] stripe:', error);
    return { ok: false, status: 502, error: 'No se pudo iniciar el pago.' };
  }
}
