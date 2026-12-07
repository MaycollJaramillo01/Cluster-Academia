import { cancelOwnSubscription } from '@/lib/valux/subscription-stop';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const result = await cancelOwnSubscription(personId);
  if (result === 'absent') return jsonResponse(request, { error: 'No tienes una suscripción activa.' }, 404);
  if (result === 'gateway') return jsonResponse(request, { error: 'No se pudo cancelar la renovación. Inténtalo de nuevo.' }, 502);
  refreshAcademia();
  return jsonResponse(request, { status: 'no_renueva' });
}
