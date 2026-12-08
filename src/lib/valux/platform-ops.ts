import { after } from 'next/server';
import { put } from '@vercel/blob';
import { crm } from '@/lib/crm/db';
import { getCourse, listCourseReviewRequests } from '@/lib/crm/lms';
import { courseReviewIssues } from '@/lib/crm/course-review';
import { publishCourseRevision } from '@/lib/crm/course-revisions';
import { courseLessonReports, courseStudentProgress } from '@/lib/crm/course-reports';
import { canDo, type Area, type StaffRole } from '@/lib/crm/roles';
import { staffRole } from '@/lib/crm/session';
import { listCourseAssignments } from '@/lib/valux/assignments';
import { cleanCode, listCoupons } from '@/lib/valux/coupons';
import { getPerson, listPeople, listPosts } from '@/lib/valux/data';
import { trackEvent } from '@/lib/valux/events';
import { fulfillApprovedTransfer } from '@/lib/valux/transfer-fulfillment';
import { listTransfers } from '@/lib/valux/transfers';
import { validLessonVideo } from '@/lib/valux/video';
import { jsonResponse, readApiPersonId } from '@/lib/valux/api-v1';
import { sendAcademiaMail } from '@/lib/valux/mail';

export class OpsError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type Actor = { personId: string; email: string; role: StaffRole; teacherId: string | null };

function scheduleAnnouncement(title: string, slug: string) {
  const send = () => announcePost(title, slug).catch((error) => console.error('[academia] aviso del blog:', error));
  try {
    after(send);
  } catch {
    void send();
  }
}

async function announcePost(title: string, slug: string) {
  const sql = await crm();
  const rows = await sql`SELECT email FROM valux_newsletter WHERE unsubscribed_at IS NULL`;
  const base = (process.env.ACADEMIA_BASE_URL || '').replace(/\/$/, '');
  const link = base ? `${base}/academia/blog/${slug}` : `/academia/blog/${slug}`;
  for (const row of rows) {
    const email = String((row as { email?: string }).email || '').trim().toLowerCase();
    if (!email.includes('@')) continue;
    await sendAcademiaMail(email, `Nueva nota: ${title}`, `Publicamos una nota en la academia:\n\n${title}\n${link}\n`, `blog:${slug}:${email}`);
  }
}

function slugify(value: string) {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return slug || 'nota';
}

export async function actor(personId: string): Promise<Actor> {
  const person = await getPerson(personId);
  if (!person?.is_active) throw new OpsError('Cuenta inactiva.', 403);
  const role = await staffRole(person.email);
  if (!role) throw new OpsError('No tienes acceso al panel.', 403);
  return { personId: person.id, email: person.email, role, teacherId: role === 'profesor' ? person.id : null };
}

export function allow(who: Actor, area: Area) {
  if (!canDo(who.role, area)) throw new OpsError('No tienes permiso para esta acción.', 403);
}

async function ownCourse(who: Actor, courseId: string) {
  allow(who, 'curso');
  if (who.role !== 'profesor') return;
  const sql = await crm();
  const rows = await sql`
    SELECT c.id FROM lms_courses c
    LEFT JOIN lms_courses original ON original.id = c.revision_of
    WHERE c.id = ${courseId} AND c.teacher_id = ${who.personId}
      AND (c.revision_of IS NULL OR original.teacher_id = c.teacher_id)
  `;
  if (!rows.length) throw new OpsError('No puedes gestionar este curso.', 403);
}

async function editable(who: Actor, courseId: string) {
  await ownCourse(who, courseId);
  const teacherId = who.teacherId;
  const sql = await crm();
  const rows = await sql`
    SELECT id FROM lms_courses
    WHERE id = ${courseId}
      AND (${teacherId}::text IS NULL OR (teacher_id = ${teacherId} AND NOT published AND review_requested_at IS NULL))
  `;
  if (!rows.length) throw new OpsError('El curso no se puede editar en este estado.', 409);
}

async function touch(who: Actor, courseId: string) {
  await editable(who, courseId);
  const teacherId = who.teacherId;
  const sql = await crm();
  const rows = await sql`
    UPDATE lms_courses SET authoring_version = authoring_version + 1,
      review_requested_at = CASE WHEN NOT published THEN NULL ELSE review_requested_at END
    WHERE id = ${courseId}
      AND (${teacherId}::text IS NULL OR (teacher_id = ${teacherId} AND NOT published AND review_requested_at IS NULL))
    RETURNING id
  `;
  if (!rows.length) throw new OpsError('El curso no se puede editar en este estado.', 409);
}

