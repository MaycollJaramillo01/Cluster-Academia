import { issueLoginLink } from '@/lib/valux/login';
import { accountForIdentity, appleIdentity, appleReturnUrl, readAppleState, SsoError } from '@/lib/valux/sso';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function page(message: string, status: number) {
  return new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const idToken = String(form?.get('id_token') || '');
  const state = String(form?.get('state') || '');
  const userRaw = String(form?.get('user') || '');
  if (!form || !idToken || !state) return page('Apple no completó el ingreso.', 400);
  try {
    const session = readAppleState(state);
    const identity = await appleIdentity(idToken, session.nonce);
    let name = identity.name;
    if (!name && userRaw) {
      const user = JSON.parse(userRaw) as { name?: { firstName?: string; lastName?: string } };
      name = [user.name?.firstName, user.name?.lastName].filter(Boolean).join(' ');
    }
    const personId = await accountForIdentity(identity.email, name);
    if (!personId) return page('No se pudo abrir la cuenta.', 502);
    const token = await issueLoginLink(identity.email, name);
    return new Response(null, {
      status: 302,
      headers: { Location: appleReturnUrl(session.target, token), 'cache-control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof SyntaxError) return page('Apple no completó el ingreso.', 400);
    const message = error instanceof SsoError ? error.message : 'No se pudo iniciar sesión con Apple.';
    const status = error instanceof SsoError ? error.status : 502;
    return page(message, status);
  }
}
