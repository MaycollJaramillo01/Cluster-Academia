import { useTheme } from '@/state/usePrefsStore';
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RolePolicy } from '@/core/models/RolePolicy';
import { useSaveLessonMutation, useTeacherLessonQuery } from '@/features/teacher/hooks/useTeacher';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { FormInput, FormSwitch } from '@/shared/components/FormControls';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const schema = z.object({
  title: z.string().trim().min(2, 'La clase necesita un título.').max(180),
  content: z.string().max(20000),
  videoUrl: z.string().max(500),
  durationMin: z.string(),
  mission: z.string().max(24000),
  previewPublic: z.boolean(),
  sectionId: z.string(),
});

type Values = z.infer<typeof schema>;

export default function TeacherLessonScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; lessonId: string }>();
  const courseId = String(params.id || '');
  const lessonId = String(params.lessonId || '');
  const person = useAuthStore((state) => state.person);
  const query = useTeacherLessonQuery(courseId, lessonId);
  const save = useSaveLessonMutation(courseId, lessonId);

  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', content: '', videoUrl: '', durationMin: '', mission: '', previewPublic: false, sectionId: '' },
  });

  useEffect(() => {
    if (!query.data) return;
    reset({
      title: query.data.title,
      content: query.data.content,
      videoUrl: query.data.videoUrl,
      durationMin: query.data.durationMin == null ? '' : String(query.data.durationMin),
      mission: query.data.mission,
      previewPublic: query.data.previewPublic,
      sectionId: query.data.sectionId,
    });
  }, [query.data, reset]);

  if (!person || !RolePolicy.canAccessTeacherPanel(person.role)) {
    return (
      <Screen narrow>
        <EmptyState icon="lock-closed-outline" title="Acceso exclusivo para maestros" description="Inicia sesión con una cuenta de profesor." actionLabel="Volver" onAction={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al abrir la clase">
        <SectionHeader
          eyebrow="Clase"
          title={query.data?.title || 'Editar clase'}
          subtitle="Video de YouTube, Vimeo, Bunny o un archivo mp4/webm. La actividad puede ser quiz, checklist o una tarea que empiece con [tarea]."
        />
        {query.isLoading ? (
          <CourseListSkeleton count={2} />
        ) : query.isError || !query.data ? (
          <ErrorFallback title="No pudimos abrir esta clase" onRetry={() => query.refetch()} />
        ) : (
          <Card style={styles.stack}>
            {query.data.locked ? <Text style={styles.notice}>Esta clase ya salió en una versión publicada. Puedes corregir el texto; no se puede borrar.</Text> : null}
            <FormInput control={control} name="title" label="Título" />
            <FormInput control={control} name="content" label="Contenido" multiline />
            <FormInput control={control} name="videoUrl" label="Video" placeholder="https://… o bunny:…" autoCapitalize="none" />
            <FormInput control={control} name="durationMin" label="Duración en minutos" keyboardType="number-pad" />
            <FormInput control={control} name="mission" label="Actividad" multiline helperText="Vacío si la clase no tiene actividad." />
            <FormSwitch control={control} name="previewPublic" label="Clase de muestra" description="Quien no compró el curso puede verla." />
            <View style={styles.actions}>
              <Button
                label="Guardar clase"
                variant="primary"
                loading={save.isPending}
                onPress={handleSubmit((values) => {
                  const minutes = values.durationMin.trim();
                  const durationMin = minutes ? Number(minutes) : null;
                  save.mutate({
                    title: values.title,
                    content: values.content,
                    videoUrl: values.videoUrl,
                    durationMin: durationMin && Number.isFinite(durationMin) ? durationMin : null,
                    mission: values.mission,
                    previewPublic: values.previewPublic,
                    sectionId: values.sectionId,
                  });
                })}
              />
              <Button label="Volver al temario" variant="ghost" onPress={() => router.back()} />
            </View>
          </Card>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  stack: { gap: spacing.md },
  notice: { ...typography.bodySm, color: colors.ink, backgroundColor: colors.mustardSoft, padding: spacing.md, borderRadius: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
