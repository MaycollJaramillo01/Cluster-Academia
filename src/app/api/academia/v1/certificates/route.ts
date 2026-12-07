import { listCertificates } from '@/lib/valux/certificates';
import { getPerson } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, []);
  const [rows, person] = await Promise.all([listCertificates(personId), getPerson(personId)]);
  return jsonResponse(
    request,
    rows.map((item) => ({
      id: item.id,
      courseTitle: item.course_title,
      studentName: person?.name || 'Alumno',
      completedAt: item.completed_at,
      issuedAt: item.issued_at,
      lessonCount: item.lesson_count,
      shared: Boolean(item.shared),
      shareCode: null,
    })),
  );
}
