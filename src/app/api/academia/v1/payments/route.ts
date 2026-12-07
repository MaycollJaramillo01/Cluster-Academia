import { paymentOptions } from '@/lib/valux/transfers';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const pay = await paymentOptions();
  return jsonResponse(request, { card: pay.card, transfer: pay.transfer });
}
