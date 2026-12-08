import { EditorError, readLesson, removeLesson, saveLesson } from '@/lib/valux/teacher-editor';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

async function run(request: Request, work: (personId: string) => Promise<unknown>) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  try {
    return jsonResponse(request, await work(personId));
  } catch (error) {
    if (error instanceof EditorError) return jsonResponse(request, { error: error.message }, error.status);
    throw error;
  }
}

export async function GET(request: Request, context: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await context.params;
  return run(request, (personId) => readLesson(personId, id, lessonId));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await context.params;
  let body: {
    title?: string;
    content?: string;
    videoUrl?: string;
    durationMin?: number | null;
    mission?: string;
    previewPublic?: boolean;
    sectionId?: string;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  return run(request, (personId) =>
    saveLesson(personId, id, lessonId, {
      title: body.title || '',
      content: body.content || '',
      videoUrl: body.videoUrl || '',
      durationMin: body.durationMin ?? null,
      mission: body.mission || '',
      previewPublic: Boolean(body.previewPublic),
      sectionId: body.sectionId || '',
    }),
  );
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await context.params;
  return run(request, (personId) => removeLesson(personId, id, lessonId));
}
