import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useVerifyCertificateQuery } from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import { Badge, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

export default function VerifyCertificateScreen() {
  const { colors, styles } = useStyles();
  const { code } = useLocalSearchParams<{ code: string }>();
  const value = decodeURIComponent(code || '');
  const { data, isLoading, isError, refetch } = useVerifyCertificateQuery(value);

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error al verificar la constancia" resetKey={value}>
        <SectionHeader eyebrow="Verificación pública" title="Constancia" subtitle={`Código ${value}`} />
        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError ? (
          <ErrorFallback title="No pudimos consultar este código" onRetry={() => refetch()} />
        ) : !data ? (
          <EmptyState icon="alert-circle-outline" title="Código no encontrado" description="Revisa el código o pide una constancia nueva." />
        ) : (
          <Card style={styles.card}>
            <Badge label="Constancia válida" tone="teal" />
            <Text style={styles.title}>{data.courseTitle}</Text>
            <Text style={styles.body}>{data.studentName}</Text>
            <Text style={styles.meta}>Completada el {data.completedAt}</Text>
            <Text style={styles.meta}>{data.lessonCount} clases</Text>
          </Card>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: { gap: spacing.sm },
  title: { ...typography.h2, color: colors.ink },
  body: { ...typography.body, color: colors.ink },
  meta: { ...typography.bodySm, color: colors.muted },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
