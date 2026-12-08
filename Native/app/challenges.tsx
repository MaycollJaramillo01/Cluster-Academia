import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useChallengesQuery, useClaimChallengeMutation } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, EmptyState, ProgressBar, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

export default function ChallengesScreen() {
  const { colors, styles } = useStyles();
  const { data: challenges, isLoading, isError, refetch } = useChallengesQuery();
  const claim = useClaimChallengeMutation();

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar los retos">
        <SectionHeader
          eyebrow="Retos aplicados · Aprende haciendo"
          title="Gana XP extra"
          subtitle="Cumple la meta de cada reto completando clases y misiones."
        />

        {isLoading ? (
          <CourseListSkeleton count={2} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar los retos" onRetry={() => refetch()} />
        ) : !challenges?.length ? (
          <EmptyState icon="trophy-outline" title="No hay retos activos" description="Vuelve pronto para nuevos desafíos." />
        ) : (
          <View style={styles.list}>
            {challenges.map((item) => {
              const pct = item.goal ? Math.min(100, Math.round((item.value / item.goal) * 100)) : 0;
              return (
                <Card key={item.id} style={styles.card}>
                  <View style={styles.top}>
                    <Text style={styles.title}>{item.title}</Text>
                    <Badge label={`+${item.bonusXp} XP`} tone="mustard" />
                  </View>
                  {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
                  <ProgressBar percent={pct} />
                  <Text style={styles.meta}>
                    {Math.min(item.value, item.goal)} de {item.goal} {item.courseTitle ? `· ${item.courseTitle}` : ''}
                  </Text>
                  {item.claimed ? (
                    <Badge label="Bono reclamado" tone="teal" />
                  ) : item.met ? (
                    <Button
                      label={`Reclamar +${item.bonusXp} XP`}
                      variant="primary"
                      loading={claim.isPending}
                      onPress={() => claim.mutate(item.id)}
                    />
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h3, color: colors.ink, flex: 1 },
  desc: { ...typography.bodySm, color: colors.muted },
  meta: { ...typography.bodySm, color: colors.primary, fontWeight: '600' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
