import { listReceipts } from '@/lib/valux/receipts';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const { id } = await context.params;
  const [item] = await listReceipts(personId, id);
  if (!item) return jsonResponse(request, { error: 'No encontramos ese recibo.' }, 404);
  return jsonResponse(request, {
    id: item.id,
    number: item.number,
    concept: item.concept,
    kind: item.kind,
    method: item.method,
    amountCents: item.amount_cents,
    createdAt: item.created_at,
    refundedAt: item.refunded_at,
    refundReason: item.refund_reason,
    buyerName: item.buyer_name,
    buyerEmail: item.buyer_email,
  });
}
