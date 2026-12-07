import { issueCourseCertificate } from '@/lib/valux/certificates';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  let body: { slug?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const slug = (body.slug || '').trim();
  if (!slug) return jsonResponse(request, { error: 'Falta el curso.' }, 400);

  const result = await issueCourseCertificate(personId, slug);
  if (result.error) {
    const messages: Record<string, string> = {
      nombre: 'Guarda tu nombre completo en Mi perfil antes de emitir la constancia.',
      acceso: 'Necesitas una cuenta activa y acceso al curso.',
      incompleto: 'Completa todas las clases y misiones para emitir tu constancia.',
    };
    return jsonResponse(request, { error: messages[result.error] || 'No se pudo emitir la constancia.' }, 400);
  }
  return jsonResponse(request, { id: result.id }, 201);
}
