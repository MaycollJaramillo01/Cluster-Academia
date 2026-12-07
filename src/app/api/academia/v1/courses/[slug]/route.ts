import { catalogCourseRatings, catalogTopicsFor } from '@/lib/valux/catalog';
import { getCourseReviews, getLessonQuestions } from '@/lib/valux/course-community';
import { canReadCourse, lessonAccess, lessonOrder, ownsCourse, publishedCourse } from '@/lib/valux/data';
import { getLessonNote } from '@/lib/valux/lesson-notes';
import { parseMission, publicMission } from '@/lib/valux/mission';
import { directLessonVideo, lessonEmbed } from '@/lib/valux/video';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';
import { crm } from '@/lib/crm/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const course = await publishedCourse(slug);
  if (!course) return jsonResponse(request, { error: 'Curso no encontrado.' }, 404);

  const personId = readApiPersonId(request);
  const [enrolled, canRead, ratings, reviews] = await Promise.all([
    personId ? ownsCourse(personId, course.id) : Promise.resolve(false),
    personId ? canReadCourse(personId, course) : Promise.resolve(course.price_cents === 0),
    catalogCourseRatings([course.id]),
    getCourseReviews(course.id, personId),
  ]);

  const access = personId && canRead ? await lessonAccess(personId, course) : null;
  const ordered = lessonOrder(course.sections, course.lessons);
  const sectionTitles = new Map(course.sections.map((section) => [section.id, section.title]));
  const [topic] = catalogTopicsFor(course);
  const rating = ratings.get(course.id);

  // Cargar contenido, video y recursos de las lecciones desbloqueadas o de muestra.
  const sql = await crm();
  const lessonRows = await sql`
    SELECT id, content, video_url, mission FROM lms_lessons WHERE course_id = ${course.id}
  `;
  const detailById = new Map(
    (lessonRows as { id: string; content: string | null; video_url: string | null; mission: string | null }[]).map(
      (row) => [row.id, row],
    ),
  );
  const resourceRows = ordered.length
    ? await sql`
        SELECT id, lesson_id, title, url FROM lms_resources
        WHERE lesson_id = ANY(${ordered.map((l) => l.id)}::text[])
        ORDER BY sort_order ASC, id ASC
      `
    : [];
  const resourcesByLesson = new Map<string, { id: string; title: string; url: string }[]>();
  for (const row of resourceRows as { id: string; lesson_id: string; title: string; url: string | null }[]) {
    const list = resourcesByLesson.get(row.lesson_id) || [];
    list.push({ id: row.id, title: row.title, url: row.url || '' });
    resourcesByLesson.set(row.lesson_id, list);
  }

  const submissionByLesson = new Map<string, { response: string; status: string; feedback: string; submittedAt: string; attempt: number }>();
  if (personId && ordered.length) {
    const submissions = await sql`
      SELECT lesson_id, response, status, feedback, submitted_at, attempt
      FROM lms_assignment_submissions
      WHERE person_id = ${personId} AND lesson_id = ANY(${ordered.map((lesson) => lesson.id)}::text[])
    `;
    for (const row of submissions as { lesson_id: string; response: string | null; status: string; feedback: string | null; submitted_at: string | null; attempt: number }[]) {
      submissionByLesson.set(row.lesson_id, {
        response: row.response || '',
        status: row.status,
        feedback: row.feedback || '',
        submittedAt: row.submitted_at ? String(row.submitted_at) : '',
        attempt: Number(row.attempt) || 0,
      });
    }
  }

  const lessons = await Promise.all(
    ordered.map(async (item) => {
      const done = Boolean(access?.done.has(item.id));
      const unlocked = Boolean(access?.unlocked.has(item.id)) || item.preview_public || (course.price_cents === 0 && !personId && item.id === ordered[0]?.id);
      const raw = unlocked ? detailById.get(item.id) : undefined;
      const embed = raw?.video_url ? lessonEmbed(raw.video_url) : '';
      const direct = !embed && raw?.video_url ? directLessonVideo(raw.video_url) : '';
      const parsed = raw?.mission ? parseMission(raw.mission).mission : null;
      const shownMission = parsed && (parsed.kind === 'quiz' || parsed.kind === 'checklist') ? publicMission(parsed) : null;
      const assignment = parsed?.kind === 'assignment' ? { kind: 'assignment' as const, instructions: parsed.instructions } : null;
      const [note, questions] = unlocked && personId
        ? await Promise.all([getLessonNote(personId, item.id), getLessonQuestions(item.id, personId)])
        : [null, []];

      return {
        id: item.id,
        slug: item.slug,
        sectionId: item.section_id,
        sectionTitle: sectionTitles.get(item.section_id) || 'Contenido',
        title: item.title,
        durationMin: item.duration_min || 0,
        videoUrl: embed || direct || '',
        videoType: embed ? 'embed' : direct ? 'direct' : 'none',
        content: raw?.content || '',
        previewPublic: Boolean(item.preview_public),
        completed: done,
        locked: !unlocked,
        resources: unlocked
          ? (resourcesByLesson.get(item.id) || []).map((resource) => ({
              id: resource.id,
              title: resource.title,
              url: resource.url.startsWith('privado:') ? '' : resource.url,
              downloadPath: `/api/academia/v1/downloads/recurso/${encodeURIComponent(resource.id)}`,
            }))
          : [],
        mission: shownMission || (unlocked ? assignment : null),
        submission: unlocked && assignment ? submissionByLesson.get(item.id) || null : null,
        note: note?.body || '',
        noteVersion: note?.version || '',
        questions: questions.map((q) => ({
          id: String(q.id),
          authorName: 'Tú',
          body: String(q.question || ''),
          answer: String(q.answer || ''),
          createdAt: q.created_at ? String(q.created_at) : '',
        })),
      };
    }),
  );

  const minutes = course.lessons.reduce((sum, item) => sum + (item.duration_min || 0), 0);
  const completedLessons = lessons.filter((item) => item.completed).length;
  const hasCourse = Boolean(enrolled || (personId && canRead && course.price_cents > 0));

  return jsonResponse(request, {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    teacherName: course.teacher_name || 'Cluster Academia',
    topicId: topic?.id || 'marketing',
    topicLabel: topic?.label || 'Marketing y Pauta',
    priceCents: course.price_cents,
    minutes,
    lessonCount: course.lessons.length,
    ratingAverage: rating?.average ?? reviews.average ?? 5.0,
    ratingCount: rating?.count ?? reviews.count ?? 0,
    coverUrl: course.cover_url || '',
    enrolled: hasCourse,
    completedLessons,
    outcomes: course.learning_outcomes || [],
    audience: course.audience || '',
    prerequisites: course.prerequisites || '',
    bump: !hasCourse && course.bump ? { title: course.bump.title, priceCents: course.bump.cents } : null,
    upsell: enrolled && course.upsell ? { slug: course.upsell.slug, title: course.upsell.title, priceCents: course.upsell.cents } : null,
    reviews: (reviews.reviews as { rating: number; body: string }[]).map((item) => ({
      rating: Number(item.rating) || 0,
      body: String(item.body || ''),
    })),
    ownReview: reviews.own
      ? {
          rating: Number(reviews.own.rating) || 0,
          body: String(reviews.own.body || ''),
          status: String(reviews.own.status || ''),
        }
      : null,
    canReview: reviews.eligible,
    lessons,
  });
}
