import { startApiCheckout } from '@/lib/valux/api-checkout';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  let body: { name?: string; email?: string; monthlyCents?: number; months?: number; method?: 'tarjeta' | 'transferencia'; client?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const monthlyCents = Number(body.monthlyCents);
  const months = Math.max(1, Math.min(24, Number(body.months) || 1));
  if (!email.includes('@') || !name) return jsonResponse(request, { error: 'Escribe tu nombre y un correo válido.' }, 400);
  if (!Number.isInteger(monthlyCents) || monthlyCents < 100 || monthlyCents > 100_000_000) {
    return jsonResponse(request, { error: 'El aporte mensual mínimo es L 1.00.' }, 400);
  }

  const result = await startApiCheckout({
    email,
    name,
    kind: 'donacion',
    amountCents: monthlyCents * months,
    monthlyCents,
    months,
    description: 'Donación a la academia',
    method: body.method,
    cancelPath: '/academia/apoyar',
    returnTo: body.client === 'web' ? 'web' : body.client === 'app' ? 'app' : undefined,
  });
  if (!result.ok) return jsonResponse(request, { error: result.error }, result.status);
  return jsonResponse(request, result.body, result.status);
}
