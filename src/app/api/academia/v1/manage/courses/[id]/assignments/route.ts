import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';
import { courseAssignments, gradeAssignment, manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return context.params.then(({ id }) => manageResponse(request, (personId) => courseAssignments(personId, id)));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    lessonId?: string;
    studentId?: string;
    attempt?: number;
    decision?: 'approve' | 'changes';
    feedback?: string;
  } | null;
  if (!body?.lessonId || !body.studentId || (body.decision !== 'approve' && body.decision !== 'changes')) {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  return manageResponse(request, (personId) => gradeAssignment(personId, id, {
    lessonId: body.lessonId || '',
    studentId: body.studentId || '',
    attempt: Number(body.attempt),
    decision: body.decision === 'changes' ? 'changes' : 'approve',
    feedback: body.feedback || '',
  }));
}
