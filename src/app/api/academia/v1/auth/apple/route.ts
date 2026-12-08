import { optionsResponse } from '@/lib/valux/api-v1';
import { appleStartUrl, SsoError } from '@/lib/valux/sso';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  const target = new URL(request.url).searchParams.get('target');
  if (target !== 'app' && target !== 'web') {
    return new Response('Destino no válido.', { status: 400 });
  }
  try {
    return Response.redirect(appleStartUrl(target), 302);
  } catch (error) {
    const message = error instanceof SsoError ? error.message : 'No se pudo abrir Apple.';
    const status = error instanceof SsoError ? error.status : 502;
    return new Response(message, { status });
  }
}
