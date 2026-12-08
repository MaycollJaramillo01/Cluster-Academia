import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { listManagedPlans, manageResponse, saveManagedPlan } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedPlans(personId));
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    name?: string;
    priceCents?: number;
    benefits?: string;
    active?: boolean;
  } | null;
  if (!body?.id || !body.name) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => saveManagedPlan(personId, {
    id: body.id || '',
    name: body.name || '',
    priceCents: Number(body.priceCents) || 0,
    benefits: body.benefits || '',
    active: body.active !== false,
  }));
}
