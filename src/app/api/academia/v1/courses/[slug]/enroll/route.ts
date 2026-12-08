import { courseAccessPaused } from '@/lib/crm/course-access-requests';
import { applyCoupon, cleanCode } from '@/lib/valux/coupons';
import { canReadCourse, getPerson, ownsCourse, publishedCourse } from '@/lib/valux/data';
import { startApiCheckout } from '@/lib/valux/api-checkout';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión para inscribirte.' }, 401);

  const [person, course] = await Promise.all([getPerson(personId), publishedCourse(slug)]);
  if (!person || !person.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  if (!course) return jsonResponse(request, { error: 'Curso no encontrado.' }, 404);
  if (await courseAccessPaused(person.id, course.id)) {
    return jsonResponse(request, { error: 'Tu acceso a este curso está en pausa.' }, 403);
  }
  if (course.price_cents > 0 ? await canReadCourse(person.id, course) : await ownsCourse(person.id, course.id)) {
    return jsonResponse(request, { status: 'enrolled', slug: course.slug });
  }

  let body: { method?: 'tarjeta' | 'transferencia'; coupon?: string; bump?: boolean; client?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  let finalCents = course.price_cents;
  let couponCode: string | null = null;
  const rawCoupon = cleanCode(body.coupon || '');
  if (rawCoupon && finalCents > 0) {
    const applied = await applyCoupon(rawCoupon, course.id, finalCents);
    if (!applied.ok) {
      return jsonResponse(request, { error: 'Cupón inválido, vencido o no aplica a este curso.', code: `cupon-${applied.reason}` }, 400);
    }
    finalCents = applied.cents;
    couponCode = applied.code;
  }

  const bump = body.bump === true && course.bump
    ? { itemId: course.bump.id, cents: course.bump.cents, title: course.bump.title }
    : null;
  const result = await startApiCheckout({
    email: person.email,
    name: person.name || person.email,
    kind: 'curso',
    itemId: course.id,
    amountCents: finalCents,
    description: course.title,
    method: body.method,
    couponCode,
    bump,
    cancelPath: `/academia/${encodeURIComponent(course.slug)}`,
    returnTo: body.client === 'web' ? 'web' : body.client === 'app' ? 'app' : undefined,
    enrolledBody: { status: 'enrolled', slug: course.slug },
  });
  if (!result.ok) return jsonResponse(request, { error: result.error }, result.status);
  if (result.body.status === 'enrolled') refreshAcademia();
  return jsonResponse(request, result.body, result.status);
}
