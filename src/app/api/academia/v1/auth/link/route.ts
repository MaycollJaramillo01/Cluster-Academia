import { staffRole } from '@/lib/crm/session';
import { getPerson, personXp } from '@/lib/valux/data';
import { verifyLoginLink } from '@/lib/valux/login';
import { issueApiToken, jsonResponse, mapPersonDto, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  let body: { token?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const personId = await verifyLoginLink((body.token || '').trim());
  if (!personId) return jsonResponse(request, { error: 'El enlace venció o ya se usó.' }, 401);

  const [person, xp] = await Promise.all([getPerson(personId), personXp(personId)]);
  if (!person || !person.is_active) return jsonResponse(request, { error: 'Tu cuenta no está activa.' }, 403);
  const role = (await staffRole(person.email)) ?? 'alumno';
  return jsonResponse(request, { token: issueApiToken(person.id), person: mapPersonDto(person, xp, role) });
}
