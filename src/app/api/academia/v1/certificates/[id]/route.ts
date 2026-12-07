import { ownedCertificate, publicCertificatePath } from '@/lib/valux/certificates';
import { site } from '@/lib/site';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  const cert = await ownedCertificate(personId, id);
  if (!cert) return jsonResponse(request, { error: 'Constancia no encontrada.' }, 404);
  const base = process.env.ACADEMIA_BASE_URL?.trim() || site.url;
  const verificationUrl = cert.share_code ? `${base}${publicCertificatePath(cert.share_code)}` : null;
  return jsonResponse(request, {
    id: cert.id,
    courseTitle: cert.course_title,
    studentName: cert.student_name,
    completedAt: cert.completed_at,
    issuedAt: cert.issued_at,
    lessonCount: cert.lesson_count,
    shared: Boolean(cert.share_code),
    shareCode: cert.share_code,
    verificationUrl,
  });
}
