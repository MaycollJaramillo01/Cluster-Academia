import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { managedSales, recordManagedSale, refundManagedSale } from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  const page = Number(new URL(request.url).searchParams.get('page') || '1');
  return manageResponse(request, (personId) => managedSales(personId, page));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    id?: string;
    name?: string;
    email?: string;
    kind?: string;
    courseId?: string;
    productId?: string;
    planId?: string;
    months?: number;
  } | null;
  if (!body) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  if (body.action === 'refund') return manageResponse(request, (personId) => refundManagedSale(personId, body.id || ''));
  return manageResponse(request, (personId) => recordManagedSale(personId, {
    name: body.name || '',
    email: body.email || '',
    kind: body.kind || '',
    courseId: body.courseId,
    productId: body.productId,
    planId: body.planId,
    months: body.months,
  }));
}