export async function manageResponse(request: Request, work: (personId: string) => Promise<unknown>) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);
  try {
    return jsonResponse(request, await work(personId));
  } catch (error) {
    if (error instanceof OpsError) return jsonResponse(request, { error: error.message }, error.status);
    throw error;
  }
}

export async function manageHome(personId: string) {
  const who = await actor(personId);
  const reviews = canDo(who.role, 'contenido') || who.role === 'superadmin' ? await listCourseReviewRequests() : [];
  return {
    role: who.role,
    areas: {
      content: canDo(who.role, 'contenido'),
      finance: canDo(who.role, 'finanzas'),
      courses: canDo(who.role, 'curso'),
      publish: canDo(who.role, 'crm'),
    },
    reviews: reviews.map((item) => ({
      id: item.id,
      title: item.title,
      teacher: item.teacher,
      lessons: item.lessons,
      revision: item.revision,
      requestedAt: item.requestedAt,
    })),
  };
}

export async function publishManagedCourse(personId: string, courseId: string, state: 'publish' | 'draft') {
  const who = await actor(personId);
  allow(who, 'crm');
  const sql = await crm();
  if (state === 'draft') {
    await sql`UPDATE lms_courses SET published = false, review_requested_at = NULL WHERE id = ${courseId}`;
    return { ok: true, id: courseId };
  }
  const detail = await getCourse(courseId);
  if (!detail) throw new OpsError('Curso no encontrado.', 404);
  if (detail.course.published) return { ok: true, id: courseId };
  const issues = courseReviewIssues(detail);
  if (issues.length) throw new OpsError(issues[0], 400);
  if ((detail.course.teacher_id || detail.course.revision_of) && !detail.course.review_requested_at) {
    throw new OpsError('El curso todavía no está en revisión.', 409);
  }
  if (detail.course.revision_of) {
    const origin = detail.course.revision_of;
    const ok = await publishCourseRevision(courseId, origin, detail.course.authoring_version);
    if (!ok) throw new OpsError('La versión cambió. Vuelve a abrir el curso.', 409);
    return { ok: true, id: origin };
  }
  const published = await sql`
    UPDATE lms_courses SET published = true, review_requested_at = NULL, review_feedback = ''
    WHERE id = ${courseId} AND authoring_version = ${detail.course.authoring_version} AND NOT published
      AND (teacher_id IS NULL OR review_requested_at IS NOT NULL)
    RETURNING id
  `;
  if (!published.length) throw new OpsError('No se pudo publicar.', 409);
  return { ok: true, id: courseId };
}

export async function returnManagedReview(personId: string, courseId: string, feedback: string) {
  const who = await actor(personId);
  allow(who, 'crm');
  const note = feedback.trim();
  if (!note || note.length > 4000) throw new OpsError('Escribe las observaciones, hasta 4000 caracteres.', 400);
  const sql = await crm();
  const updated = await sql`
    UPDATE lms_courses SET review_requested_at = NULL, review_feedback = ${note}
    WHERE id = ${courseId} AND review_requested_at IS NOT NULL AND NOT published
    RETURNING id
  `;
  if (!updated.length) throw new OpsError('Este curso no está esperando revisión.', 409);
  return { ok: true };
}

const COVER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function publicBlobToken() {
  return (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN || '').trim();
}

function privateBlobToken() {
  return (process.env.ACADEMIA_PRIVATE_BLOB_READ_WRITE_TOKEN || '').trim();
}

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 80) || 'archivo';
}

