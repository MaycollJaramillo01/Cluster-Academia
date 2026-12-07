import { listReceipts } from '@/lib/valux/receipts';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, []);
  const receipts = await listReceipts(personId);
  return jsonResponse(
    request,
    receipts.map((item) => ({
      id: item.id,
      number: item.number,
      concept: item.concept,
      method: item.method,
      amountCents: item.amount_cents,
      createdAt: item.created_at,
      refundedAt: item.refunded_at,
    })),
  );
}
