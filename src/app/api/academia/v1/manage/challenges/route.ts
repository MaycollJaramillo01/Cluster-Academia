import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { listManagedChallenges, manageResponse, saveManagedChallenge } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => listManagedChallenges(personId));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    title?: string;
    description?: string;
    kind?: string;
    target?: number;
    courseId?: string;
    bonusXp?: number;
    active?: boolean;
    endsAt?: string;
  } | null;
  if (!body?.title) return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  return manageResponse(request, (personId) => saveManagedChallenge(personId, { ...body, title: body.title || '' }));
}
