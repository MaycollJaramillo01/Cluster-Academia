import { createHmac, timingSafeEqual } from 'crypto';
import { CURRENCY } from './money';
import { paypalConfigured } from './paypal';

export function stripeConfigured() {
  const key = process.env.STRIPE_SECRET_KEY?.trim() || '';
  return Boolean(key) && (process.env.VERCEL_ENV !== 'preview' || /^(sk|rk)_test_/.test(key));
}

export function paymentReady() {
  return paypalConfigured() || stripeConfigured();
}

async function stripeApi<T>(path: string, init?: { method?: string; body?: URLSearchParams }) {
  if (process.env.VERCEL_ENV === 'preview' && !stripeConfigured()) throw new Error('Preview requiere una clave de prueba de Stripe');
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init?.method || (init?.body ? 'POST' : 'GET'),
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      ...(init?.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: init?.body,
  });
  if (!res.ok) throw new Error(`Stripe respondió ${res.status} en ${path.split('/')[0]}`);
  return (await res.json()) as T;
}

export async function createStripeCheckout(input: {
  amountCents: number;
  description: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
  // Suscripción: cobro mensual que Stripe repite solo.
  recurring?: boolean;
  // Por defecto la moneda de la academia.
  currency?: string;
  // Segunda línea del mismo pago (order bump).
  extra?: { description: string; amountCents: number };
}) {
  const body = new URLSearchParams();
  body.set('mode', input.recurring ? 'subscription' : 'payment');
  body.set('customer_email', input.email);
  body.set('success_url', input.successUrl);
  body.set('cancel_url', input.cancelUrl);
  body.set('line_items[0][quantity]', '1');
  body.set('line_items[0][price_data][currency]', input.currency || CURRENCY.toLowerCase());
  body.set('line_items[0][price_data][unit_amount]', String(input.amountCents));
  body.set('line_items[0][price_data][product_data][name]', input.description.slice(0, 120));
  if (input.recurring) body.set('line_items[0][price_data][recurring][interval]', 'month');
  if (input.extra && !input.recurring) {
    body.set('line_items[1][quantity]', '1');
    body.set('line_items[1][price_data][currency]', input.currency || CURRENCY.toLowerCase());
    body.set('line_items[1][price_data][unit_amount]', String(input.extra.amountCents));
    body.set('line_items[1][price_data][product_data][name]', input.extra.description.slice(0, 120));
  }
  for (const [key, value] of Object.entries(input.metadata)) {
    body.set(`metadata[${key}]`, value);
    if (input.recurring) body.set(`subscription_data[metadata][${key}]`, value);
  }
  const data = await stripeApi<{ id?: string; url?: string }>('checkout/sessions', { body });
  if (!data.id || !data.url) throw new Error('Stripe no devolvió el enlace de pago');
  return { id: data.id, url: data.url };
}

// Sesiones de checkout pagadas desde un momento (segundos Unix), para la conciliación.
export async function listPaidStripeSessions(since: number) {
  const ids: string[] = [];
  let after = '';
  // ponytail: tope de 10 páginas (1 000 sesiones en 48 h); subirlo si el volumen crece.
  for (let page = 0; page < 10; page += 1) {
    const data = await stripeApi<{ data?: { id: string; payment_status?: string }[]; has_more?: boolean }>(
      `checkout/sessions?status=complete&limit=100&created[gte]=${since}${after ? `&starting_after=${encodeURIComponent(after)}` : ''}`,
    );
    const rows = data.data || [];
    ids.push(...rows.filter((row) => row.payment_status === 'paid').map((row) => row.id));
    if (!data.has_more || !rows.length) break;
    after = rows[rows.length - 1].id;
  }
  return ids;
}

export async function readStripeCheckout(sessionId: string) {
  const data = await stripeApi<{
    payment_status?: string;
    currency?: string;
    amount_total?: number;
    metadata?: Record<string, string>;
    subscription?: string | { id?: string } | null;
    invoice?: string | { id?: string } | null;
  }>(`checkout/sessions/${encodeURIComponent(sessionId)}`);
  const ref = (value: string | { id?: string } | null | undefined) =>
    typeof value === 'string' ? value : value?.id || '';
  return {
    paid: data.payment_status === 'paid',
    amountCents: Number(data.amount_total) || 0,
    currency: data.currency?.toUpperCase() || '',
    metadata: data.metadata || {},
    subscriptionId: ref(data.subscription),
    invoiceId: ref(data.invoice),
  };
}

