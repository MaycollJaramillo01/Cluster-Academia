import type { NeonQueryFunctionInTransaction, NeonQueryInTransaction } from '@neondatabase/serverless';
import { crm } from '@/lib/crm/db';
import { getCourse } from '@/lib/crm/lms';
import { staffRole } from '@/lib/crm/session';
import { getPerson } from '@/lib/valux/data';
import { parseMission } from '@/lib/valux/mission';
import { bunnyVideo, validLessonVideo } from '@/lib/valux/video';

type Editor = { teacherId: string | null };
type AuthoringSql = NeonQueryFunctionInTransaction<false, false>;

export class EditorError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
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
  return slug || 'clase';
}

function positive(raw: unknown) {
  if (raw == null || raw === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

export async function openEditor(personId: string, courseId: string): Promise<Editor> {
  const person = await getPerson(personId);
  if (!person?.is_active) throw new EditorError('Cuenta inactiva.', 403);
  const role = await staffRole(person.email);
  if (role !== 'profesor' && role !== 'contenido' && role !== 'superadmin') {
    throw new EditorError('Esta sección es exclusiva para maestros.', 403);
  }
  if (role === 'superadmin' || role === 'contenido') return { teacherId: null };
  const sql = await crm();
  const rows = await sql`
    SELECT c.id FROM lms_courses c
    LEFT JOIN lms_courses original ON original.id = c.revision_of
    WHERE c.id = ${courseId} AND c.teacher_id = ${person.id}
      AND (c.revision_of IS NULL OR original.teacher_id = c.teacher_id)
  `;
  if (!rows.length) throw new EditorError('No puedes editar este curso.', 403);
  return { teacherId: person.id };
}

async function mutate(editor: Editor, courseId: string, change: (tx: AuthoringSql, allowed: NeonQueryInTransaction) => NeonQueryInTransaction) {
  const sql = await crm();
  const teacherId = editor.teacherId;
  const [updated, work] = await sql.transaction((tx) => {
    const editable = tx`id = ${courseId} AND (${teacherId}::text IS NULL OR (teacher_id = ${teacherId} AND NOT published AND review_requested_at IS NULL))`;
    return [
      tx`UPDATE lms_courses SET authoring_version = authoring_version + 1,
        review_requested_at = CASE WHEN NOT published THEN NULL ELSE review_requested_at END
        WHERE ${editable} RETURNING id`,
      change(tx, tx`EXISTS (SELECT FROM lms_courses WHERE ${editable})`),
    ];
  });
  if (!updated.length) throw new EditorError('El curso no se puede editar en este estado.', 409);
  return work;
}

export async function editorCourse(personId: string, courseId: string) {
  await openEditor(personId, courseId);
  const detail = await getCourse(courseId);
  if (!detail) throw new EditorError('Curso no encontrado.', 404);
  const { course, sections, lessons } = detail;
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    priceCents: course.price_cents,
    published: course.published,
    coverUrl: course.cover_url || '',
    learningOutcomes: course.learning_outcomes,
    audience: course.audience,
    prerequisites: course.prerequisites,
    reviewRequestedAt: course.review_requested_at,
    reviewFeedback: course.review_feedback,
    sections: sections.map((section) => ({
      id: section.id,
      title: section.title,
      sortOrder: section.sort_order,
      lessons: lessons
        .filter((lesson) => lesson.section_id === section.id)
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          slug: lesson.slug,
          durationMin: lesson.duration_min,
          previewPublic: lesson.preview_public,
          hasMission: Boolean(lesson.mission),
        })),
    })),
    looseLessons: lessons
      .filter((lesson) => !lesson.section_id)
      .map((lesson) => ({ id: lesson.id, title: lesson.title })),
  };
}

export async function savePresentation(personId: string, courseId: string, input: {
  title: string;
  description: string;
  learningOutcomes: string;
  audience: string;
  prerequisites: string;
}) {
  const editor = await openEditor(personId, courseId);
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 4) throw new EditorError('Escribe un título de al menos 4 caracteres.', 400);
  if (!description) throw new EditorError('La descripción es obligatoria.', 400);
  await mutate(editor, courseId, (tx, allowed) => tx`
    UPDATE lms_courses SET title = ${title}, description = ${description},
      learning_outcomes = ${input.learningOutcomes.trim()},
      audience = ${input.audience.trim()},
      prerequisites = ${input.prerequisites.trim()}
    WHERE id = ${courseId} AND ${allowed}
  `);
  return editorCourse(personId, courseId);
}

export async function addSection(personId: string, courseId: string, title: string) {
  const editor = await openEditor(personId, courseId);
  const name = title.trim();
  if (name.length < 2) throw new EditorError('El módulo necesita un título.', 400);
  await mutate(editor, courseId, (tx, allowed) => tx`
    INSERT INTO lms_sections (id, course_id, title, sort_order)
    SELECT ${crypto.randomUUID()}, ${courseId}, ${name},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM lms_sections WHERE course_id = ${courseId})
    WHERE ${allowed}
  `);
  return editorCourse(personId, courseId);
}

export async function renameSection(personId: string, courseId: string, sectionId: string, title: string) {
  const editor = await openEditor(personId, courseId);
  const name = title.trim();
  if (name.length < 2) throw new EditorError('El módulo necesita un título.', 400);
  const work = await mutate(editor, courseId, (tx, allowed) => tx`
    UPDATE lms_sections SET title = ${name}
    WHERE id = ${sectionId} AND course_id = ${courseId} AND ${allowed}
    RETURNING id
  `);
  if (!Array.isArray(work) || !work.length) throw new EditorError('No encontramos ese módulo.', 404);
  return editorCourse(personId, courseId);
}

