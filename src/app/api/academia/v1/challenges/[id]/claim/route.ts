import { crm } from '@/lib/crm/db';
import { challengeProgress, getChallenge } from '@/lib/valux/challenges';
import { getPerson } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const [person, challenge] = await Promise.all([getPerson(personId), getChallenge(id)]);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  if (!challenge || !challenge.active) return jsonResponse(request, { error: 'Reto no disponible.' }, 404);
  if (challenge.ends_at && new Date(challenge.ends_at).getTime() <= Date.now()) {
    return jsonResponse(request, { error: 'Este reto ya venció.' }, 400);
  }

  const progress = await challengeProgress(personId, challenge);
  if (!progress.met) return jsonResponse(request, { error: 'Todavía no cumples la meta de este reto.' }, 400);

  const sql = await crm();
  const inserted = await sql`
    INSERT INTO lms_challenge_claims (challenge_id, person_id, xp)
    VALUES (${challenge.id}, ${personId}, ${challenge.bonus_xp})
    ON CONFLICT (challenge_id, person_id) DO NOTHING
    RETURNING challenge_id
  `;
  if (!inserted.length) return jsonResponse(request, { ok: true, alreadyClaimed: true });
  return jsonResponse(request, { ok: true, bonusXp: challenge.bonus_xp }, 201);
}
