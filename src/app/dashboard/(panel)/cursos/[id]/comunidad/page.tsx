import { notFound } from 'next/navigation';
import Link from 'next/link';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { AcademySubmit } from '@/components/academia/AcademySubmit';
import { Empty, Notice, PageTitle, Pill, SectionTitle, Tabs, btn, btnGhost, fieldClass, labelClass } from '@/components/dashboard/StaffUi';
import { requireCourseEditor } from '@/lib/crm/course-access';
import { crm } from '@/lib/crm/db';
import { canDo } from '@/lib/crm/roles';
import { listLessonQuestions, listReviewsForModeration } from '@/lib/valux/course-community';
import { answerLessonQuestion, hideCourseReview, publishCourseReview } from '@/lib/valux/community-actions';

const REVIEW: Record<string, { label: string; tone: 'ok' | 'wait' | 'off' }> = {
  publicada: { label: 'Publicada', tone: 'ok' },
  oculta: { label: 'Oculta', tone: 'off' },
};

export default async function CourseCommunity({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filtro?: string; resultado?: string; preguntas?: string; resenas?: string }>;
}) {
  const { id } = await params;
  const { filtro, resultado, preguntas, resenas } = await searchParams;
  const safePage = (value?: string) => {
    const page = Number(value || '1');
    return Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page : 1;
  };
  const questionPage = safePage(preguntas);
  const reviewPage = safePage(resenas);
  const { session } = await requireCourseEditor(id);
  const sql = await crm();
  const [course] = await sql`SELECT title FROM lms_courses WHERE id = ${id} AND published`;
  if (!course) notFound();
  const filter = filtro === 'respondidas' ? 'respondidas' : 'pendientes';
  const canModerate = canDo(session.role, 'contenido');
  const [questionRows, reviewRows] = await Promise.all([
    listLessonQuestions(id, filter, questionPage),
    canModerate ? listReviewsForModeration(id, reviewPage) : [],
  ]);
  const questions = questionRows.slice(0, 100);
  const reviews = reviewRows.slice(0, 100);
  const base = `/dashboard/cursos/${id}`;
  const pageUrl = (nextQuestions: number, nextReviews: number, anchor: string) => {
    const query = new URLSearchParams({ filtro: filter, preguntas: String(nextQuestions), resenas: String(nextReviews) });
    return `${base}/comunidad?${query.toString()}#${anchor}`;
  };
  return (
    <VStack gap={8} className="mx-auto w-full max-w-5xl">
      <PageTitle back={{ href: base, label: String(course.title) }} title="Comunidad del curso" />
      {resultado === 'error' ? <Notice tone="error">Comprueba el texto o vuelve a abrir el elemento. Su estado pudo haber cambiado.</Notice> : null}
      {resultado === 'ok' ? <Notice tone="ok">Respuesta guardada.</Notice> : null}
      {resultado === 'resena' ? <Notice tone="ok">Estado de la reseña actualizado.</Notice> : null}

      <VStack as="section" gap={4} aria-labelledby="bandeja">
        <SectionTitle id="bandeja" title="Preguntas por clase" />
        <Tabs label="Filtrar preguntas" items={['pendientes', 'respondidas'].map((value) => ({ href: `${base}/comunidad?filtro=${value}`, label: value === 'pendientes' ? 'Pendientes' : 'Respondidas', current: filter === value }))} />
        {questions.length ? (
          <ul className="academy-panel divide-y divide-academy-line overflow-hidden">
            {questions.map((item) => (
              <li key={item.id} className="space-y-4 p-4 sm:p-5">
                <VStack gap={1}>
                  <p className="break-words text-sm text-academy-muted">{item.lesson_title} · {item.student || 'Alumno'}</p>
                  <p className="whitespace-pre-wrap break-words font-semibold">{item.question}</p>
                </VStack>
                <form action={answerLessonQuestion} className="space-y-3">
                  <input type="hidden" name="course_id" value={id} />
                  <input type="hidden" name="question_id" value={item.id} />
                  <label className={labelClass}>Respuesta<textarea name="answer" required maxLength={4000} rows={3} className={fieldClass} defaultValue={item.answer} /></label>
                  <AcademySubmit label={item.answer ? 'Actualizar respuesta' : 'Responder'} pending="Guardando…" />
                </form>
              </li>
            ))}
          </ul>
        ) : <Empty title={`No hay preguntas ${filter}.`} />}
        <HStack gap={3} wrap="wrap" aria-label="Páginas de preguntas">
          {questionPage > 1 ? <Link className={btnGhost} href={pageUrl(questionPage - 1, reviewPage, 'bandeja')}>Anterior</Link> : null}
          <p>Página {questionPage}</p>
          {questionRows.length > 100 ? <Link className={btnGhost} href={pageUrl(questionPage + 1, reviewPage, 'bandeja')}>Siguiente</Link> : null}
        </HStack>
      </VStack>

      {canModerate ? (
        <VStack as="section" id="moderacion" gap={4} aria-labelledby="moderar">
          <SectionTitle id="moderar" title="Moderar reseñas" />
          {reviews.length ? (
            <ul className="academy-panel divide-y divide-academy-line overflow-hidden">
              {reviews.map((review) => {
                const status = REVIEW[review.status] || { label: review.status, tone: 'wait' as const };
                return (
                  <li className="space-y-3 p-4 sm:p-5" key={review.person_id}>
                    <HStack gap={3} align="center" wrap="wrap">
                      <p className="break-words font-semibold">{review.student || 'Alumno'}</p>
                      <p className="text-sm text-academy-muted">{review.rating} de 5</p>
                      <Pill tone={status.tone}>{status.label}</Pill>
                    </HStack>
                    {review.body ? <p className="whitespace-pre-wrap break-words text-sm">{review.body}</p> : null}
                    <form className="flex flex-wrap gap-2">
                      <input type="hidden" name="course_id" value={id} />
                      <input type="hidden" name="person_id" value={review.person_id} />
                      <input type="hidden" name="version" value={review.version} />
                      {review.status !== 'publicada' ? <button formAction={publishCourseReview} className={btn}>Publicar reseña</button> : null}
                      {review.status !== 'oculta' ? <button formAction={hideCourseReview} className={btnGhost}>Ocultar reseña</button> : null}
                    </form>
                  </li>
                );
              })}
            </ul>
          ) : <Empty title="Aún no hay reseñas." />}
          <HStack gap={3} wrap="wrap" aria-label="Páginas de reseñas">
            {reviewPage > 1 ? <Link className={btnGhost} href={pageUrl(questionPage, reviewPage - 1, 'moderacion')}>Anterior</Link> : null}
            <p>Página {reviewPage}</p>
            {reviewRows.length > 100 ? <Link className={btnGhost} href={pageUrl(questionPage, reviewPage + 1, 'moderacion')}>Siguiente</Link> : null}
          </HStack>
        </VStack>
      ) : null}
    </VStack>
  );
}
