import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { manageResponse, publishManagedCourse, returnManagedReview } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    action?: 'publish' | 'draft' | 'return';
    feedback?: string;
  } | null;
  if (!body?.id || (body.action !== 'publish' && body.action !== 'draft' && body.action !== 'return')) {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  return manageResponse(request, (personId) =>
    body.action === 'return'
      ? returnManagedReview(personId, body.id || '', body.feedback || '')
      : publishManagedCourse(personId, body.id || '', body.action === 'draft' ? 'draft' : 'publish'),
  );
}
