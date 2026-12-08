import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useBlogPostQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import { Badge, Card, Screen } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

export default function BlogPostScreen() {
  const { colors, styles } = useStyles();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: post, isLoading, isError, refetch } = useBlogPostQuery(slug || '');

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error al cargar la nota" resetKey={slug}>
        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError || !post ? (
          <ErrorFallback title="No encontramos esta nota" onRetry={() => refetch()} />
        ) : (
          <Card style={styles.card}>
            <Badge label={`${post.authorName} · ${post.publishedAt}`} tone="teal" />
            <Text style={styles.title}>{post.title}</Text>
            {post.excerpt ? <Text style={styles.excerpt}>{post.excerpt}</Text> : null}
            <Text style={styles.body}>{post.body || post.excerpt}</Text>
          </Card>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: { gap: spacing.md },
  title: { ...typography.h1, color: colors.ink },
  excerpt: { ...typography.body, color: colors.muted, fontWeight: '600' },
  body: { ...typography.body, color: colors.ink },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
