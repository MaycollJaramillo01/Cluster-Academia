import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { decideTransfer, listManagedTransfers, manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedTransfers(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    decision?: 'approve' | 'reject';
    bankRef?: string;
    note?: string;
  } | null;
  if (!body?.id || (body.decision !== 'approve' && body.decision !== 'reject')) {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  return manageResponse(request, (personId) => decideTransfer(personId, {
    id: body.id || '',
    decision: body.decision === 'reject' ? 'reject' : 'approve',
    bankRef: body.bankRef,
    note: body.note,
  }));
}
