import { crm } from '@/lib/crm/db';
import { getPerson } from '@/lib/valux/data';
import { lessonContext } from '@/lib/valux/lesson-progress';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: lessonId } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  let body: { body?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const text = String(body.body || '').trim();
  if (text.length < 5 || text.length > 2000) {
    return jsonResponse(request, { error: 'Escribe entre 5 y 2.000 caracteres.' }, 400);
  }

  const lesson = await lessonContext(lessonId, personId);
  if (!lesson) return jsonResponse(request, { error: 'Clase no encontrada.' }, 404);
  if (!lesson.allowed || !lesson.active) return jsonResponse(request, { error: 'Sin acceso.' }, 403);

  const sql = await crm();
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO lms_lesson_questions (id, lesson_id, person_id, question)
    VALUES (${id}, ${lessonId}, ${personId}, ${text})
  `;
  return jsonResponse(request, { id, authorName: person.name || 'Alumno', body: text, answer: '', createdAt: new Date().toISOString() }, 201);
}