function fileKind(name: string) {
  const path = name.toLowerCase().split(/[?#]/)[0];
  if (path.endsWith('.pdf')) return 'pdf';
  if (/\.(png|jpe?g|gif|webp|avif|svg)$/.test(path)) return 'imagen';
  if (/\.(mp4|webm|mov)$/.test(path)) return 'video';
  return 'archivo';
}

export async function uploadCover(personId: string, courseId: string, file: File) {
  const who = await actor(personId);
  await editable(who, courseId);
  if (!(file instanceof File) || file.size === 0) throw new OpsError('Elige una imagen para la portada.', 400);
  if (!COVER_TYPES.has(file.type) || file.size > 8 * 1024 * 1024) {
    throw new OpsError('La portada debe ser JPG, PNG, WebP o GIF de hasta 8 MB.', 400);
  }
  const key = publicBlobToken();
  if (!key) throw new OpsError('No hay almacenamiento para la portada.', 503);
  const blob = await put(`academia/portadas/${crypto.randomUUID()}-${safeFileName(file.name)}`, file, {
    access: 'public',
    token: key,
    contentType: file.type,
  }).catch(() => null);
  if (!blob) throw new OpsError('No se pudo guardar la portada.', 502);
  await touch(who, courseId);
  const sql = await crm();
  await sql`UPDATE lms_courses SET cover_url = ${blob.url} WHERE id = ${courseId}`;
  return { ok: true, coverUrl: blob.url };
}

export async function uploadResourceFile(personId: string, courseId: string, lessonId: string, title: string, file: File) {
  const who = await actor(personId);
  const cleanTitle = title.trim();
  if (cleanTitle.length < 2) throw new OpsError('El material necesita un título.', 400);
  if (!(file instanceof File) || file.size === 0) throw new OpsError('Elige un archivo.', 400);
  if (file.size > 8 * 1024 * 1024) throw new OpsError('El archivo puede pesar hasta 8 MB.', 400);
  await editable(who, courseId);
  const key = privateBlobToken();
  if (!key) throw new OpsError('No hay almacenamiento privado para los materiales.', 503);
  const pathname = `academia/materiales/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const stored = await put(pathname, file, { access: 'private', token: key, contentType: 'application/octet-stream' }).catch(() => null);
  if (!stored) throw new OpsError('No se pudo guardar el material.', 502);
  await touch(who, courseId);
  const sql = await crm();
  const rows = await sql`
    INSERT INTO lms_resources (id, lesson_id, kind, title, url, sort_order)
    SELECT ${crypto.randomUUID()}, l.id, ${fileKind(file.name)}, ${cleanTitle}, ${`privado:${pathname}`},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM lms_resources WHERE lesson_id = ${lessonId})
    FROM lms_lessons l WHERE l.id = ${lessonId} AND l.course_id = ${courseId}
    RETURNING id
  `;
  if (!rows.length) throw new OpsError('Esa clase no pertenece al curso.', 404);
  return { ok: true, id: String((rows[0] as { id: string }).id) };
}

export async function setCover(personId: string, courseId: string, coverUrl: string) {
  const who = await actor(personId);
  const url = coverUrl.trim();
  if (url && !/^https:\/\/\S{1,500}$/.test(url)) throw new OpsError('La portada tiene que ser un enlace https.', 400);
  await touch(who, courseId);
  const sql = await crm();
  await sql`UPDATE lms_courses SET cover_url = ${url || null} WHERE id = ${courseId}`;
  return { ok: true, coverUrl: url };
}

export async function moveCurriculum(personId: string, courseId: string, kind: 'section' | 'lesson', id: string, direction: 'up' | 'down') {
  const who = await actor(personId);
  await editable(who, courseId);
  const sql = await crm();
  const delta = direction === 'up' ? -1 : 1;
  const rows = kind === 'section'
    ? await sql`SELECT id FROM lms_sections WHERE course_id = ${courseId} ORDER BY sort_order, title, id`
    : await sql`
        SELECT id FROM lms_lessons
        WHERE course_id = ${courseId}
          AND section_id IS NOT DISTINCT FROM (SELECT section_id FROM lms_lessons WHERE id = ${id} AND course_id = ${courseId})
        ORDER BY sort_order, title, id
      `;
  const ids = rows.map((row) => String((row as { id: string }).id));
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return { ok: true };
  const ordered = [...ids];
  const current = ordered[index];
  ordered[index] = ordered[next];
  ordered[next] = current;
  await touch(who, courseId);
  for (let position = 0; position < ordered.length; position += 1) {
    if (kind === 'section') {
      await sql`UPDATE lms_sections SET sort_order = ${position + 1} WHERE id = ${ordered[position]} AND course_id = ${courseId}`;
    } else {
      await sql`UPDATE lms_lessons SET sort_order = ${position + 1} WHERE id = ${ordered[position]} AND course_id = ${courseId}`;
    }
  }
  return { ok: true };
}

export async function addResource(personId: string, courseId: string, input: { lessonId: string; title: string; url?: string; content?: string }) {
  const who = await actor(personId);
  const title = input.title.trim();
  const url = (input.url || '').trim();
  const content = (input.content || '').trim();
  if (title.length < 2) throw new OpsError('El material necesita un título.', 400);
  if (url && !/^https:\/\/\S{1,500}$/.test(url)) throw new OpsError('El material tiene que ser un enlace https.', 400);
  if (!url && !content) throw new OpsError('Agrega un enlace o un texto.', 400);
  if (content.length > 12000) throw new OpsError('El texto del material es demasiado largo.', 400);
  await touch(who, courseId);
  const path = url.toLowerCase().split(/[?#]/)[0];
  const kind = !url ? 'texto' : path.endsWith('.pdf') ? 'pdf'
    : /\.(png|jpe?g|gif|webp|avif|svg)$/.test(path) ? 'imagen'
    : /\.(mp4|webm|mov)$/.test(path) || validLessonVideo(url) ? 'video' : 'enlace';
  const sql = await crm();
  const rows = await sql`
    INSERT INTO lms_resources (id, lesson_id, kind, title, url, content, sort_order)
    SELECT ${crypto.randomUUID()}, l.id, ${kind}, ${title}, ${url || null}, ${content || null},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM lms_resources WHERE lesson_id = ${input.lessonId})
    FROM lms_lessons l WHERE l.id = ${input.lessonId} AND l.course_id = ${courseId}
    RETURNING id
  `;
  if (!rows.length) throw new OpsError('Esa clase no pertenece al curso.', 404);
  return { ok: true, id: String((rows[0] as { id: string }).id) };
}

export async function removeResource(personId: string, courseId: string, resourceId: string) {
  const who = await actor(personId);
  await touch(who, courseId);
  const sql = await crm();
  const rows = await sql`
    DELETE FROM lms_resources r USING lms_lessons l
    WHERE r.id = ${resourceId} AND r.lesson_id = l.id AND l.course_id = ${courseId}
    RETURNING r.id
  `;
  if (!rows.length) throw new OpsError('No encontramos ese material.', 404);
  return { ok: true };
}

export async function coursePreview(personId: string, courseId: string) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const detail = await getCourse(courseId);
  if (!detail) throw new OpsError('Curso no encontrado.', 404);
  const sql = await crm();
  const resources = await sql`
    SELECT r.id, r.lesson_id, r.title, r.kind, r.url, r.content
    FROM lms_resources r JOIN lms_lessons l ON l.id = r.lesson_id
    WHERE l.course_id = ${courseId}
    ORDER BY r.sort_order, r.title
  `;
  return {
    id: detail.course.id,
    slug: detail.course.slug,
    title: detail.course.title,
    description: detail.course.description,
    coverUrl: detail.course.cover_url || '',
    published: detail.course.published,
    lessons: detail.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      content: lesson.content,
      videoUrl: lesson.video_url || '',
      sectionId: lesson.section_id,
      resources: (resources as { id: string; lesson_id: string; title: string; kind: string; url: string | null; content: string | null }[])
        .filter((item) => item.lesson_id === lesson.id)
        .map((item) => ({ id: item.id, title: item.title, kind: item.kind, url: item.url || '', content: item.content || '' })),
    })),
    sections: detail.sections.map((section) => ({ id: section.id, title: section.title })),
  };
}

export async function courseAssignments(personId: string, courseId: string) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const rows = await listCourseAssignments(courseId);
  return rows.map((row) => ({
    lessonId: row.lesson_id,
    lessonTitle: row.lesson_title,
    personId: row.person_id,
    studentName: row.student_name,
    studentEmail: row.student_email,
    response: row.response,
    status: row.status,
    feedback: row.feedback,
    submittedAt: row.submitted_at ? String(row.submitted_at) : '',
    attempt: row.attempt,
  }));
}

export async function gradeAssignment(personId: string, courseId: string, input: {
  lessonId: string;
  studentId: string;
  attempt: number;
  decision: 'approve' | 'changes';
  feedback: string;
}) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const feedback = input.feedback.trim();
  if (feedback.length > 4000 || (input.decision === 'changes' && !feedback)) {
    throw new OpsError('Para pedir cambios escribe una observación.', 400);
  }
  if (!Number.isInteger(input.attempt) || input.attempt < 1) throw new OpsError('La entrega no es válida.', 400);
  const approval = input.decision === 'approve';
  const sql = await crm();
  const [reviewed] = await sql`
    WITH reviewed AS (
      UPDATE lms_assignment_submissions a SET status = ${approval ? 'aprobada' : 'cambios'},
        feedback = ${feedback}, reviewed_at = now(), reviewed_by = ${who.email}
      FROM lms_lessons l JOIN lms_courses c ON c.id = l.course_id
      WHERE a.lesson_id = l.id AND l.id = ${input.lessonId} AND c.id = ${courseId} AND c.published
        AND (${who.teacherId}::text IS NULL OR c.teacher_id = ${who.teacherId})
        AND lower(btrim(split_part(l.mission, chr(10), 1), chr(13))) = '[tarea]'
        AND a.person_id = ${input.studentId} AND a.status = 'pendiente' AND a.attempt = ${input.attempt}
      RETURNING l.id AS lesson_id, a.person_id, c.id AS course_id, c.price_cents, l.points
    ), enrolled AS (
      INSERT INTO lms_enrollments (id, course_id, person_id)
      SELECT ${crypto.randomUUID()}, course_id, person_id FROM reviewed WHERE ${approval}::boolean AND price_cents <= 0
      ON CONFLICT (course_id, person_id) WHERE person_id IS NOT NULL DO NOTHING
    ), completed AS (
      INSERT INTO lms_progress (id, person_id, lesson_id, completed_at, graded_at, score)
      SELECT ${crypto.randomUUID()}, person_id, lesson_id, now(), now(), 100 FROM reviewed WHERE ${approval}::boolean
      ON CONFLICT (person_id, lesson_id) WHERE person_id IS NOT NULL DO UPDATE SET
        completed_at = COALESCE(lms_progress.completed_at, EXCLUDED.completed_at), graded_at = EXCLUDED.graded_at, score = EXCLUDED.score
    ), awarded AS (
      INSERT INTO lms_xp (person_id, lesson_id, xp)
      SELECT person_id, lesson_id, GREATEST(points, 0) FROM reviewed WHERE ${approval}::boolean
      ON CONFLICT (person_id, lesson_id) DO NOTHING
    )
    SELECT points FROM reviewed
  `;
  if (!reviewed) throw new OpsError('Esa entrega ya no está pendiente.', 409);
  if (approval) {
    await trackEvent('lesson_completed', { id: `lesson_completed:${input.studentId}:${input.lessonId}`, personId: input.studentId, data: { lesson: input.lessonId } });
    await trackEvent('mission_validated', { id: `mission_validated:${input.studentId}:${input.lessonId}`, personId: input.studentId, data: { lesson: input.lessonId, xp: Number((reviewed as { points?: number }).points) || 0 } });
  }
  return { ok: true };
}

export async function courseReport(personId: string, courseId: string) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const [lessons, students] = await Promise.all([courseLessonReports(courseId), courseStudentProgress(courseId)]);
  return {
    lessons: (lessons as { id: string; title: string; section: string | null; started: number; finished: number; stalled: number; attempts: number; passed: number; average: number | null }[]).map((row) => ({
      id: row.id,
      title: row.title,
      section: row.section || '',
      started: Number(row.started) || 0,
      finished: Number(row.finished) || 0,
      stalled: Number(row.stalled) || 0,
      attempts: Number(row.attempts) || 0,
      passed: Number(row.passed) || 0,
      average: row.average == null ? null : Number(row.average),
    })),
    students: (students as { student: string; enrolled: string; lessons: number; completed: number; last_completion: string | null }[]).map((row) => ({
      name: row.student,
      enrolled: row.enrolled || '',
      lessons: Number(row.lessons) || 0,
      completed: Number(row.completed) || 0,
      lastCompletion: row.last_completion || '',
    })),
  };
}

export async function courseCommunity(personId: string, courseId: string) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const sql = await crm();
  const [questions, reviews] = await Promise.all([
    sql`
      SELECT q.id, q.question, q.answer, l.title AS lesson_title, v.name AS student_name
      FROM lms_lesson_questions q
      JOIN lms_lessons l ON l.id = q.lesson_id
      JOIN valux_people v ON v.id = q.person_id
      WHERE l.course_id = ${courseId}
      ORDER BY q.answered_at NULLS FIRST, q.created_at DESC
    `,
    sql`
      SELECT r.person_id, r.rating, r.body, r.status, r.updated_at::text AS version, v.name AS student_name
      FROM lms_course_reviews r JOIN valux_people v ON v.id = r.person_id
      WHERE r.course_id = ${courseId}
      ORDER BY r.updated_at DESC
    `,
  ]);
  return {
    questions: (questions as { id: string; question: string; answer: string | null; lesson_title: string; student_name: string }[]).map((row) => ({
      id: row.id,
      question: row.question,
      answer: row.answer || '',
      lessonTitle: row.lesson_title,
      studentName: row.student_name,
    })),
    reviews: (reviews as { person_id: string; rating: number; body: string; status: string; version: string; student_name: string }[]).map((row) => ({
      personId: row.person_id,
      rating: Number(row.rating) || 0,
      body: row.body || '',
      status: row.status,
      version: row.version || '',
      studentName: row.student_name,
    })),
  };
}

export async function answerQuestion(personId: string, courseId: string, questionId: string, answer: string) {
  const who = await actor(personId);
  await ownCourse(who, courseId);
  const text = answer.trim();
  if (text.length < 2 || text.length > 4000) throw new OpsError('Escribe una respuesta.', 400);
  const sql = await crm();
  const rows = await sql`
    UPDATE lms_lesson_questions q SET answer = ${text}, answered_at = now(), answered_by = ${who.email}
    FROM lms_lessons l JOIN lms_courses c ON c.id = l.course_id
    WHERE q.id = ${questionId} AND q.lesson_id = l.id AND c.id = ${courseId}
      AND (${who.teacherId}::text IS NULL OR c.teacher_id = ${who.teacherId})
    RETURNING q.id
  `;
  if (!rows.length) throw new OpsError('No encontramos esa pregunta.', 404);
  return { ok: true };
}

export async function moderateReview(personId: string, courseId: string, studentId: string, status: 'publicada' | 'oculta', version: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const sql = await crm();
  const rows = await sql`
    UPDATE lms_course_reviews SET status = ${status}, updated_at = now()
    WHERE course_id = ${courseId} AND person_id = ${studentId} AND updated_at::text = ${version}
    RETURNING person_id
  `;
  if (!rows.length) throw new OpsError('La reseña cambió. Vuelve a abrirla.', 409);
  return { ok: true };
}

export async function listManagedCoupons(personId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const coupons = await listCoupons();
  return coupons.map((item) => ({
    code: item.code,
    percent: item.percent,
    amountCents: item.amount_cents,
    courseId: item.course_id || '',
    courseTitle: item.course_title,
    maxUses: item.max_uses,
    uses: item.uses,
    expiresAt: item.expires_at || '',
    active: item.active,
  }));
}

export async function saveManagedCoupon(personId: string, input: {
  code: string;
  percent: number;
  amountCents: number;
  courseId?: string;
  maxUses?: number | null;
  expiresAt?: string;
  active?: boolean;
}) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const code = cleanCode(input.code);
  const percent = Math.max(0, Math.min(100, Math.round(input.percent || 0)));
  const amount = Math.max(0, Math.round(input.amountCents || 0));
  if (!code || (!percent && !amount)) throw new OpsError('El cupón necesita un código y un descuento.', 400);
  const maxUses = input.maxUses && input.maxUses > 0 ? Math.round(input.maxUses) : null;
  const endsRaw = (input.expiresAt || '').trim();
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(endsRaw) ? new Date(`${endsRaw}T23:59:59-06:00`).toISOString() : null;
  const sql = await crm();
  await sql`
    INSERT INTO valux_coupons (code, percent, amount_cents, course_id, max_uses, expires_at, active)
    VALUES (${code}, ${percent}, ${percent ? 0 : amount}, ${input.courseId || null}, ${maxUses}, ${expires}, ${input.active !== false})
    ON CONFLICT (code) DO UPDATE SET
      percent = EXCLUDED.percent, amount_cents = EXCLUDED.amount_cents, course_id = EXCLUDED.course_id,
      max_uses = EXCLUDED.max_uses, expires_at = EXCLUDED.expires_at, active = EXCLUDED.active
  `;
  return { ok: true, code };
}

export async function listManagedTransfers(personId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const rows = await listTransfers('pendiente');
  const approving = await listTransfers('aprobando');
  return [...rows, ...approving].map((item) => ({
    id: item.id,
    reference: item.reference,
    description: item.description,
    buyerName: item.buyer_name,
    buyerEmail: item.buyer_email,
    amountCents: item.amount_cents,
    status: item.status,
    bankRef: item.bank_ref,
    receiptUrl: item.receipt_url,
  }));
}

export async function decideTransfer(personId: string, input: { id: string; decision: 'approve' | 'reject'; bankRef?: string; note?: string }) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const sql = await crm();
  if (input.decision === 'reject') {
    await sql`
      UPDATE valux_transfers SET status = 'rechazada', note = ${input.note?.trim() || null}, reviewed_at = now()
      WHERE id = ${input.id} AND status IN ('pendiente', 'vencida', 'aprobando')
    `;
    return { ok: true };
  }
  const bankRef = (input.bankRef || '').trim();
  if (!bankRef || bankRef.length > 120) throw new OpsError('Anota el número de operación del banco.', 400);
  const normalized = bankRef.toUpperCase();
  const [, rows] = await sql.transaction((tx) => [
    tx`SELECT pg_advisory_xact_lock(hashtextextended(${'transferencia-banco:' + normalized}, 0))`,
    tx`UPDATE valux_transfers SET status = 'aprobando', bank_ref = ${bankRef}, reviewed_at = now()
      WHERE id = ${input.id} AND status IN ('pendiente', 'vencida', 'aprobando')
        AND NOT EXISTS (SELECT FROM valux_transfers other WHERE other.id <> ${input.id}
          AND other.status IN ('aprobando', 'aprobada', 'reembolsada') AND upper(btrim(other.bank_ref)) = ${normalized})
      RETURNING id`,
  ]);
  if (!rows.length) throw new OpsError('Ese número de banco ya se usó o la transferencia ya no está pendiente.', 409);
  const granted = await fulfillApprovedTransfer(input.id);
  if (!granted) throw new OpsError('No se pudo entregar el acceso. La transferencia quedó en aprobación.', 409);
  return { ok: true };
}

export async function listManagedPeople(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const people = await listPeople();
  return people.map((person) => ({
    id: person.id,
    name: person.name,
    email: person.email,
    role: person.role,
    active: person.is_active,
  }));
}

export async function updateManagedPerson(personId: string, input: { id: string; role: string; active: boolean }) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const allowed = ['usuario', 'suscriptor', 'asociado', 'profesor', 'junta'];
  if (!allowed.includes(input.role)) throw new OpsError('Ese rol no existe.', 400);
  const sql = await crm();
  const rows = await sql`
    UPDATE valux_people SET role = ${input.role}, is_active = ${input.active} WHERE id = ${input.id} RETURNING id
  `;
  if (!rows.length) throw new OpsError('No encontramos a esa persona.', 404);
  return { ok: true };
}

export async function enrollManagedPerson(personId: string, courseId: string, studentId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const sql = await crm();
  await sql`
    INSERT INTO lms_enrollments (id, course_id, person_id, manual_access)
    SELECT ${crypto.randomUUID()}, ${courseId}, id, true FROM valux_people WHERE id = ${studentId}
    ON CONFLICT (course_id, person_id) WHERE person_id IS NOT NULL DO UPDATE SET manual_access = true
  `;
  return { ok: true };
}

export async function listManagedPosts(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const posts = await listPosts();
  return posts.map((post) => ({
    id: post.id,
    title: post.title,
    slug: post.slug,
    status: post.status,
    excerpt: post.excerpt || '',
  }));
}

export async function saveManagedPost(personId: string, input: { id?: string; title: string; excerpt?: string; body?: string; published?: boolean }) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const title = input.title.trim();
  if (title.length < 4) throw new OpsError('La nota necesita un título.', 400);
  const status = input.published ? 'publicado' : 'pendiente';
  const sql = await crm();
  if (input.id) {
    const [before] = await sql`SELECT status, slug FROM valux_posts WHERE id = ${input.id}`;
    const rows = await sql`
      UPDATE valux_posts SET title = ${title}, excerpt = ${input.excerpt || ''}, body = ${input.body || ''},
        status = ${status}, published_at = CASE WHEN ${status} = 'publicado' THEN COALESCE(published_at, now()) ELSE published_at END
      WHERE id = ${input.id} RETURNING id
    `;
    if (!rows.length || !before) throw new OpsError('No encontramos esa nota.', 404);
    if (status === 'publicado' && String((before as { status?: string }).status) !== 'publicado') {
      scheduleAnnouncement(title, String((before as { slug?: string }).slug || ''));
    }
    return { ok: true, id: input.id };
  }
  let slug = slugify(title);
  let n = 1;
  while ((await sql`SELECT id FROM valux_posts WHERE slug = ${slug}`).length) {
    n += 1;
    slug = `${slugify(title).slice(0, 50)}-${n}`;
  }
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO valux_posts (id, slug, author_id, title, excerpt, body, status, published_at)
    VALUES (${id}, ${slug}, ${who.personId}, ${title}, ${input.excerpt || ''}, ${input.body || ''}, ${status},
      CASE WHEN ${status} = 'publicado' THEN now() ELSE NULL END)
  `;
  if (status === 'publicado') scheduleAnnouncement(title, slug);
  return { ok: true, id };
}

