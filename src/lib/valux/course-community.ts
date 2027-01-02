import { crm } from '@/lib/crm/db';

// The aliases c and v are fixed by callers; values still use SQL parameters.
// Keep this aligned with canReadCourse: ownership, manual roles and active plans
// are different access sources and a subscription must not become ownership.
const accessSql = (enrollment: string) => `NOT EXISTS (
    SELECT 1 FROM lms_course_access_requests access
    WHERE access.course_id = c.id AND access.person_id = v.id AND access.paused
  ) AND (
    c.price_cents <= 0 OR v.role = 'junta'
    OR (v.role = 'profesor' AND c.teacher_id = v.id)
    OR EXISTS (SELECT 1 FROM lms_enrollments e WHERE e.course_id = c.id AND e.person_id = v.id ${enrollment})
    OR (c.plan_level > 0 AND (
      v.role = 'suscriptor'
      OR (v.role = 'asociado' AND NOT EXISTS (SELECT 1 FROM valux_subscriptions s WHERE s.person_id = v.id))
      OR EXISTS (SELECT 1 FROM valux_subscriptions s LEFT JOIN valux_plans plan ON plan.id = s.plan_id
        WHERE s.person_id = v.id AND s.status IN ('activa', 'no_renueva') AND s.current_period_end > now()
          AND (CASE WHEN s.plan_id IS NULL THEN 99 ELSE COALESCE(plan.level, 0) END) >= c.plan_level)
    ))
  )`;
// Puede abrir el curso hoy.
export const courseAccessSql = accessSql('AND (e.manual_access OR e.access_until IS NULL OR e.access_until > now())');
// Una reseña publicada se conserva cuando vence la compra; el historial no se pierde (N02).
const publishedReviewSql = accessSql('');

export async function getLessonQuestions(lessonId: string, personId: string) {
  const sql = await crm();
  return sql`SELECT id, question, answer, created_at FROM lms_lesson_questions
    WHERE lesson_id = ${lessonId} AND person_id = ${personId} ORDER BY created_at DESC LIMIT 100`;
}

export async function insertCourseReview(personId: string, slug: string, rating: number, body: string) {
  const sql = await crm();
  const [row] = await sql.query(
    `INSERT INTO lms_course_reviews (course_id, person_id, rating, body)
    SELECT c.id, v.id, $1, $2 FROM lms_courses c
    JOIN valux_people v ON v.id = $3 AND v.is_active
    WHERE c.slug = $4 AND c.published AND c.teacher_id IS DISTINCT FROM v.id AND ${courseAccessSql}
      AND EXISTS (SELECT FROM lms_progress p JOIN lms_lessons l ON l.id = p.lesson_id
        WHERE p.person_id = v.id AND l.course_id = c.id AND p.completed_at IS NOT NULL)
    ON CONFLICT (course_id, person_id) DO UPDATE SET rating = EXCLUDED.rating, body = EXCLUDED.body,
      status = 'pendiente', updated_at = now() RETURNING course_id`,
    [rating, body, personId, slug],
  );
  return (row as { course_id: string } | undefined) ?? null;
}

export async function getCourseReviews(courseId: string, personId: string) {
  const sql = await crm();
  const [summary, reviews, own, eligibility] = await Promise.all([
    sql.query(`SELECT COUNT(*)::int AS count, ROUND(AVG(r.rating), 1) AS average
      FROM lms_course_reviews r JOIN valux_people v ON v.id = r.person_id AND v.is_active
      JOIN lms_courses c ON c.id = r.course_id
      WHERE r.course_id = $1 AND r.status = 'publicada' AND ${publishedReviewSql}`, [courseId]),
    sql.query(`SELECT r.rating, r.body FROM lms_course_reviews r JOIN valux_people v ON v.id = r.person_id AND v.is_active
      JOIN lms_courses c ON c.id = r.course_id
      WHERE r.course_id = $1 AND r.status = 'publicada' AND ${publishedReviewSql} ORDER BY r.updated_at DESC, r.person_id LIMIT 20`, [courseId]),
    personId ? sql`SELECT rating, body, status FROM lms_course_reviews WHERE course_id = ${courseId} AND person_id = ${personId}` : [],
    personId ? sql.query(`SELECT v.id FROM valux_people v JOIN lms_courses c ON c.id = $1 AND c.teacher_id IS DISTINCT FROM v.id
      WHERE v.id = $2 AND v.is_active AND ${courseAccessSql}
        AND EXISTS (SELECT FROM lms_progress p JOIN lms_lessons l ON l.id = p.lesson_id
          WHERE p.person_id = v.id AND l.course_id = c.id AND p.completed_at IS NOT NULL)`, [courseId, personId]) : [],
  ]);
  return { count: Number(summary[0]?.count ?? 0), average: Number(summary[0]?.average ?? 0), reviews, own: own[0], eligible: eligibility.length > 0 };
}

function pageOffset(value: number) {
  return (Number.isSafeInteger(value) && value > 0 && value <= 1000000 ? value - 1 : 0) * 100;
}

export async function listLessonQuestions(courseId: string, filter: string, page = 1) {
  const sql = await crm();
  return sql`SELECT q.id, q.question, q.answer, l.title AS lesson_title, p.name AS student
    FROM lms_lesson_questions q JOIN lms_lessons l ON l.id = q.lesson_id JOIN valux_people p ON p.id = q.person_id
    WHERE l.course_id = ${courseId} AND (q.answered_at IS NOT NULL) = ${filter === 'respondidas'}
    ORDER BY q.created_at DESC, q.id LIMIT 101 OFFSET ${pageOffset(page)}`;
}

export async function listReviewsForModeration(courseId: string, page = 1) {
  const sql = await crm();
  return sql`SELECT r.person_id, r.rating, r.body, r.status, r.updated_at::text AS version, p.name AS student
    FROM lms_course_reviews r JOIN valux_people p ON p.id = r.person_id WHERE r.course_id = ${courseId}
    ORDER BY (r.status = 'pendiente') DESC, r.updated_at DESC, r.person_id LIMIT 101 OFFSET ${pageOffset(page)}`;
}
