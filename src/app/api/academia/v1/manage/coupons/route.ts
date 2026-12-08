import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { listManagedCoupons, manageResponse, saveManagedCoupon } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedCoupons(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    code?: string;
    percent?: number;
    amountCents?: number;
    courseId?: string;
    maxUses?: number | null;
    expiresAt?: string;
    active?: boolean;
  } | null;
  if (!body?.code) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => saveManagedCoupon(personId, {
    code: body.code || '',
    percent: Number(body.percent) || 0,
    amountCents: Number(body.amountCents) || 0,
    courseId: body.courseId,
    maxUses: body.maxUses,
    expiresAt: body.expiresAt,
    active: body.active,
  }));
}
