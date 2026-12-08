import { AccountError, deleteOwnAccount } from '@/lib/valux/account-deletion';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function DELETE(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'No autenticado.' }, 401);
  try {
    await deleteOwnAccount(personId);
    return jsonResponse(request, { ok: true });
  } catch (error) {
    if (error instanceof AccountError) return jsonResponse(request, { error: error.message }, error.status);
    console.error('[academia] baja de cuenta:', error);
    return jsonResponse(request, { error: 'No se pudo eliminar la cuenta.' }, 502);
  }
}
