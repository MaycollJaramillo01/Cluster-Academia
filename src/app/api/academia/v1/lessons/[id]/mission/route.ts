import { crm } from '@/lib/crm/db';
import { canReadCourse, getPerson } from '@/lib/valux/data';
import { coursePassPercent, gradeMission, parseMission } from '@/lib/valux/mission';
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

  let body: { answers?: string[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Respuestas inválidas.' }, 400);
  }

  const sql = await crm();
  const rows = await sql`
    SELECT l.mission, c.id AS course_id, c.price_cents, c.teacher_id, c.plan_level
    FROM lms_lessons l JOIN lms_courses c ON c.id = l.course_id
    WHERE l.id = ${lessonId} AND c.published = true
    LIMIT 1
  `;
  const row = rows[0] as { mission: string | null; course_id: string; price_cents: number; teacher_id: string; plan_level: number } | undefined;
  if (!row) return jsonResponse(request, { error: 'Clase no encontrada.' }, 404);

  const allowed = await canReadCourse(personId, {
    id: row.course_id,
    price_cents: Number(row.price_cents) || 0,
    teacher_id: row.teacher_id || '',
    plan_level: Number(row.plan_level) || 0,
  });
  if (!allowed) return jsonResponse(request, { error: 'Sin acceso.' }, 403);

  const { mission } = parseMission(row.mission || '');
  if (!mission || (mission.kind !== 'quiz' && mission.kind !== 'checklist')) {
    return jsonResponse(request, { error: 'Esta clase no tiene misión evaluable.' }, 400);
  }

  const answers = Array.isArray(body.answers) ? body.answers.map(String) : [];
  const read = (key: string) => {
    const match = key.match(/(\d+)$/);
    return match ? answers[Number(match[1])] || '' : '';
  };
  const result = gradeMission(mission, read, await coursePassPercent(row.course_id));
  if (result.passed) {
    const free = (Number(row.price_cents) || 0) <= 0;
    const missionPoints = 20;
    await sql`
      WITH enrollment AS (
        INSERT INTO lms_enrollments (id, course_id, person_id)
        SELECT ${crypto.randomUUID()}, ${row.course_id}, ${personId} WHERE ${free}::boolean
        ON CONFLICT (course_id, person_id) WHERE person_id IS NOT NULL DO NOTHING
      ), award AS (
        INSERT INTO lms_xp (person_id, lesson_id, xp)
        VALUES (${personId}, ${lessonId}, ${missionPoints}::integer)
        ON CONFLICT (person_id, lesson_id) DO NOTHING
      )
      INSERT INTO lms_progress (id, person_id, lesson_id, completed_at)
      VALUES (${crypto.randomUUID()}, ${personId}, ${lessonId}, now())
      ON CONFLICT (person_id, lesson_id) WHERE person_id IS NOT NULL DO UPDATE
      SET completed_at = COALESCE(lms_progress.completed_at, EXCLUDED.completed_at)
    `;
  }
  return jsonResponse(request, result);
}
