import { crm } from '@/lib/crm/db';
import { refreshAcademia } from '@/lib/valux/refresh';
import { RECEIPT_TYPES, bankDetails, getTransfer, storeReceipt } from '@/lib/valux/transfers';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ reference: string }> }) {
  const { reference } = await context.params;
  const [transfer, bank] = await Promise.all([getTransfer(reference), bankDetails()]);
  if (!transfer) return jsonResponse(request, { error: 'Transferencia no encontrada.' }, 404);
  return jsonResponse(request, {
    reference: transfer.reference,
    status: transfer.status,
    description: transfer.description,
    amountCents: transfer.amount_cents,
    expiresAt: transfer.expires_at,
    receiptUploaded: Boolean(transfer.receipt_url),
    bankDetails: bank,
  });
}

export async function POST(request: Request, context: { params: Promise<{ reference: string }> }) {
  const { reference } = await context.params;
  const transfer = await getTransfer(reference);
  if (!transfer) return jsonResponse(request, { error: 'Transferencia no encontrada.' }, 404);
  if (transfer.status !== 'pendiente') return jsonResponse(request, { error: 'Esta transferencia ya no acepta comprobantes.' }, 409);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse(request, { error: 'Adjunta el comprobante como archivo.' }, 400);
  }
  const file = form.get('receipt');
  if (!(file instanceof File) || file.size === 0 || file.size > 8 * 1024 * 1024 || !RECEIPT_TYPES.includes(file.type)) {
    return jsonResponse(request, { error: 'El comprobante debe ser JPG, PNG, WebP o PDF de hasta 8 MB.' }, 400);
  }

  let url = '';
  try {
    url = await storeReceipt(transfer.reference, file);
  } catch (error) {
    console.error('[academia] comprobante:', error);
    return jsonResponse(request, { error: 'No se pudo guardar el comprobante.' }, 502);
  }
  const sql = await crm();
  const saved = await sql`UPDATE valux_transfers SET receipt_url = ${url} WHERE id = ${transfer.id} AND status = 'pendiente' RETURNING id`;
  if (!saved.length) return jsonResponse(request, { error: 'Esta transferencia ya no acepta comprobantes.' }, 409);
  refreshAcademia();
  return jsonResponse(request, { receiptUploaded: true });
}
