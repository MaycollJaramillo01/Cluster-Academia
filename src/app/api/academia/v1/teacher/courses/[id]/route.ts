import { EditorError, editorCourse, savePresentation } from '@/lib/valux/teacher-editor';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

async function run(request: Request, courseId: string, work: (personId: string) => Promise<unknown>) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  try {
    return jsonResponse(request, await work(personId));
  } catch (error) {
    if (error instanceof EditorError) return jsonResponse(request, { error: error.message }, error.status);
    throw error;
  }
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return run(request, id, (personId) => editorCourse(personId, id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let body: {
    title?: string;
    description?: string;
    learningOutcomes?: string;
    audience?: string;
    prerequisites?: string;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  return run(request, id, (personId) =>
    savePresentation(personId, id, {
      title: body.title || '',
      description: body.description || '',
      learningOutcomes: body.learningOutcomes || '',
      audience: body.audience || '',
      prerequisites: body.prerequisites || '',
    }),
  );
}
