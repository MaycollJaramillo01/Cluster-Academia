import { insertCourseReview } from '@/lib/valux/course-community';
import { getPerson } from '@/lib/valux/data';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión para reseñar.' }, 401);
  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  let body: { rating?: number; body?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const rating = Number(body.rating);
  const text = String(body.body || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || text.length > 1500) {
    return jsonResponse(request, { error: 'La reseña necesita una nota del 1 al 5 y un texto de hasta 1.500 caracteres.' }, 400);
  }

  const row = await insertCourseReview(personId, slug, rating, text);
  if (!row) return jsonResponse(request, { error: 'Puedes reseñar después de completar al menos una clase, y no tu propio curso.' }, 403);
  refreshAcademia();
  return jsonResponse(request, { status: 'pendiente', rating, body: text }, 201);
}
