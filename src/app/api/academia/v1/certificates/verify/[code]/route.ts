import { verifyCertificate } from '@/lib/valux/certificates';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const cert = await verifyCertificate(code);
  if (!cert) return jsonResponse(request, { error: 'Constancia no encontrada.' }, 404);
  return jsonResponse(request, {
    id: cert.id,
    courseTitle: cert.course_title,
    studentName: cert.student_name,
    lessonCount: cert.lesson_count,
    completedAt: cert.completed_at,
    issuedAt: cert.issued_at,
  });
}
