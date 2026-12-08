import { useTheme } from '@/state/usePrefsStore';
import React, { useEffect, useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { RolePolicy } from '@/core/models/RolePolicy';
import {
  useAddLessonMutation,
  useAddSectionMutation,
  useRemoveLessonMutation,
  useRemoveSectionMutation,
  useRenameSectionMutation,
  useSaveCoursePresentationMutation,
  useTeacherCourseQuery,
} from '@/features/teacher/hooks/useTeacher';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { FormInput } from '@/shared/components/FormControls';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const schema = z.object({
  title: z.string().trim().min(4, 'Escribe un título de al menos 4 caracteres.').max(140),
  description: z.string().trim().min(1, 'La descripción es obligatoria.').max(4000),
  learningOutcomes: z.string().max(4000),
  audience: z.string().max(2000),
  prerequisites: z.string().max(2000),
});

type Values = z.infer<typeof schema>;

export default function TeacherCourseScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const courseId = String(params.id || '');
  const person = useAuthStore((state) => state.person);
  const query = useTeacherCourseQuery(courseId);
  const save = useSaveCoursePresentationMutation(courseId);
  const addSection = useAddSectionMutation(courseId);
  const [sectionTitle, setSectionTitle] = useState('');

  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', learningOutcomes: '', audience: '', prerequisites: '' },
  });

  useEffect(() => {
    if (!query.data) return;
    reset({
      title: query.data.title,
      description: query.data.description,
      learningOutcomes: query.data.learningOutcomes,
      audience: query.data.audience,
      prerequisites: query.data.prerequisites,
    });
  }, [query.data, reset]);

  if (!person || !RolePolicy.canAccessTeacherPanel(person.role)) {
    return (
      <Screen narrow>
        <EmptyState icon="lock-closed-outline" title="Acceso exclusivo para maestros" description="Inicia sesión con una cuenta de profesor." actionLabel="Iniciar sesión" onAction={() => router.push('/auth/login')} />
      </Screen>
    );
  }

  const course = query.data;
  const staffEditor = person.role === 'superadmin' || person.role === 'contenido';
  const locked = Boolean(course && course.published && !staffEditor);
  const inReview = Boolean(course?.reviewRequestedAt && !staffEditor);

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al abrir el editor">
        <SectionHeader
          eyebrow="Editor del curso"
          title={course?.title || 'Curso'}
          subtitle="Ficha, temario y operación del curso."
          action={<Button label="Operar" variant="secondary" onPress={() => router.push(`/manage/course/${courseId}` as Href)} />}
        />
        {query.isLoading ? (
          <CourseListSkeleton count={2} />
        ) : query.isError || !course ? (
          <ErrorFallback title="No pudimos abrir este curso" onRetry={() => query.refetch()} />
        ) : (
          <View style={styles.stack}>
            {locked ? <Text style={styles.notice}>Este curso está publicado. Un administrador puede cambiarlo; el maestro edita una revisión.</Text> : null}
            {inReview ? <Text style={styles.notice}>Está en revisión. Espera la respuesta antes de seguir editando.</Text> : null}
            {course.reviewFeedback ? (
              <Card>
                <Text style={styles.sectionTitle}>Observaciones</Text>
                <Text style={styles.body}>{course.reviewFeedback}</Text>
              </Card>
            ) : null}

            <Card style={styles.stack}>
              <Text style={styles.sectionTitle}>Ficha</Text>
              <FormInput control={control} name="title" label="Título" maxLength={140} />
              <FormInput control={control} name="description" label="Descripción" multiline />
              <FormInput control={control} name="learningOutcomes" label="Qué va a lograr" multiline />
              <FormInput control={control} name="audience" label="Para quién es" multiline />
              <FormInput control={control} name="prerequisites" label="Qué necesita antes" multiline />
              <Button
                label="Guardar ficha"
                variant="primary"
                loading={save.isPending}
                disabled={locked || inReview}
                onPress={handleSubmit((values) => save.mutate(values))}
              />
            </Card>

            <Card style={styles.stack}>
              <Text style={styles.sectionTitle}>Temario</Text>
              {course.sections.length === 0 ? <Text style={styles.body}>Todavía no hay módulos.</Text> : null}
              {course.sections.map((section) => (
                <SectionBlock
                  key={section.id}
                  courseId={courseId}
                  sectionId={section.id}
                  title={section.title}
                  lessons={section.lessons}
                  disabled={locked || inReview}
                />
              ))}
              {course.looseLessons.length ? (
                <Text style={styles.body}>Hay {course.looseLessons.length} clases fuera de un módulo. Ábrelas en la web para reubicarlas.</Text>
              ) : null}
              <NewSection
                  value={sectionTitle}
                  onChange={setSectionTitle}
                  loading={addSection.isPending}
                  disabled={locked || inReview}
                  onAdd={() => {
                    const title = sectionTitle.trim();
                    if (title.length < 2) return;
                    addSection.mutate(title, { onSuccess: () => setSectionTitle('') });
                  }}
                />
            </Card>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function NewSection({
  value,
  onChange,
  onAdd,
  loading,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  loading: boolean;
  disabled: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Text style={styles.label}>Nuevo módulo</Text>
        <TextInputShim value={value} onChange={onChange} placeholder="Nombre del módulo" />
      </View>
      <Button label="Agregar módulo" variant="dark" loading={loading} disabled={disabled || value.trim().length < 2} onPress={onAdd} />
    </View>
  );
}

function TextInputShim({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const { colors, styles } = useStyles();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={styles.input}
    />
  );
}

function SectionBlock({
  courseId,
  sectionId,
  title,
  lessons,
  disabled,
}: {
  courseId: string;
  sectionId: string;
  title: string;
  lessons: { id: string; title: string; durationMin: number | null; previewPublic: boolean }[];
  disabled: boolean;
}) {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const [name, setName] = useState(title);
  const [lessonTitle, setLessonTitle] = useState('');
  const rename = useRenameSectionMutation(courseId);
  const remove = useRemoveSectionMutation(courseId);
  const addLesson = useAddLessonMutation(courseId);
  const removeLesson = useRemoveLessonMutation(courseId);

  useEffect(() => setName(title), [title]);

  return (
    <View style={styles.section}>
      <TextInputShim value={name} onChange={setName} placeholder="Título del módulo" />
      <View style={styles.row}>
        <Button label="Renombrar" variant="secondary" disabled={disabled || name.trim().length < 2} loading={rename.isPending} onPress={() => rename.mutate({ sectionId, title: name.trim() })} />
        <Button label="Eliminar módulo" variant="ghost" disabled={disabled || lessons.length > 0} loading={remove.isPending} onPress={() => remove.mutate(sectionId)} />
      </View>
      {lessons.map((lesson) => (
        <View key={lesson.id} style={styles.lessonRow}>
          <View style={styles.grow}>
            <Text style={styles.lessonTitle}>{lesson.title}</Text>
            <Text style={styles.meta}>{lesson.durationMin ? `${lesson.durationMin} min` : 'Sin duración'}{lesson.previewPublic ? ' · Muestra' : ''}</Text>
          </View>
          <Button
            label="Editar"
            variant="secondary"
            onPress={() => router.push(`/teacher/course/${courseId}/lesson/${lesson.id}` as Href)}
          />
          <Button label="Borrar" variant="ghost" disabled={disabled} loading={removeLesson.isPending} onPress={() => removeLesson.mutate(lesson.id)} />
        </View>
      ))}
      <View style={styles.row}>
        <View style={styles.grow}>
          <TextInputShim value={lessonTitle} onChange={setLessonTitle} placeholder="Título de la clase" />
        </View>
        <Button
          label="Nueva clase"
          variant="primary"
          disabled={disabled || lessonTitle.trim().length < 2}
          loading={addLesson.isPending}
          onPress={() => {
            const next = lessonTitle.trim();
            addLesson.mutate(
              { sectionId, title: next },
              {
                onSuccess: (result) => {
                  setLessonTitle('');
                  router.push(`/teacher/course/${courseId}/lesson/${result.id}` as Href);
                },
              },
            );
          }}
        />
      </View>
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  stack: { gap: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.ink },
  body: { ...typography.body, color: colors.muted },
  notice: { ...typography.bodySm, color: colors.ink, backgroundColor: colors.mustardSoft, padding: spacing.md, borderRadius: 12 },
  section: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.sm },
  grow: { flex: 1, minWidth: 180, gap: 4 },
  lessonRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  lessonTitle: { ...typography.label, color: colors.ink },
  meta: { ...typography.bodySm, color: colors.muted },
  label: { ...typography.label, color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
