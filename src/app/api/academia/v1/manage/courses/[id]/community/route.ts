import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { answerQuestion, courseCommunity, manageResponse, moderateReview } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return context.params.then(({ id }) => manageResponse(request, (personId) => courseCommunity(personId, id)));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    action?: 'answer' | 'review';
    questionId?: string;
    answer?: string;
    studentId?: string;
    status?: 'publicada' | 'oculta';
    version?: string;
  } | null;
  if (body?.action === 'answer' && body.questionId) {
    return manageResponse(request, (personId) => answerQuestion(personId, id, body.questionId || '', body.answer || ''));
  }
  if (body?.action === 'review' && body.studentId && (body.status === 'publicada' || body.status === 'oculta')) {
    return manageResponse(request, (personId) => moderateReview(personId, id, body.studentId || '', body.status || 'oculta', body.version || ''));
  }
  return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
}
