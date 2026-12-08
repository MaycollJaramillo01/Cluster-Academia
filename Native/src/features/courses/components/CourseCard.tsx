import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CourseArtwork } from '@/core/models/CourseArtwork';
import type { CourseModel } from '@/core/models/CourseModel';
import { Badge, ProgressBar } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, shadow, spacing, typography } from '@/shared/theme/tokens';

interface CourseCardProps {
  course: CourseModel;
  onPress: () => void;
  showProgress?: boolean;
}

export function CourseCard({ course, onPress, showProgress = false }: CourseCardProps) {
  const { colors, styles } = useStyles();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.media}>
        <Image
          source={CourseArtwork.forCourse(course.data)}
          style={styles.coverImage}
          resizeMode="cover"
          accessibilityLabel={course.title}
        />
        <View style={styles.mediaOverlay}>
          <View style={styles.topicPill}>
            <Text style={styles.topicPillText}>{course.data.topicLabel}</Text>
          </View>
          {course.isCompleted ? <Badge label={t('card.completed')} tone="mustard" /> : null}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.metaRow}>
          {course.data.ratingCount > 0 ? (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={13} color={colors.mustard} />
              <Text style={styles.ratingText}>{course.data.ratingAverage.toFixed(1)}</Text>
              <Text style={styles.ratingCount}>({course.data.ratingCount})</Text>
            </View>
          ) : (
            <Text style={styles.lessonMeta}>
              {course.data.lessonCount} {t('card.lessons')}{course.durationLabel ? ` · ${course.durationLabel}` : ''}
            </Text>
          )}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.teacher} numberOfLines={1}>
          {course.data.teacherName}
        </Text>

        {showProgress && course.data.enrolled ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressLabels}>
              <Text style={styles.progressText}>
                {course.data.completedLessons} {t('card.of')} {course.data.lessonCount} {t('card.lessons')}
              </Text>
              <Text style={styles.progressPct}>{course.progressPercent}%</Text>
            </View>
            <ProgressBar percent={course.progressPercent} />
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text style={styles.price}>{course.priceLabel}</Text>
          <View style={styles.ctaCircle}>
            <Ionicons name="arrow-forward" size={16} color={colors.onTurquoise} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    flex: 1,
    ...shadow.card,
  },
  cardPressed: {
    opacity: 0.94,
  },
  media: {
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: colors.ink,
    overflow: 'hidden',
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  mediaOverlay: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topicPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  topicPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.sm,
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  ratingCount: {
    fontSize: 12,
    color: colors.muted,
  },
  lessonMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  title: {
    ...typography.h3,
    color: colors.ink,
  },
  teacher: {
    ...typography.bodySm,
    color: colors.muted,
  },
  progressWrap: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 12,
    color: colors.muted,
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  price: {
    ...typography.price,
    color: colors.ink,
  },
  ctaCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
