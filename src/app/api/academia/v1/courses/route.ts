import { catalogCourseRatings, catalogSearchText, catalogTopicsFor, courseTopics, matchesCourseTopic } from '@/lib/valux/catalog';
import { myCourses, publishedCourses } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  const tipo = url.searchParams.get('tipo') || '';
  const categoria = url.searchParams.get('categoria') || '';
  const topicFilter = courseTopics.find((item) => item.id === categoria);
  const personId = readApiPersonId(request);

  const [all, mine] = await Promise.all([
    publishedCourses(),
    personId ? myCourses(personId) : Promise.resolve([]),
  ]);
  const mineBySlug = new Map(mine.map((item) => [item.slug, item]));
  const ratings = await catalogCourseRatings(all.map((item) => item.id));
  const terms = catalogSearchText(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

  const filtered = all.filter((course) => {
    if (tipo === 'gratis' && course.price_cents > 0) return false;
    if (tipo === 'pago' && course.price_cents === 0) return false;
    if (topicFilter && !matchesCourseTopic(course, topicFilter)) return false;
    if (!terms.length) return true;
    const words = catalogSearchText(`${course.title} ${course.teacher_name} ${course.description}`).split(/[^\p{L}\p{N}]+/u);
    return terms.every((term) => words.some((word) => (term.length <= 2 ? word === term : word.startsWith(term))));
  });

  const payload = filtered.map((course) => {
    const [topic] = catalogTopicsFor(course);
    const rating = ratings.get(course.id);
    const enrolled = mineBySlug.get(course.slug);
    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      description: course.description,
      teacherName: course.teacher_name || 'Cluster Academia',
      topicId: topic?.id || 'marketing',
      topicLabel: topic?.label || 'Marketing y Pauta',
      priceCents: course.price_cents,
      minutes: course.minutes || 0,
      lessonCount: course.lessons || 0,
      ratingAverage: rating?.average ?? 5.0,
      ratingCount: rating?.count ?? 0,
      coverUrl: course.cover_url || '',
      enrolled: Boolean(enrolled?.available),
      completedLessons: enrolled?.done ?? 0,
      outcomes: [],
    };
  });

  return jsonResponse(request, payload);
}
