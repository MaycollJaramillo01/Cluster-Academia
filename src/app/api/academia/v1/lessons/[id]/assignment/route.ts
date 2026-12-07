import { saveAssignmentResponse } from '@/lib/valux/assignments';
import { getPerson } from '@/lib/valux/data';
import { trackEvent } from '@/lib/valux/events';
import { lessonContext } from '@/lib/valux/lesson-progress';
import { refreshAcademia } from '@/lib/valux/refresh';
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

  let body: { response?: string; attempt?: number } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const lesson = await lessonContext(lessonId, personId);
  if (!lesson) return jsonResponse(request, { error: 'Clase no encontrada.' }, 404);
  if (lesson.mission?.kind !== 'assignment' || !lesson.allowed || lesson.done || !lesson.active) {
    return jsonResponse(request, { error: 'Esta tarea no se puede entregar ahora.' }, 403);
  }

  const response = String(body.response || '').trim();
  const attempt = Number(body.attempt);
  if (!response || response.length > 12000 || !Number.isInteger(attempt) || attempt < 0 || attempt >= 2147483647) {
    return jsonResponse(request, { error: 'Escribe la respuesta y envía el número de intento vigente.' }, 400);
  }

  const saved = await saveAssignmentResponse({ personId, lessonId, response, attempt, rawMission: lesson.rawMission });
  if (!saved) return jsonResponse(request, { error: 'La entrega ya no está en revisión de cambios.' }, 409);
  await trackEvent('mission_submitted', {
    id: `assignment_submitted:${personId}:${lessonId}:${saved.attempt}`,
    personId,
    data: { lesson: lessonId, kind: 'tarea' },
  });
  refreshAcademia();
  return jsonResponse(request, { status: 'pendiente', attempt: Number(saved.attempt) || attempt + 1 });
}
