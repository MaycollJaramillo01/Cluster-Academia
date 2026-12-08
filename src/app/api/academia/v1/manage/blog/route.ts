import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { listManagedPosts, manageResponse, saveManagedPost } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedPosts(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    title?: string;
    excerpt?: string;
    body?: string;
    published?: boolean;
  } | null;
  if (!body?.title) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => saveManagedPost(personId, {
    id: body.id,
    title: body.title || '',
    excerpt: body.excerpt,
    body: body.body,
    published: body.published,
  }));
}
