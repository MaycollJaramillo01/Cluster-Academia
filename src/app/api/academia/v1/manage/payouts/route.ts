import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import {
  buildManagedPayouts,
  confirmManagedPayout,
  managedPayouts,
  saveManagedContract,
  saveManagedSettings,
  settleManagedPayout,
} from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => managedPayouts(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    period?: string;
    id?: string;
    batchId?: string;
    kind?: string;
    percent?: number | null;
    feeCents?: number;
    refund?: string;
    terms?: string;
    commission?: number;
    bank?: string;
  } | null;
  if (!body?.action) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  if (body.action === 'build') return manageResponse(request, (personId) => buildManagedPayouts(personId, body.period || ''));
  if (body.action === 'settle') return manageResponse(request, (personId) => settleManagedPayout(personId, body.id || ''));
  if (body.action === 'confirm') return manageResponse(request, (personId) => confirmManagedPayout(personId, body.id || '', body.batchId || ''));
  if (body.action === 'contract') {
    return manageResponse(request, (personId) => saveManagedContract(personId, {
      id: body.id || '',
      kind: body.kind,
      percent: body.percent,
      feeCents: body.feeCents,
      refund: body.refund,
      terms: body.terms,
    }));
  }
  if (body.action === 'settings') return manageResponse(request, (personId) => saveManagedSettings(personId, { commission: body.commission, bank: body.bank }));
  return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
}
