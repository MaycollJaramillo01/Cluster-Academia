import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { managedApplications, reviewManagedApplication } from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => managedApplications(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id?: string; status?: string; notes?: string } | null;
  if (!body?.id || !body.status) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => reviewManagedApplication(personId, {
    id: body.id || '',
    status: body.status || '',
    notes: body.notes,
  }));
}
