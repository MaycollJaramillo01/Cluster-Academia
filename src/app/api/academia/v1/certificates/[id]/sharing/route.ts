import { crm } from '@/lib/crm/db';
import { site } from '@/lib/site';
import { ownedCertificate } from '@/lib/valux/certificates';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'No autenticado.' }, 401);

  const cert = await ownedCertificate(personId, id);
  if (!cert) return jsonResponse(request, { error: 'Constancia no encontrada.' }, 404);

  let body: { shared?: boolean } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const shareCode = body.shared ? cert.share_code || crypto.randomUUID() : null;
  const sql = await crm();
  await sql`UPDATE lms_course_certificates SET share_code = ${shareCode} WHERE id = ${id} AND person_id = ${personId}`;

  const base = process.env.ACADEMIA_BASE_URL?.trim() || site.url;
  return jsonResponse(request, {
    id: cert.id,
    courseTitle: cert.course_title,
    studentName: cert.student_name,
    completedAt: cert.completed_at,
    issuedAt: cert.issued_at,
    lessonCount: cert.lesson_count,
    shared: Boolean(shareCode),
    shareCode,
    verificationUrl: shareCode ? `${base}/academia/constancias/verificar/${encodeURIComponent(shareCode)}` : null,
  });
}
