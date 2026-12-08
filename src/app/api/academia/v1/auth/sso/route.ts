import { staffRole } from '@/lib/crm/session';
import { getPerson, personXp } from '@/lib/valux/data';
import { issueApiToken, jsonResponse, mapPersonDto, optionsResponse } from '@/lib/valux/api-v1';
import {
  accountForIdentity,
  appleIdentity,
  googleAccessIdentity,
  googleIdentity,
  SsoError,
} from '@/lib/valux/sso';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

async function session(request: Request, personId: string) {
  const [person, xp] = await Promise.all([getPerson(personId), personXp(personId)]);
  if (!person || !person.is_active) return jsonResponse(request, { error: 'Tu cuenta no está activa.' }, 403);
  const role = (await staffRole(person.email)) ?? 'alumno';
  return jsonResponse(request, { token: issueApiToken(person.id), person: mapPersonDto(person, xp, role) });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    provider?: string;
    idToken?: string;
    accessToken?: string;
    name?: string;
  } | null;
  const provider = body?.provider;
  const idToken = (body?.idToken || '').trim();
  const accessToken = (body?.accessToken || '').trim();
  if (provider !== 'google' && provider !== 'apple') return jsonResponse(request, { error: 'Proveedor no válido.' }, 400);
  if (!idToken && !(provider === 'google' && accessToken)) return jsonResponse(request, { error: 'Falta la identidad.' }, 400);
  try {
    const identity = provider === 'google'
      ? idToken ? await googleIdentity(idToken) : await googleAccessIdentity(accessToken)
      : await appleIdentity(idToken);
    const name = (body?.name || identity.name || '').trim().slice(0, 80);
    const personId = await accountForIdentity(identity.email, name);
    return session(request, personId);
  } catch (error) {
    if (error instanceof SsoError) return jsonResponse(request, { error: error.message }, error.status);
    console.error('[academia] sso:', error);
    return jsonResponse(request, { error: 'No se pudo iniciar sesión.' }, 502);
  }
}
