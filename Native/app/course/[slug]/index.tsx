import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CourseArtwork } from '@/core/models/CourseArtwork';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import {
  useCourseDetailQuery,
  useEnrollCourseMutation,
  usePostReviewMutation,
  useUpsellMutation,
} from '@/features/courses/hooks/useCourses';
import { useIssueCertificateMutation } from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  Screen,
} from '@/shared/components/Primitives';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { useAuthStore } from '@/state/useAuthStore';
import { services } from '@/core/services/ServiceRegistry';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function CourseDetailScreen() {
  const { colors, styles } = useStyles();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const token = useAuthStore((state) => state.token);
  const [coupon, setCoupon] = useState('');
  const [bump, setBump] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [pendingMethod, setPendingMethod] = useState<'tarjeta' | 'transferencia' | null>(null);
  const { data: course, isLoading, isError, refetch } = useCourseDetailQuery(slug || '');
  const enroll = useEnrollCourseMutation(slug || '');
  const review = usePostReviewMutation(slug || '');
  const upsell = useUpsellMutation(slug || '');
  const issueCert = useIssueCertificateMutation();

  const lessons = course?.data.lessons ?? [];
  const nextLesson = lessons.find((item) => !item.completed && !item.locked) ?? lessons[0];

  const handleEnroll = (method: 'tarjeta' | 'transferencia') => {
    if (!token && services.api.isConfigured) {
      router.push('/auth/login');
      return;
    }
    setPendingMethod(method);
    enroll.mutate(
      { method, coupon: coupon.trim() || undefined, bump },
      { onSettled: () => setPendingMethod(null) },
    );
  };

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar la ficha del curso" resetKey={slug}>
        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError || !course ? (
          <ErrorFallback title="No encontramos este curso" onRetry={() => refetch()} />
        ) : (
          <View style={[styles.layout, isDesktop && styles.layoutDesktop]}>
            <View style={styles.main}>
              <Badge label={course.data.topicLabel} tone="teal" />
              <Text style={styles.title}>{course.title}</Text>
              <Text style={styles.desc}>{course.data.description}</Text>

              <View style={styles.metricsRow}>
                <Card style={styles.metricCard}>
                  <Text style={styles.metricLabel}>CLASES</Text>
                  <Text style={styles.metricValue}>{course.data.lessonCount}</Text>
                </Card>
                {course.durationLabel ? (
                  <Card style={styles.metricCard}>
                    <Text style={styles.metricLabel}>DURACIÓN</Text>
                    <Text style={styles.metricValue}>{course.durationLabel}</Text>
                  </Card>
                ) : null}
                <Card style={styles.metricCard}>
                  <Text style={styles.metricLabel}>VALORACIÓN</Text>
                  <Text style={styles.metricValue}>★ {course.data.ratingAverage.toFixed(1)}</Text>
                </Card>
              </View>

              {course.data.outcomes.length ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Qué aprenderás</Text>
                  {course.data.outcomes.map((item) => (
                    <View key={item} style={styles.outcomeRow}>
                      <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                      <Text style={styles.outcomeText}>{item}</Text>
                    </View>
                  ))}
                </Card>
              ) : null}

              {course.data.audience ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Para quién es</Text>
                  <Text style={styles.desc}>{course.data.audience}</Text>
                </Card>
              ) : null}

              {course.data.prerequisites ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Requisitos</Text>
                  <Text style={styles.desc}>{course.data.prerequisites}</Text>
                </Card>
              ) : null}

              {course.data.reviews?.length ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Reseñas</Text>
                  {course.data.reviews.map((item, index) => (
                    <View key={`${item.rating}-${index}`} style={styles.outcomeRow}>
                      <Text style={styles.lessonTitle}>{'★'.repeat(item.rating)}</Text>
                      <Text style={styles.outcomeText}>{item.body}</Text>
                    </View>
                  ))}
                </Card>
              ) : null}

              {course.data.canReview && !course.data.ownReview ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Tu reseña</Text>
                  <View style={styles.metricsRow}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Pressable key={value} onPress={() => setRating(value)}>
                        <Text style={styles.lessonTitle}>{value <= rating ? '★' : '☆'}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    value={reviewBody}
                    onChangeText={setReviewBody}
                    multiline
                    placeholder="Qué te sirvió de este curso"
                    placeholderTextColor={colors.muted}
                    style={styles.couponInput}
                  />
                  <Button
                    label="Publicar reseña"
                    variant="secondary"
                    loading={review.isPending}
                    onPress={() => review.mutate({ rating, body: reviewBody.trim() })}
                  />
                </Card>
              ) : null}

              {course.data.ownReview ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Tu reseña</Text>
                  <Text style={styles.desc}>
                    {'★'.repeat(course.data.ownReview.rating)} · {course.data.ownReview.status}
                  </Text>
                  <Text style={styles.desc}>{course.data.ownReview.body}</Text>
                </Card>
              ) : null}

              {course.data.lessons?.length ? (
                <Card style={styles.block}>
                  <Text style={styles.blockTitle}>Temario del curso</Text>
                  {course.data.lessons.map((lesson, idx) => (
                    <Pressable
                      key={lesson.id}
                      disabled={lesson.locked}
                      onPress={() => router.push(`/course/${course.slug}/${lesson.slug}`)}
                      style={({ pressed }) => [
                        styles.lessonRow,
                        pressed && styles.lessonRowPressed,
                        lesson.locked && styles.lessonRowLocked,
                      ]}
                    >
                      <View style={[styles.lessonIndex, lesson.completed && styles.lessonDone]}>
                        {lesson.completed ? (
                          <Ionicons name="checkmark" size={14} color={colors.onTurquoise} />
                        ) : lesson.locked ? (
                          <Ionicons name="lock-closed" size={13} color={colors.muted} />
                        ) : (
                          <Text style={styles.lessonIndexText}>{idx + 1}</Text>
                        )}
                      </View>
                      <View style={styles.lessonMeta}>
                        <Text style={styles.lessonTitle}>{lesson.title}</Text>
                        <Text style={styles.lessonSub}>
                          {lesson.sectionTitle} · {lesson.durationMin} min{lesson.previewPublic ? ' · Muestra gratis' : ''}
                        </Text>
                      </View>
                      <Ionicons
                        name={lesson.locked ? 'lock-closed-outline' : 'chevron-forward'}
                        size={18}
                        color={colors.muted}
                      />
                    </Pressable>
                  ))}
                </Card>
              ) : null}
            </View>

            <Card style={[styles.sidebar, isDesktop && styles.sidebarDesktop]} padded={false}>
              <View style={styles.previewBox}>
                <Image source={CourseArtwork.forCourse(course.data)} style={styles.cover} resizeMode="cover" accessibilityLabel={course.title} />
                <View style={styles.previewScrim} />
                <Badge label={course.isFree ? 'Acceso gratuito' : 'Pago en lempiras'} tone="mustard" />
                <View style={styles.playCircle}>
                  <Ionicons name="play" size={22} color={colors.white} />
                </View>
                <Text style={styles.previewText}>Por {course.data.teacherName}</Text>
              </View>
              <View style={styles.sidebarBody}>
                {course.data.enrolled ? (
                  <>
                    <Text style={styles.blockTitle}>Tu progreso</Text>
                    <ProgressBar percent={course.progressPercent} />
                    <Text style={styles.progressNote}>
                      {course.progressPercent}% · {course.data.completedLessons} de {course.data.lessonCount} clases
                    </Text>
                    <Button
                      label={course.data.completedLessons ? 'Continuar curso' : 'Empezar ahora'}
                      variant="primary"
                      icon="arrow-forward"
                      fullWidth
                      onPress={() =>
                        router.push(
                          nextLesson ? `/course/${course.slug}/${nextLesson.slug}` : '/(tabs)/my-courses',
                        )
                      }
                    />
                    {course.data.upsell ? (
                      <>
                        <Text style={styles.blockTitle}>Siguiente paso</Text>
                        <Text style={styles.progressNote}>
                          {course.data.upsell.title} · {money.formatCents(course.data.upsell.priceCents)}
                        </Text>
                        <Button
                          label="Agregar con tarjeta"
                          variant="dark"
                          fullWidth
                          loading={upsell.isPending}
                          onPress={() => upsell.mutate('tarjeta')}
                        />
                        <Button
                          label="Agregar por transferencia"
                          variant="secondary"
                          fullWidth
                          disabled={upsell.isPending}
                          onPress={() => upsell.mutate('transferencia')}
                        />
                      </>
                    ) : null}
                    {course.isCompleted ? (
                      <Button
                        label="Emitir constancia QR"
                        variant="dark"
                        icon="ribbon-outline"
                        fullWidth
                        loading={issueCert.isPending}
                        onPress={async () => {
                          try {
                            const res = await issueCert.mutateAsync(course.slug);
                            router.push(`/certificate/${encodeURIComponent(res.id)}`);
                          } catch {
                            // El toast de error ya se muestra en onError.
                          }
                        }}
                      />
                    ) : null}
                  </>
                ) : (
                  <>
                    <View>
                      <Text style={styles.metricLabel}>{course.isFree ? 'Acceso gratuito' : 'Acceso por 12 meses'}</Text>
                      <Text style={styles.price}>{course.priceLabel}</Text>
                    </View>
                    {course.data.bump ? (
                      <Pressable onPress={() => setBump((value) => !value)} style={styles.outcomeRow}>
                        <Ionicons name={bump ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
                        <Text style={styles.outcomeText}>
                          Agregar {course.data.bump.title} · {money.formatCents(course.data.bump.priceCents)}
                        </Text>
                      </Pressable>
                    ) : null}
                    {!course.isFree ? (
                      <TextInput
                        value={coupon}
                        onChangeText={setCoupon}
                        placeholder="¿Tienes un cupón? (opcional)"
                        placeholderTextColor={colors.muted}
                        autoCapitalize="characters"
                        style={styles.couponInput}
                      />
                    ) : null}
                    <Button
                      label={course.isFree ? 'Inscribirme gratis' : 'Pagar con tarjeta'}
                      variant="primary"
                      icon="arrow-forward"
                      fullWidth
                      loading={enroll.isPending && pendingMethod === 'tarjeta'}
                      disabled={enroll.isPending}
                      onPress={() => handleEnroll('tarjeta')}
                    />
                    {!course.isFree ? (
                      <Button
                        label="Pagar por transferencia (HNL)"
                        variant="secondary"
                        fullWidth
                        loading={enroll.isPending && pendingMethod === 'transferencia'}
                        disabled={enroll.isPending}
                        onPress={() => handleEnroll('transferencia')}
                      />
                    ) : null}
                    <Text style={styles.bankNote}>
                      Paga en Lempiras con tarjeta o transferencia local (BAC, Ficohsa, Atlántida, Banpaís).
                    </Text>
                  </>
                )}
              </View>
            </Card>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  layout: {
    gap: spacing.xl,
  },
  layoutDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  main: {
    flex: 1,
    gap: spacing.lg,
  },
  title: {
    ...typography.h1,
    color: colors.ink,
  },
  desc: {
    ...typography.body,
    color: colors.muted,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metricCard: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: 2,
  },
  metricLabel: {
    ...typography.eyebrow,
    color: colors.muted,
  },
  metricValue: {
    ...typography.h3,
    color: colors.ink,
  },
  block: {
    gap: spacing.md,
  },
  blockTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  outcomeText: {
    flex: 1,
    ...typography.bodySm,
    color: colors.ink,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  lessonRowPressed: {
    opacity: 0.75,
  },
  lessonRowLocked: {
    opacity: 0.55,
  },
  lessonIndex: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonDone: {
    backgroundColor: colors.turquoise,
  },
  lessonIndexText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  lessonMeta: {
    flex: 1,
    gap: 2,
  },
  lessonTitle: {
    ...typography.label,
    color: colors.ink,
  },
  lessonSub: {
    ...typography.bodySm,
    color: colors.muted,
  },
  sidebar: {
    width: '100%',
    overflow: 'hidden',
  },
  sidebarDesktop: {
    maxWidth: 360,
  },
  cover: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  previewBox: {
    height: 200,
    backgroundColor: colors.ink,
    padding: spacing.lg,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  previewScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 14, 14, 0.28)',
  },
  playCircle: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: {
    ...typography.label,
    color: colors.white,
  },
  sidebarBody: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  price: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    color: colors.ink,
  },
  progressNote: {
    ...typography.bodySm,
    color: colors.muted,
  },
  bankNote: {
    ...typography.bodySm,
    color: colors.muted,
  },
  couponInput: {
    minHeight: 44,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    ...typography.bodySm,
    color: colors.ink,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
