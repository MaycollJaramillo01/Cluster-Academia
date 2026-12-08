import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { type Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { RolePolicy } from '@/core/models/RolePolicy';
import { useAuthStore } from '@/state/useAuthStore';
import {
  useCreateTeacherCourseMutation,
  useRequestCourseReviewMutation,
  useTeacherDashboardQuery,
} from '@/features/teacher/hooks/useTeacher';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { FormInput } from '@/shared/components/FormControls';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  Screen,
  SectionHeader,
} from '@/shared/components/Primitives';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

const newCourseSchema = z.object({
  title: z.string().trim().min(4, 'Escribe un título de al menos 4 caracteres.').max(140),
  description: z.string().trim().min(10, 'Agrega una breve descripción del curso.').max(800),
  priceHnl: z
    .string()
    .trim()
    .refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0), 'Escribe un precio válido en Lempiras.'),
});

type NewCourseValues = z.infer<typeof newCourseSchema>;

export default function TeacherDashboardScreen() {
  const router = useRouter();
  const person = useAuthStore((state) => state.person);
  const canTeach = Boolean(person && RolePolicy.canAccessTeacherPanel(person.role));
  const { data, isLoading, isError, error, refetch } = useTeacherDashboardQuery();
  const createCourse = useCreateTeacherCourseMutation();
  const requestReview = useRequestCourseReviewMutation();
  const [showBuilder, setShowBuilder] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [pendingReviewId, setPendingReviewId] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<NewCourseValues>({
    resolver: zodResolver(newCourseSchema),
    defaultValues: { title: '', description: '', priceHnl: '0' },
  });

  if (!person) {
    return (
      <Screen narrow>
        <EmptyState
          icon="person-circle-outline"
          title="Inicia sesión para entrar al panel de maestros"
          description="Usa tu correo registrado con rol de Profesor o Administrador para gestionar tus cursos y liquidaciones."
          actionLabel="Iniciar sesión"
          onAction={() => router.push('/auth/login')}
        />
      </Screen>
    );
  }

  if (!canTeach) {
    return (
      <Screen narrow>
        <EmptyState
          icon="lock-closed-outline"
          title="Acceso exclusivo para maestros"
          description={`Tu cuenta tiene el rol «${RolePolicy.label(person.role)}». Solicita al administrador el rol de Profesor para publicar y gestionar cursos.`}
          actionLabel="Volver a la academia"
          onAction={() => router.replace('/(tabs)')}
        />
      </Screen>
    );
  }

  const onCreate = handleSubmit(async (values) => {
    try {
      await createCourse.mutateAsync({
        title: values.title,
        description: values.description,
        priceHnl: Number(values.priceHnl || 0),
      });
      reset();
      setShowBuilder(false);
    } catch {
      // El toast de error ya se muestra en onError.
    }
  });

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error en el panel de maestros">
        <SectionHeader
          eyebrow="Panel de maestros · Cluster Academia"
          title="Tus cursos, alumnos y liquidaciones"
          subtitle="Administra borradores, sigue el avance de tus estudiantes y consulta tus ingresos en Lempiras."
          action={
            <Button
              label={showBuilder ? 'Cerrar formulario' : 'Nuevo curso'}
              variant={showBuilder ? 'secondary' : 'primary'}
              icon={showBuilder ? 'close' : 'add'}
              onPress={() => setShowBuilder((prev) => !prev)}
            />
          }
        />

        {showBuilder ? (
          <Card style={styles.builderCard}>
            <Text style={styles.sectionTitle}>Crear borrador de curso</Text>
            <FormInput
              control={control}
              name="title"
              label="Título del curso"
              placeholder="Ej. Meta Ads avanzado para servicios"
            />
            <FormInput
              control={control}
              name="description"
              label="Descripción breve"
              placeholder="¿Qué logrará el alumno al completar este curso?"
              multiline
            />
            <FormInput
              control={control}
              name="priceHnl"
              label="Precio en Lempiras (HNL)"
              placeholder="0 para gratuito, ej. 550"
              keyboardType="numeric"
            />
            <View style={styles.builderActions}>
              <Button label="Crear borrador" variant="dark" loading={createCourse.isPending} onPress={onCreate} />
              <Button label="Cancelar" variant="ghost" onPress={() => setShowBuilder(false)} />
            </View>
          </Card>
        ) : null}

        {isLoading ? (
          <CourseListSkeleton count={3} />
        ) : isError || !data ? (
          <ErrorFallback
            title="No pudimos cargar el panel de maestros"
            message={error instanceof Error ? error.message : 'Verifica tu sesión con rol de maestro.'}
            onRetry={() => refetch()}
          />
        ) : (
          <View style={styles.stack}>
            {/* KPIs */}
            <View style={styles.kpiGrid}>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>CURSOS</Text>
                <Text style={styles.kpiValue}>{data.stats.totalCourses}</Text>
                <Text style={styles.kpiHint}>{data.stats.publishedCourses} publicados</Text>
              </Card>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>INSCRIPCIONES</Text>
                <Text style={styles.kpiValue}>{data.stats.totalStudents}</Text>
                <Text style={styles.kpiHint}>En todos tus cursos</Text>
              </Card>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>TU PARTE DE LAS VENTAS</Text>
                <Text style={styles.kpiValue}>{money.formatCents(data.stats.earnedCents)}</Text>
                <Text style={styles.kpiHint}>Descontando reembolsos</Text>
              </Card>
            </View>

            {/* Cursos y alumnos */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Mis cursos ({data.courses.length})</Text>
              {!data.courses.length ? (
                <EmptyState
                  icon="school-outline"
                  title="Todavía no tienes cursos"
                  description="Crea tu primer borrador para armar el temario y solicitar publicación."
                  actionLabel="Crear curso"
                  onAction={() => setShowBuilder(true)}
                />
              ) : (
                <View style={styles.list}>
                  {data.courses.map((course) => {
                    const isOpen = expandedCourse === course.id;
                    const statusBadge = course.published
                      ? { label: 'Publicado', tone: 'teal' as const }
                      : course.reviewRequestedAt
                        ? { label: 'En revisión', tone: 'mustard' as const }
                        : course.reviewFeedback
                          ? { label: 'Con observaciones', tone: 'mustard' as const }
                          : { label: 'Borrador', tone: 'neutral' as const };

                    return (
                      <Card key={course.id} style={styles.courseCard}>
                        <View style={styles.courseHeader}>
                          <View style={styles.courseInfo}>
                            <Badge label={statusBadge.label} tone={statusBadge.tone} />
                            <Text style={styles.courseTitle}>{course.title}</Text>
                            <Text style={styles.courseMeta}>
                              {course.lessonCount} clases · {course.students.length} alumnos · {money.formatCents(course.priceCents)}
                            </Text>
                          </View>
                          <View style={styles.courseActions}>
                            <Button label="Editar" variant="secondary" onPress={() => router.push(`/teacher/course/${course.id}` as Href)} />
                            {!course.published && !course.reviewRequestedAt ? (
                              <Button
                                label="Pedir revisión"
                                variant="primary"
                                loading={requestReview.isPending && pendingReviewId === course.id}
                                disabled={requestReview.isPending}
                                onPress={() => {
                                  setPendingReviewId(course.id);
                                  requestReview.mutate(course.id, { onSettled: () => setPendingReviewId(null) });
                                }}
                              />
                            ) : null}
                            <Pressable
                              onPress={() => setExpandedCourse(isOpen ? null : course.id)}
                              style={styles.expandBtn}
                            >
                              <Text style={styles.expandText}>Alumnos ({course.students.length})</Text>
                              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
                            </Pressable>
                          </View>
                        </View>

                        {course.reviewFeedback ? (
                          <View style={styles.feedbackBox}>
                            <Text style={styles.feedbackLabel}>Observaciones de revisión</Text>
                            <Text style={styles.feedbackText}>{course.reviewFeedback}</Text>
                          </View>
                        ) : null}

                        {isOpen ? (
                          <View style={styles.studentList}>
                            {!course.students.length ? (
                              <Text style={styles.emptySmall}>Sin alumnos inscritos todavía.</Text>
                            ) : (
                              course.students.map((student, idx) => {
                                const pct = student.lessons ? Math.round((student.done / student.lessons) * 100) : 0;
                                return (
                                  <View key={`${student.name}-${idx}`} style={styles.studentRow}>
                                    <View style={styles.studentInfo}>
                                      <Text style={styles.studentName}>{student.name}</Text>
                                      <Text style={styles.studentSub}>Desde {student.enrolledAt}</Text>
                                    </View>
                                    <View style={styles.studentProgress}>
                                      <Text style={styles.studentSub}>
                                        {student.done}/{student.lessons} clases ({pct}%)
                                      </Text>
                                      <ProgressBar percent={pct} />
                                    </View>
                                    <Badge label={`${student.xp} XP`} tone="mustard" />
                                  </View>
                                );
                              })
                            )}
                          </View>
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Ventas y Liquidaciones */}
            <View style={styles.twoCol}>
              <Card style={styles.halfCard}>
                <Text style={styles.sectionTitle}>Ventas recientes</Text>
                {!data.sales.length ? (
                  <Text style={styles.emptySmall}>Sin ventas registradas todavía.</Text>
                ) : (
                  data.sales.map((sale, idx) => (
                    <View key={`${sale.createdAt}-${idx}`} style={styles.finRow}>
                      <View style={styles.finLeft}>
                        <Text style={styles.finTitle}>{sale.courseTitle}</Text>
                        <Text style={styles.studentSub}>{sale.createdAt}</Text>
                      </View>
                      <View style={styles.finRight}>
                        <Text style={[styles.finAmount, sale.refundedAt && styles.strike]}>
                          {money.formatCents(sale.sellerCents)}
                        </Text>
                        <Badge label={sale.refundedAt ? 'Reembolsada' : 'Pagada'} tone={sale.refundedAt ? 'neutral' : 'teal'} />
                      </View>
                    </View>
                  ))
                )}
              </Card>

              <Card style={styles.halfCard}>
                <Text style={styles.sectionTitle}>Liquidaciones mensuales</Text>
                <Text style={styles.studentSub}>Se calculan por mes y se transfieren el día 10 del mes siguiente.</Text>
                {!data.payouts.length ? (
                  <Text style={styles.emptySmall}>Sin liquidaciones todavía.</Text>
                ) : (
                  data.payouts.map((payout) => (
                    <View key={payout.periodYm} style={styles.finRow}>
                      <Text style={styles.finTitle}>{payout.periodYm}</Text>
                      <View style={styles.finRight}>
                        <Text style={styles.finAmount}>{money.formatCents(payout.amountCents)}</Text>
                        <Badge
                          label={payout.status}
                          tone={payout.status === 'transferida' ? 'teal' : 'mustard'}
                        />
                      </View>
                    </View>
                  ))
                )}
              </Card>
            </View>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  builderCard: { gap: spacing.md },
  builderActions: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  kpiCard: { flex: 1, minWidth: 200, gap: 4 },
  kpiLabel: { ...typography.eyebrow, color: colors.muted },
  kpiValue: { fontSize: 28, lineHeight: 34, fontWeight: '700', color: colors.ink },
  kpiHint: { ...typography.bodySm, color: colors.muted },
  section: { gap: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.ink },
  list: { gap: spacing.md },
  courseCard: { gap: spacing.md },
  courseHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  courseInfo: { flex: 1, minWidth: 220, gap: spacing.xs },
  courseTitle: { ...typography.h3, color: colors.ink },
  courseMeta: { ...typography.bodySm, color: colors.muted },
  courseActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  expandText: { ...typography.label, color: colors.primary },
  feedbackBox: {
    backgroundColor: colors.mustardSoft,
    padding: spacing.md,
    borderRadius: radius.sm,
    gap: 4,
  },
  feedbackLabel: { ...typography.eyebrow, color: colors.onMustard },
  feedbackText: { ...typography.bodySm, color: colors.onMustard },
  studentList: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  studentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  studentInfo: { flex: 1, minWidth: 160 },
  studentName: { ...typography.label, color: colors.ink },
  studentSub: { fontSize: 12, color: colors.muted },
  studentProgress: { flex: 1, minWidth: 140, gap: 4 },
  emptySmall: { ...typography.bodySm, color: colors.muted },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  halfCard: { flex: 1, minWidth: 280, gap: spacing.md },
  finRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  finLeft: { flex: 1, gap: 2 },
  finRight: { alignItems: 'flex-end', gap: 4 },
  finTitle: { ...typography.label, color: colors.ink },
  finAmount: { ...typography.label, color: colors.ink },
  strike: { textDecorationLine: 'line-through', color: colors.muted },
});
