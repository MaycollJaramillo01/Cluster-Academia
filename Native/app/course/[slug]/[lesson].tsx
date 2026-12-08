import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useCompleteLessonMutation,
  useLessonQuery,
  usePostLessonQuestionMutation,
  useSaveLessonNoteMutation,
  useSubmitAssignmentMutation,
  useSubmitMissionMutation,
} from '@/features/courses/hooks/useCourses';
import { openDownload } from '@/shared/openDownload';
import { LessonNoteForm } from '@/features/lessons/components/LessonNoteForm';
import { VideoPlayer } from '@/features/lessons/components/VideoPlayer';
import { MissionPanel } from '@/features/lessons/components/MissionPanel';
import { LessonQuestions } from '@/features/lessons/components/LessonQuestions';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, EmptyState, ProgressBar, Screen } from '@/shared/components/Primitives';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { useAuthStore } from '@/state/useAuthStore';
import { services } from '@/core/services/ServiceRegistry';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function LessonScreen() {
  const { slug, lesson: lessonSlug } = useLocalSearchParams<{ slug: string; lesson: string }>();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const token = useAuthStore((state) => state.token);
  const { data, isLoading, isError, refetch } = useLessonQuery(slug || '', lessonSlug || '');
  const completeMutation = useCompleteLessonMutation(slug || '', lessonSlug || '');
  const saveNoteMutation = useSaveLessonNoteMutation(slug || '', lessonSlug || '');
  const missionMutation = useSubmitMissionMutation(slug || '', lessonSlug || '');
  const assignmentMutation = useSubmitAssignmentMutation(slug || '', lessonSlug || '');
  const questionMutation = usePostLessonQuestionMutation(slug || '', lessonSlug || '');

  const lessonsList = data?.course.data.lessons ?? [];
  const currentIdx = lessonsList.findIndex((item) => item.slug === data?.lesson.data.slug);
  const nextLesson = currentIdx >= 0 ? lessonsList[currentIdx + 1] : undefined;
  const isLocked = Boolean(data?.lesson.data.locked);

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar la clase" resetKey={`${slug}:${lessonSlug}`}>
        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError || !data ? (
          <ErrorFallback title="No pudimos abrir esta clase" onRetry={() => refetch()} />
        ) : !token && services.api.isConfigured && !data.lesson.data.previewPublic ? (
          <EmptyState
            icon="lock-closed-outline"
            title="Inicia sesión para empezar"
            description="Esta clase se abre con tu cuenta, para guardar el avance."
            actionLabel="Iniciar sesión"
            onAction={() => router.push('/auth/login')}
          />
        ) : isLocked ? (
          <EmptyState
            icon="lock-closed-outline"
            title="Esta clase está bloqueada"
            description="Inscríbete al curso o completa las clases anteriores para desbloquear este contenido."
            actionLabel="Volver a la ficha del curso"
            onAction={() => router.replace(`/course/${data.course.slug}`)}
          />
        ) : (
          <View style={[styles.layout, isDesktop && styles.layoutDesktop]}>
            <View style={styles.mainCol}>
              <Card style={styles.progressBarCard}>
                <View style={styles.progressTop}>
                  <Text style={styles.courseLabel}>{data.course.title}</Text>
                  <Badge label={`${data.course.progressPercent}% completado`} tone="teal" />
                </View>
                <ProgressBar percent={data.course.progressPercent} />
              </Card>

              <Card padded={false} style={styles.playerCard}>
                <VideoPlayer
                  title={data.lesson.data.title}
                  sectionTitle={data.lesson.data.sectionTitle}
                  durationLabel={data.lesson.durationLabel}
                  videoUrl={data.lesson.data.videoUrl}
                  videoType={data.lesson.data.videoType}
                  tall={isDesktop}
                />
              </Card>

              <Card style={styles.contentCard}>
                <View style={styles.lessonHeader}>
                  <Text style={styles.lessonTitle}>{data.lesson.data.title}</Text>
                  {data.lesson.data.completed ? <Badge label="Completada" tone="mustard" /> : null}
                </View>

                <Text style={styles.lessonBody}>{readable(data.lesson.data.content)}</Text>

                {data.lesson.data.resources.length ? (
                  <View style={styles.resources}>
                    <Text style={styles.subTitle}>Materiales y descargas</Text>
                    {data.lesson.data.resources.map((res) => {
                      const path = res.downloadPath || res.url;
                      return (
                        <Pressable
                          key={res.id}
                          disabled={!path}
                          onPress={() => {
                            if (path) openDownload(path, res.title).catch(() => undefined);
                          }}
                          style={({ pressed }) => [styles.resourceRow, pressed && styles.resourceRowPressed]}
                        >
                          <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                          <Text style={styles.resourceTitle}>{res.title}</Text>
                          {path ? <Ionicons name="download-outline" size={16} color={colors.muted} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View style={styles.actions}>
                  {!data.lesson.data.completed && !data.lesson.data.mission ? (
                    <Button
                      label="Marcar clase completada"
                      variant="primary"
                      icon="checkmark"
                      loading={completeMutation.isPending}
                      onPress={() => completeMutation.mutate(data.lesson.data.id)}
                    />
                  ) : null}
                  {nextLesson && !nextLesson.locked ? (
                    <Button
                      label={`Siguiente: ${nextLesson.title}`}
                      variant="dark"
                      icon="arrow-forward"
                      onPress={() => router.replace(`/course/${data.course.slug}/${nextLesson.slug}`)}
                    />
                  ) : (
                    <Button
                      label="Volver al temario"
                      variant="secondary"
                      icon="list-outline"
                      onPress={() => router.replace(`/course/${data.course.slug}`)}
                    />
                  )}
                </View>
              </Card>

              {data.lesson.data.mission ? (
                <MissionPanel
                  key={data.lesson.data.id}
                  mission={data.lesson.data.mission}
                  submission={data.lesson.data.submission}
                  submitting={missionMutation.isPending || assignmentMutation.isPending}
                  onSubmit={(answers) =>
                    missionMutation.mutate({ lessonId: data.lesson.data.id, answers })
                  }
                  onSubmitAssignment={(response, attempt) =>
                    assignmentMutation.mutate({ lessonId: data.lesson.data.id, response, attempt })
                  }
                />
              ) : null}

              <Card>
                <LessonNoteForm
                  key={data.lesson.data.id}
                  initialBody={data.note}
                  saving={saveNoteMutation.isPending}
                  onSave={(body) =>
                    saveNoteMutation.mutate({ lessonId: data.lesson.data.id, body, version: data.noteVersion })
                  }
                />
              </Card>

              <LessonQuestions
                questions={data.questions}
                submitting={questionMutation.isPending}
                onSubmit={async (body) => {
                  try {
                    await questionMutation.mutateAsync({ lessonId: data.lesson.data.id, body });
                  } catch {
                    // El toast de error ya se muestra en onError.
                  }
                }}
              />
            </View>

            {lessonsList.length ? (
              <Card style={[styles.syllabusSidebar, isDesktop && styles.syllabusSidebarDesktop]}>
                <Text style={styles.subTitle}>Contenido del curso</Text>
                {lessonsList.map((item, idx) => {
                  const active = item.slug === data.lesson.data.slug;
                  return (
                    <Pressable
                      key={item.id}
                      disabled={item.locked}
                      onPress={() => router.replace(`/course/${data.course.slug}/${item.slug}`)}
                      style={[
                        styles.syllabusRow,
                        active && styles.syllabusRowActive,
                        item.locked && styles.syllabusRowLocked,
                      ]}
                    >
                      <View style={[styles.syllabusDot, item.completed && styles.syllabusDotDone]}>
                        {item.completed ? (
                          <Ionicons name="checkmark" size={12} color={colors.onTurquoise} />
                        ) : item.locked ? (
                          <Ionicons name="lock-closed" size={12} color={colors.muted} />
                        ) : (
                          <Text style={styles.syllabusIndex}>{idx + 1}</Text>
                        )}
                      </View>
                      <View style={styles.syllabusMeta}>
                        <Text style={[styles.syllabusTitle, active && styles.syllabusTitleActive]} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text style={styles.syllabusSub}>
                          {item.durationMin} min{item.locked ? ' · Bloqueada' : ''}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </Card>
            ) : null}
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function readable(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

const styles = StyleSheet.create({
  layout: {
    gap: spacing.xl,
  },
  layoutDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mainCol: {
    flex: 1,
    gap: spacing.lg,
  },
  playerFrameDesktop: {
    height: 360,
  },
  syllabusSidebar: {
    width: '100%',
    gap: spacing.sm,
  },
  syllabusSidebarDesktop: {
    maxWidth: 340,
  },
  syllabusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  syllabusRowActive: {
    backgroundColor: colors.primarySoft,
  },
  syllabusRowLocked: {
    opacity: 0.55,
  },
  syllabusDot: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syllabusDotDone: {
    backgroundColor: colors.turquoise,
  },
  syllabusIndex: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.ink,
  },
  syllabusMeta: {
    flex: 1,
    gap: 2,
  },
  syllabusTitle: {
    ...typography.bodySm,
    fontWeight: '600',
    color: colors.ink,
  },
  syllabusTitleActive: {
    color: colors.primary,
  },
  syllabusSub: {
    fontSize: 11,
    color: colors.muted,
  },
  progressBarCard: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  courseLabel: {
    ...typography.label,
    color: colors.ink,
    flex: 1,
  },
  playerCard: {
    overflow: 'hidden',
    borderRadius: radius.banner,
  },
  playerFrame: {
    height: 240,
    backgroundColor: colors.sky,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  playBtn: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerDuration: {
    ...typography.label,
    color: colors.onSky,
  },
  contentCard: {
    gap: spacing.lg,
  },
  lessonHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  lessonTitle: {
    ...typography.h2,
    color: colors.ink,
    flex: 1,
  },
  lessonBody: {
    ...typography.body,
    color: colors.muted,
  },
  resources: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  subTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  resourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  resourceRowPressed: {
    opacity: 0.78,
  },
  resourceTitle: {
    flex: 1,
    ...typography.bodySm,
    color: colors.ink,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
});