export async function listManagedChallenges(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const sql = await crm();
  const rows = await sql`
    SELECT id, title, description, kind, target, course_id, bonus_xp, active, ends_at
    FROM lms_challenges ORDER BY created_at DESC
  `;
  return (rows as { id: string; title: string; description: string | null; kind: string; target: number; course_id: string | null; bonus_xp: number; active: boolean; ends_at: string | null }[]).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description || '',
    kind: row.kind,
    target: Number(row.target) || 1,
    courseId: row.course_id || '',
    bonusXp: Number(row.bonus_xp) || 0,
    active: row.active === true,
    endsAt: row.ends_at ? String(row.ends_at).slice(0, 10) : '',
  }));
}

export async function saveManagedChallenge(personId: string, input: {
  id?: string;
  title: string;
  description?: string;
  kind?: string;
  target?: number;
  courseId?: string;
  bonusXp?: number;
  active?: boolean;
  endsAt?: string;
}) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const title = input.title.trim();
  const kind = input.kind === 'misiones' || input.kind === 'curso' ? input.kind : 'xp';
  const target = kind === 'curso' ? 1 : Math.round(input.target || 0);
  if (!title || target < 1 || (kind === 'curso' && !input.courseId)) throw new OpsError('Completa el título, la meta y, si aplica, el curso.', 400);
  const ends = input.endsAt && /^\d{4}-\d{2}-\d{2}$/.test(input.endsAt) ? new Date(`${input.endsAt}T23:59:59-06:00`).toISOString() : null;
  const sql = await crm();
  if (input.id) {
    await sql`
      UPDATE lms_challenges SET title = ${title}, description = ${input.description || ''}, kind = ${kind},
        target = ${target}, course_id = ${input.courseId || null}, bonus_xp = ${Math.max(0, Math.round(input.bonusXp || 0))},
        ends_at = ${ends}, active = ${input.active !== false}
      WHERE id = ${input.id}
    `;
    return { ok: true, id: input.id };
  }
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO lms_challenges (id, title, description, kind, target, course_id, bonus_xp, ends_at, active)
    VALUES (${id}, ${title}, ${input.description || ''}, ${kind}, ${target}, ${input.courseId || null}, ${Math.max(0, Math.round(input.bonusXp || 0))}, ${ends}, ${input.active !== false})
  `;
  return { ok: true, id };
}

export async function listManagedPlans(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const sql = await crm();
  const rows = await sql`SELECT id, name, level, price_cents, benefits, active FROM valux_plans ORDER BY level`;
  return (rows as { id: string; name: string; level: number; price_cents: number; benefits: string | null; active: boolean }[]).map((row) => ({
    id: row.id,
    name: row.name,
    level: Number(row.level) || 0,
    priceCents: Number(row.price_cents) || 0,
    benefits: row.benefits || '',
    active: row.active === true,
  }));
}

export async function saveManagedPlan(personId: string, input: { id: string; name: string; priceCents: number; benefits: string; active: boolean }) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const name = input.name.trim();
  if (!input.id || name.length < 2) throw new OpsError('El plan necesita un nombre.', 400);
  const sql = await crm();
  const rows = await sql`
    UPDATE valux_plans SET name = ${name}, price_cents = ${Math.max(0, Math.round(input.priceCents || 0))},
      benefits = ${input.benefits || ''}, active = ${input.active}
    WHERE id = ${input.id} RETURNING id
  `;
  if (!rows.length) throw new OpsError('No encontramos ese plan.', 404);
  return { ok: true };
}
