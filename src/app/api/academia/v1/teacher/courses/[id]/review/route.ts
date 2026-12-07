import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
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

  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  const role = await staffRole(person.email);
  if (role !== 'profesor' && role !== 'superadmin') {
    return jsonResponse(request, { error: 'Sin permisos de maestro.' }, 403);
  }

  const sql = await crm();
  const updated = await sql`
    UPDATE lms_courses
    SET review_requested_at = now(), review_feedback = ''
    WHERE id = ${id} AND teacher_id = ${person.id} AND published = false
    RETURNING id
  `;
  if (!updated.length) {
    return jsonResponse(request, { error: 'No pudimos enviar este curso a revisión.' }, 404);
  }
  return jsonResponse(request, { ok: true });
}
