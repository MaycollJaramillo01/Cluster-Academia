import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
import { getPerson } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);

  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  const role = await staffRole(person.email);
  if (role !== 'profesor' && role !== 'contenido' && role !== 'superadmin') {
    return jsonResponse(request, { error: 'Esta sección es exclusiva para maestros.' }, 403);
  }

  const sql = await crm();
  const ownCoursesOnly = role === 'profesor';
  const courses = (await sql`
    SELECT c.id, c.slug, c.title, c.price_cents, c.published, c.review_requested_at, c.review_feedback,
      (SELECT count(*) FROM lms_lessons l WHERE l.course_id = c.id) AS lessons
    FROM lms_courses c
    WHERE c.revision_of IS NULL AND (${ownCoursesOnly}::boolean = false OR c.teacher_id = ${person.id})
    ORDER BY c.created_at DESC
  `) as unknown as {
    id: string;
    slug: string;
    title: string;
    price_cents: number;
    published: boolean;
    review_requested_at: string | null;
    review_feedback: string | null;
    lessons: number;
  }[];

  const ids = courses.map((c) => c.id);
  const students = ids.length
    ? ((await sql`
        SELECT e.course_id, v.name, e.created_at,
          (
            SELECT count(*) FROM lms_progress p JOIN lms_lessons l ON l.id = p.lesson_id
            WHERE l.course_id = e.course_id AND p.person_id = e.person_id AND p.completed_at IS NOT NULL
          ) AS done,
          (
            SELECT COALESCE(sum(x.xp), 0) FROM lms_xp x JOIN lms_lessons l ON l.id = x.lesson_id
            WHERE l.course_id = e.course_id AND x.person_id = e.person_id
          ) AS xp
        FROM lms_enrollments e JOIN valux_people v ON v.id = e.person_id
        WHERE e.course_id = ANY(${ids})
        ORDER BY e.created_at DESC
      `) as unknown as { course_id: string; name: string; created_at: string; done: number; xp: number }[])
    : [];

  const sales = (await sql`
    SELECT s.created_at, s.amount_cents, s.seller_cents, s.refunded_at, c.title
    FROM valux_sales s LEFT JOIN lms_courses c ON c.id = s.course_id
    WHERE s.seller_id = ${person.id}
    ORDER BY s.created_at DESC LIMIT 100
  `) as unknown as {
    created_at: string;
    amount_cents: number;
    seller_cents: number;
    refunded_at: string | null;
    title: string | null;
  }[];

  const payouts = (await sql`
    SELECT period_ym, amount_cents, status
    FROM valux_payouts
    WHERE seller_id = ${person.id}
    ORDER BY period_ym DESC LIMIT 12
  `) as unknown as { period_ym: string; amount_cents: number; status: string }[];

  const earnedCents = sales
    .filter((sale) => !sale.refunded_at)
    .reduce((sum, sale) => sum + Number(sale.seller_cents || 0), 0);

  return jsonResponse(request, {
    stats: {
      totalCourses: courses.length,
      publishedCourses: courses.filter((c) => c.published).length,
      totalStudents: students.length,
      earnedCents,
    },
    courses: courses.map((course) => {
      const lessonCount = Number(course.lessons) || 0;
      const courseStudents = students
        .filter((s) => s.course_id === course.id)
        .map((s) => ({
          name: s.name || 'Alumno',
          enrolledAt: s.created_at,
          done: Math.min(Number(s.done) || 0, lessonCount),
          lessons: lessonCount,
          xp: Number(s.xp) || 0,
        }));
      return {
        id: course.id,
        slug: course.slug,
        title: course.title,
        priceCents: Number(course.price_cents) || 0,
        published: Boolean(course.published),
        reviewRequestedAt: course.review_requested_at,
        reviewFeedback: course.review_feedback,
        lessonCount,
        students: courseStudents,
      };
    }),
    sales: sales.map((s) => ({
      createdAt: s.created_at,
      courseTitle: s.title || 'Curso',
      amountCents: Number(s.amount_cents) || 0,
      sellerCents: Number(s.seller_cents) || 0,
      refundedAt: s.refunded_at,
    })),
    payouts: payouts.map((p) => ({
      periodYm: p.period_ym,
      amountCents: Number(p.amount_cents) || 0,
      status: p.status,
    })),
  });
}
