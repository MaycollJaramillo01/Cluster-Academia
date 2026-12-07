import { crm } from '@/lib/crm/db';
import { canReadCourse, getPerson, lessonAccess, publishedCourse } from '@/lib/valux/data';
import { parseMission } from '@/lib/valux/mission';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: lessonId } = await context.params;
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);

  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  const sql = await crm();
  const rows = await sql`
    SELECT l.id, l.mission, c.id AS course_id, c.slug AS course_slug, c.price_cents, c.teacher_id, c.plan_level
    FROM lms_lessons l JOIN lms_courses c ON c.id = l.course_id
    WHERE l.id = ${lessonId} AND c.published = true
    LIMIT 1
  `;
  const row = rows[0] as
    | { id: string; mission: string | null; course_id: string; course_slug: string; price_cents: number; teacher_id: string; plan_level: number }
    | undefined;
  if (!row) return jsonResponse(request, { error: 'Clase no encontrada.' }, 404);

  const allowed = await canReadCourse(personId, {
    id: row.course_id,
    price_cents: Number(row.price_cents) || 0,
    teacher_id: row.teacher_id || '',
    plan_level: Number(row.plan_level) || 0,
  });
  if (!allowed) return jsonResponse(request, { error: 'Sin acceso a esta clase.' }, 403);

  const { mission } = parseMission(row.mission || '');
  if (mission) {
    return jsonResponse(request, { error: 'Debes aprobar la misión de esta clase para completarla.' }, 400);
  }

  const course = await publishedCourse(row.course_slug);
  if (course) {
    const access = await lessonAccess(personId, course);
    if (!access.unlocked.has(lessonId)) {
      return jsonResponse(request, { error: 'Completa la clase anterior para desbloquear esta lección.' }, 403);
    }
  }

  const free = (Number(row.price_cents) || 0) <= 0;
  await sql`
    WITH enrollment AS (
      INSERT INTO lms_enrollments (id, course_id, person_id)
      SELECT ${crypto.randomUUID()}, ${row.course_id}, ${personId} WHERE ${free}::boolean
      ON CONFLICT (course_id, person_id) WHERE person_id IS NOT NULL DO NOTHING
    )
    INSERT INTO lms_progress (id, person_id, lesson_id, completed_at)
    VALUES (${crypto.randomUUID()}, ${personId}, ${lessonId}, now())
    ON CONFLICT (person_id, lesson_id) WHERE person_id IS NOT NULL DO UPDATE
    SET completed_at = COALESCE(lms_progress.completed_at, EXCLUDED.completed_at)
  `;
  return jsonResponse(request, { ok: true });
}
