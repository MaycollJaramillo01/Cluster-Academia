import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import {
  addResource,
  coursePreview,
  manageResponse,
  moveCurriculum,
  removeResource,
  setCover,
  uploadCover,
  uploadResourceFile,
} from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return context.params.then(({ id }) => manageResponse(request, (personId) => coursePreview(personId, id)));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    const action = String(form?.get('action') || '');
    if (!form || !(file instanceof File)) return jsonResponse(request, { error: 'Elige un archivo.' }, 400);
    if (action === 'cover') return manageResponse(request, (personId) => uploadCover(personId, id, file));
    if (action === 'resource') {
      return manageResponse(request, (personId) => uploadResourceFile(
        personId,
        id,
        String(form.get('lessonId') || ''),
        String(form.get('title') || ''),
        file,
      ));
    }
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    coverUrl?: string;
    kind?: 'section' | 'lesson';
    itemId?: string;
    direction?: 'up' | 'down';
    lessonId?: string;
    title?: string;
    url?: string;
    content?: string;
    resourceId?: string;
  } | null;
  if (!body?.action) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  if (body.action === 'cover') return manageResponse(request, (personId) => setCover(personId, id, body.coverUrl || ''));
  if (body.action === 'move' && body.itemId && (body.kind === 'section' || body.kind === 'lesson') && (body.direction === 'up' || body.direction === 'down')) {
    return manageResponse(request, (personId) => moveCurriculum(personId, id, body.kind || 'section', body.itemId || '', body.direction || 'up'));
  }
  if (body.action === 'resource' && body.lessonId && body.title) {
    return manageResponse(request, (personId) => addResource(personId, id, { lessonId: body.lessonId || '', title: body.title || '', url: body.url, content: body.content }));
  }
  if (body.action === 'remove-resource' && body.resourceId) {
    return manageResponse(request, (personId) => removeResource(personId, id, body.resourceId || ''));
  }
  return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
}
