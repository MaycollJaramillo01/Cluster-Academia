import { getPerson, getProduct } from '@/lib/valux/data';
import { startApiCheckout } from '@/lib/valux/api-checkout';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const [person, product] = await Promise.all([getPerson(personId), getProduct(id)]);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  if (!product || product.review_status !== 'publicado') return jsonResponse(request, { error: 'Recurso no disponible.' }, 404);

  let body: { method?: 'tarjeta' | 'transferencia'; client?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const result = await startApiCheckout({
    email: person.email,
    name: person.name || person.email,
    kind: 'producto',
    itemId: product.id,
    amountCents: product.price_cents,
    description: product.title,
    method: body.method,
    cancelPath: `/academia/marketplace/${encodeURIComponent(product.id)}`,
    returnTo: body.client === 'web' ? 'web' : body.client === 'app' ? 'app' : undefined,
  });
  if (!result.ok) return jsonResponse(request, { error: result.error }, result.status);
  if (result.body.status === 'enrolled') refreshAcademia();
  return jsonResponse(request, result.body, result.status);
}
