import { useTheme } from '@/state/usePrefsStore';
import React, { useEffect, useRef, useMemo } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import { type AppColors, colors, radius, spacing } from '../theme/tokens';
import { ResponsiveGrid } from './Primitives';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({ width = '100%', height = 16, borderRadius = radius.sm, style }: SkeletonProps) {
  const { colors, styles } = useStyles();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 750, useNativeDriver: false }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: false }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.base,
        { width, height, borderRadius, opacity },
        style,
      ]}
    />
  );
}

export function CourseCardSkeleton() {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.courseCard}>
      <Skeleton height={164} borderRadius={0} />
      <View style={styles.courseBody}>
        <Skeleton width="42%" height={14} borderRadius={radius.pill} />
        <Skeleton width="90%" height={20} />
        <Skeleton width="72%" height={14} />
        <View style={styles.courseFooter}>
          <Skeleton width={110} height={24} />
          <Skeleton width={40} height={40} borderRadius={radius.pill} />
        </View>
      </View>
    </View>
  );
}

export function CourseListSkeleton({
  count = 3,
  desktopColumns = 3,
}: {
  count?: number;
  desktopColumns?: 1 | 2 | 3 | 4;
}) {
  return (
    <ResponsiveGrid desktopColumns={desktopColumns} tabletColumns={2} mobileColumns={1}>
      {Array.from({ length: count }).map((_, index) => (
        <CourseCardSkeleton key={index} />
      ))}
    </ResponsiveGrid>
  );
}

export function CourseDetailSkeleton() {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.stack}>
      <Skeleton width={140} height={22} borderRadius={radius.pill} />
      <Skeleton width="85%" height={34} />
      <Skeleton width="65%" height={18} />
      <Skeleton height={210} borderRadius={radius.banner} />
      <Skeleton height={120} borderRadius={radius.card} />
    </View>
  );
}

export function ProfileSkeleton() {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.stack}>
      <Skeleton width={180} height={28} />
      <Skeleton height={52} borderRadius={radius.pill} />
      <Skeleton height={52} borderRadius={radius.pill} />
      <Skeleton height={110} borderRadius={radius.card} />
      <Skeleton width={180} height={46} borderRadius={radius.pill} />
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceSubtle,
  },
  courseCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  courseBody: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  courseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  gridItem: {
    flexGrow: 1,
    flexBasis: 280,
  },
  stack: {
    gap: spacing.lg,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