export async function removeSection(personId: string, courseId: string, sectionId: string) {
  const editor = await openEditor(personId, courseId);
  const sql = await crm();
  const lessons = await sql`SELECT id FROM lms_lessons WHERE course_id = ${courseId} AND section_id = ${sectionId} LIMIT 1`;
  if (lessons.length) throw new EditorError('Vacía el módulo antes de eliminarlo.', 409);
  const work = await mutate(editor, courseId, (tx, allowed) => tx`
    DELETE FROM lms_sections WHERE id = ${sectionId} AND course_id = ${courseId} AND ${allowed} RETURNING id
  `);
  if (!Array.isArray(work) || !work.length) throw new EditorError('No encontramos ese módulo.', 404);
  return editorCourse(personId, courseId);
}

export async function addLesson(personId: string, courseId: string, sectionId: string, title: string) {
  const editor = await openEditor(personId, courseId);
  const name = title.trim();
  if (name.length < 2) throw new EditorError('La clase necesita un título.', 400);
  const id = crypto.randomUUID();
  const base = slugify(name);
  const work = await mutate(editor, courseId, (tx, allowed) => tx`
    INSERT INTO lms_lessons (id, course_id, section_id, slug, title, sort_order)
    SELECT ${id}, ${courseId}, ${sectionId}, CASE WHEN EXISTS (
      SELECT FROM lms_lessons WHERE course_id = ${courseId} AND slug = ${base}
    ) THEN ${`${base.slice(0, 50)}-${id.slice(0, 8)}`} ELSE ${base} END,
      ${name},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM lms_lessons WHERE course_id = ${courseId})
    WHERE ${allowed} AND EXISTS (SELECT FROM lms_sections WHERE id = ${sectionId} AND course_id = ${courseId})
    RETURNING id
  `);
  if (!Array.isArray(work) || !work.length) throw new EditorError('No encontramos ese módulo.', 404);
  return { id, course: await editorCourse(personId, courseId) };
}

export async function readLesson(personId: string, courseId: string, lessonId: string) {
  await openEditor(personId, courseId);
  const sql = await crm();
  const rows = await sql`
    SELECT id, title, content, video_url, duration_min, mission, preview_public, section_id, source_id
    FROM lms_lessons WHERE id = ${lessonId} AND course_id = ${courseId}
  `;
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) throw new EditorError('Clase no encontrada.', 404);
  return {
    id: String(row.id),
    title: String(row.title || ''),
    content: String(row.content || ''),
    videoUrl: row.video_url ? String(row.video_url) : '',
    durationMin: row.duration_min == null ? null : Number(row.duration_min),
    mission: String(row.mission || ''),
    previewPublic: row.preview_public === true || row.preview_public === 't',
    sectionId: row.section_id ? String(row.section_id) : '',
    locked: Boolean(row.source_id),
  };
}

export async function saveLesson(personId: string, courseId: string, lessonId: string, input: {
  title: string;
  content: string;
  videoUrl: string;
  durationMin: number | null;
  mission: string;
  previewPublic: boolean;
  sectionId: string;
}) {
  const editor = await openEditor(personId, courseId);
  const title = input.title.trim();
  if (title.length < 2) throw new EditorError('La clase necesita un título.', 400);
  const video = input.videoUrl.trim();
  if (video && !validLessonVideo(video)) throw new EditorError('El video no es un enlace válido.', 400);
  if (input.previewPublic && bunnyVideo(video)) throw new EditorError('Una clase de muestra no puede usar un video privado.', 400);
  const mission = input.mission.trim();
  if (mission.length > 24000 || parseMission(mission).errors.length) throw new EditorError('La actividad de la clase no es válida.', 400);
  const section = input.sectionId.trim() || null;
  const work = await mutate(editor, courseId, (tx, allowed) => tx`
    UPDATE lms_lessons l
    SET title = ${title},
      content = ${input.content},
      video_url = ${video || null},
      section_id = ${section},
      duration_min = ${positive(input.durationMin)},
      mission = ${mission},
      preview_public = ${input.previewPublic},
      sort_order = CASE WHEN section_id IS DISTINCT FROM ${section}::text THEN
        (SELECT COALESCE(max(other.sort_order), 0) + 1 FROM lms_lessons other
          WHERE other.course_id = l.course_id AND other.section_id IS NOT DISTINCT FROM ${section}::text)
        ELSE sort_order END
    WHERE l.id = ${lessonId} AND l.course_id = ${courseId} AND ${allowed}
      AND (${section}::text IS NULL OR EXISTS (SELECT FROM lms_sections WHERE id = ${section} AND course_id = ${courseId}))
    RETURNING l.id
  `);
  if (!Array.isArray(work) || !work.length) throw new EditorError('No se pudo guardar la clase.', 409);
  return readLesson(personId, courseId, lessonId);
}

export async function removeLesson(personId: string, courseId: string, lessonId: string) {
  const editor = await openEditor(personId, courseId);
  const work = await mutate(editor, courseId, (tx, allowed) => tx`
    DELETE FROM lms_lessons
    WHERE id = ${lessonId} AND course_id = ${courseId} AND source_id IS NULL AND ${allowed}
    RETURNING id
  `);
  if (!Array.isArray(work) || !work.length) throw new EditorError('Esta clase ya está publicada y no se puede borrar.', 409);
  return editorCourse(personId, courseId);
}
