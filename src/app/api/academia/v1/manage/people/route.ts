import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { enrollManagedPerson, listManagedPeople, manageResponse, updateManagedPerson } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedPeople(personId));
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as { id?: string; role?: string; active?: boolean; courseId?: string } | null;
  if (!body?.id) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  if (body.courseId) return manageResponse(request, (personId) => enrollManagedPerson(personId, body.courseId || '', body.id || ''));
  return manageResponse(request, (personId) => updateManagedPerson(personId, {
    id: body.id || '',
    role: body.role || 'usuario',
    active: body.active !== false,
  }));
}
