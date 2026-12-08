import { getPerson, ownsCourse, publishedCourse } from '@/lib/valux/data';
import { startApiCheckout } from '@/lib/valux/api-checkout';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const [person, course] = await Promise.all([getPerson(personId), publishedCourse(slug)]);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  if (!course?.upsell) return jsonResponse(request, { error: 'Esta oferta no está disponible.' }, 404);
  if (!(await ownsCourse(personId, course.id))) return jsonResponse(request, { error: 'La oferta es para quien ya tiene el curso.' }, 403);

  let body: { method?: 'tarjeta' | 'transferencia'; accept?: boolean; client?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  if (body.accept !== true) return jsonResponse(request, { error: 'Confirma la oferta para continuar.' }, 400);

  const result = await startApiCheckout({
    email: person.email,
    name: person.name || person.email,
    kind: 'curso',
    itemId: course.upsell.id,
    amountCents: course.upsell.cents,
    description: `${course.upsell.title} (oferta)`,
    method: body.method,
    cancelPath: `/academia/${encodeURIComponent(course.slug)}`,
    returnTo: body.client === 'web' ? 'web' : body.client === 'app' ? 'app' : undefined,
  });
  if (!result.ok) return jsonResponse(request, { error: result.error }, result.status);
  return jsonResponse(request, result.body, result.status);
}
