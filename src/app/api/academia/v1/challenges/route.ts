import { challengeProgress, claimedChallenges, listChallenges } from '@/lib/valux/challenges';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  const [challenges, claimed] = await Promise.all([listChallenges(true), claimedChallenges(personId)]);
  const progressList = personId ? await Promise.all(challenges.map((item) => challengeProgress(personId, item))) : [];
  return jsonResponse(
    request,
    challenges.map((item, idx) => ({
      id: item.id,
      title: item.title,
      description: item.description || '',
      kind: item.kind,
      bonusXp: item.bonus_xp,
      endsAt: item.ends_at,
      courseTitle: item.course_title || '',
      claimed: claimed.has(item.id),
      value: progressList[idx]?.value ?? 0,
      goal: progressList[idx]?.goal ?? item.target ?? 1,
      met: Boolean(progressList[idx]?.met),
    })),
  );
}
