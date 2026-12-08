import { EditorError, addLesson } from '@/lib/valux/teacher-editor';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  let body: { title?: string; sectionId?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  try {
    return jsonResponse(request, await addLesson(personId, id, body.sectionId || '', body.title || ''), 201);
  } catch (error) {
    if (error instanceof EditorError) return jsonResponse(request, { error: error.message }, error.status);
    throw error;
  }
}
