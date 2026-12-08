import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { createManagedProduct, managedProducts, reviewManagedProduct } from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => managedProducts(personId));
}

export async function POST(request: Request) {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    if (!form) return jsonResponse(request, { error: 'Elige un archivo.' }, 400);
    return manageResponse(request, (personId) => createManagedProduct(personId, form));
  }
  const body = (await request.json().catch(() => null)) as { id?: string; status?: string; reason?: string } | null;
  if (!body?.id || !body.status) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => reviewManagedProduct(personId, {
    id: body.id || '',
    status: body.status || '',
    reason: body.reason,
  }));
}
