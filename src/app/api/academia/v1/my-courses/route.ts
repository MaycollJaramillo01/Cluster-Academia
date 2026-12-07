import { crm } from '@/lib/crm/db';
import { catalogTopicsFor } from '@/lib/valux/catalog';
import { myCourses } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, []);

  const list = await myCourses(personId);
  const slugs = list.map((c) => c.slug);
  const metaBySlug = new Map<string, { id: string; priceCents: number; minutes: number }>();
  if (slugs.length) {
    const sql = await crm();
    const rows = await sql`
      SELECT c.id, c.slug, c.price_cents, COALESCE(SUM(l.duration_min), 0)::int AS minutes
      FROM lms_courses c
      LEFT JOIN lms_lessons l ON l.course_id = c.id
      WHERE c.slug = ANY(${slugs}::text[])
      GROUP BY c.id, c.slug, c.price_cents
    `;
    for (const row of rows as { id: string; slug: string; price_cents: number; minutes: number }[]) {
      metaBySlug.set(row.slug, {
        id: row.id,
        priceCents: Number(row.price_cents) || 0,
        minutes: Number(row.minutes) || 0,
      });
    }
  }

  const payload = list.map((course) => {
    const [topic] = catalogTopicsFor({ title: course.title, slug: course.slug });
    const meta = metaBySlug.get(course.slug);
    return {
      id: meta?.id || course.slug,
      slug: course.slug,
      title: course.title,
      description: course.nextLesson ? `Siguiente clase: ${course.nextLesson.title}` : 'Curso completado',
      teacherName: course.teacher_name || 'Cluster Academia',
      topicId: topic?.id || 'marketing',
      topicLabel: topic?.label || 'Marketing y Pauta',
      priceCents: meta?.priceCents ?? 0,
      minutes: meta?.minutes ?? 0,
      lessonCount: course.lessons,
      ratingAverage: 5.0,
      ratingCount: 0,
      coverUrl: course.cover_url || '',
      enrolled: course.available,
      completedLessons: course.done,
      outcomes: [],
    };
  });
  return jsonResponse(request, payload);
}