export async function readStripeSubscription(id: string) {
  const data = await stripeApi<{
    status?: string;
    current_period_end?: number;
    cancel_at_period_end?: boolean;
    cancel_at?: number | null;
    items?: { data?: { current_period_end?: number }[] };
  }>(`subscriptions/${encodeURIComponent(id)}`);
  // Las versiones nuevas de la API movieron el fin del periodo a cada item.
  const end = Number(data.current_period_end ?? data.items?.data?.[0]?.current_period_end) || 0;
  const scheduled = Number(data.cancel_at) > 0;
  return { status: data.status || '', periodEnd: end ? new Date(end * 1000) : null,
    cancelAtPeriodEnd: scheduled ? true : typeof data.cancel_at_period_end === 'boolean' ? data.cancel_at_period_end : null };
}

export async function cancelStripeSubscription(id: string, atPeriodEnd: boolean) {
  const path = `subscriptions/${encodeURIComponent(id)}`;
  if (atPeriodEnd) {
    await stripeApi(path, { body: new URLSearchParams({ cancel_at_period_end: 'true' }) });
  } else {
    if ((await readStripeSubscription(id)).status === 'canceled') return;
    await stripeApi(path, { method: 'DELETE' });
  }
}

function stripeRef(value: unknown) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'id' in value) return String((value as { id?: unknown }).id || '');
  return '';
}

// De un cargo reembolsado o disputado a lo que guardamos: la sesión de Checkout (pago único)
// o la factura y la suscripción (membresía).
export async function stripePaymentRefs(paymentIntent: string, invoiceId = '') {
  const refs: string[] = [];
  let invoice = invoiceId;
  if (paymentIntent) {
    const sessions = await stripeApi<{ data?: { id: string }[] }>(
      `checkout/sessions?payment_intent=${encodeURIComponent(paymentIntent)}&limit=1`,
    );
    refs.push(...(sessions.data || []).map((session) => session.id));
    if (!invoice) {
      // API nueva: el cargo ya no trae la factura; se busca por el pago.
      const payments = await stripeApi<{ data?: { invoice?: unknown }[] }>(
        `invoice_payments?payment[type]=payment_intent&payment[payment_intent]=${encodeURIComponent(paymentIntent)}&limit=1`,
      ).catch(() => ({ data: [] }));
      invoice = stripeRef(payments.data?.[0]?.invoice);
    }
  }
  let subscriptionId = '';
  let academySubscription = false;
  if (invoice) {
    refs.push(invoice);
    type SubscriptionDetails = { subscription?: unknown; metadata?: Record<string, string> };
    const data = await stripeApi<{ subscription?: unknown; parent?: { subscription_details?: SubscriptionDetails }; subscription_details?: SubscriptionDetails }>(
      `invoices/${encodeURIComponent(invoice)}`,
    );
    subscriptionId = stripeRef(data.subscription) || stripeRef(data.parent?.subscription_details?.subscription);
    const metadata = data.parent?.subscription_details?.metadata ?? data.subscription_details?.metadata;
    academySubscription = metadata?.kind === 'suscripcion' && Boolean(metadata.buyer_email);
    if (subscriptionId) refs.push(subscriptionId);
  }
  return { refs, subscriptionId, academySubscription };
}

export type StripeEvent = { id: string; type: string; livemode?: boolean; data: { object: Record<string, unknown> } };

// Firma de Stripe: HMAC-SHA256 de "t.cuerpo" con el secreto del endpoint, 5 minutos de tolerancia.
export function verifyStripeEvent(raw: string, header: string): StripeEvent | null {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return null;
  const parts = header.split(',').map((part) => part.split('='));
  const stamp = parts.find(([key]) => key === 't')?.[1] || '';
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value || '');
  if (!stamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(stamp)) > 300) return null;
  const expected = createHmac('sha256', secret).update(`${stamp}.${raw}`).digest();
  const valid = signatures.some((value) => {
    const given = Buffer.from(value, 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!valid) return null;
  try {
    const event = JSON.parse(raw) as StripeEvent;
    if (process.env.VERCEL_ENV === 'preview' && event.livemode !== false) return null;
    return event;
  } catch {
    return null;
  }
}
