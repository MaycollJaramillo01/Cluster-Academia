import { crm } from '@/lib/crm/db';
import { getPerson } from '@/lib/valux/data';
import { lessonContext } from '@/lib/valux/lesson-progress';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: lessonId } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);

  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  let body: { body?: string; version?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const lesson = await lessonContext(lessonId, personId);
  if (!lesson) return jsonResponse(request, { error: 'Clase no encontrada.' }, 404);
  if (!lesson.allowed || !lesson.active) return jsonResponse(request, { error: 'Sin acceso a esta clase.' }, 403);

  const sql = await crm();

  const text = String(body.body ?? '').trim();
  const version = String(body.version || '');
  if (text.length > 6000) return jsonResponse(request, { error: 'La nota puede tener hasta 6000 caracteres.' }, 400);

  if (!text) {
    if (!version) return jsonResponse(request, { body: '', version: '' });
    const removed = await sql`DELETE FROM lms_lesson_notes WHERE lesson_id = ${lessonId} AND person_id = ${personId} AND version = ${version} RETURNING version`;
    if (!removed.length) return jsonResponse(request, { error: 'La nota cambió en otra sesión. Vuelve a cargarla antes de editarla.' }, 409);
    return jsonResponse(request, { body: '', version: '' });
  }

  const next = crypto.randomUUID();
  const saved = version
    ? await sql`UPDATE lms_lesson_notes SET body = ${text}, version = ${next}
        WHERE person_id = ${personId} AND lesson_id = ${lessonId} AND version = ${version} RETURNING version`
    : await sql`INSERT INTO lms_lesson_notes (lesson_id, person_id, body, version)
        VALUES (${lessonId}, ${personId}, ${text}, ${next}) ON CONFLICT (person_id, lesson_id) DO NOTHING RETURNING version`;
  if (!saved.length) return jsonResponse(request, { error: 'La nota cambió en otra sesión. Vuelve a cargarla antes de editarla.' }, 409);
  return jsonResponse(request, { body: text, version: next });
}
