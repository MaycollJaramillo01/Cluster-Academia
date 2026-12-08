import { getPerson, getPlan } from '@/lib/valux/data';
import { startApiCheckout } from '@/lib/valux/api-checkout';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión para suscribirte.' }, 401);
  let body: { planId?: string; method?: 'tarjeta' | 'transferencia'; client?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const [person, plan] = await Promise.all([getPerson(personId), getPlan((body.planId || '').trim())]);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  if (!plan || !plan.active) return jsonResponse(request, { error: 'Plan no disponible.' }, 404);

  const result = await startApiCheckout({
    email: person.email,
    name: person.name || person.email,
    kind: 'suscripcion',
    itemId: plan.id,
    amountCents: plan.price_cents,
    months: 1,
    monthlyCents: plan.price_cents,
    description: `Membresía ${plan.name}`,
    method: body.method,
    cancelPath: '/academia/suscripcion',
    returnTo: body.client === 'web' ? 'web' : body.client === 'app' ? 'app' : undefined,
  });
  if (!result.ok) return jsonResponse(request, { error: result.error }, result.status);
  return jsonResponse(request, result.body, result.status);
}
