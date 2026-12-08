import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { useReceiptsQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function ReceiptsScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const { data: receipts, isLoading, isError, refetch } = useReceiptsQuery();

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar tus recibos">
        <SectionHeader
          eyebrow="Historial de pagos · HNL"
          title="Mis recibos"
          subtitle="Comprobantes privados de tus compras y membresías en Cluster Academia."
        />

        {isLoading ? (
          <CourseListSkeleton count={2} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar tus recibos" onRetry={() => refetch()} />
        ) : !receipts?.length ? (
          <EmptyState
            icon="receipt-outline"
            title="Todavía no tienes pagos registrados"
            description="Cuando compres un curso o membresía, tu comprobante aparecerá aquí."
          />
        ) : (
          <View style={styles.list}>
            {receipts.map((item) => (
              <Pressable key={item.id} onPress={() => router.push(`/receipts/${item.id}` as Href)}>
              <Card style={styles.row}>
                <View style={styles.left}>
                  <Text style={styles.concept}>{item.concept}</Text>
                  <Text style={styles.meta}>
                    N.º {item.number} · {item.method} · {item.createdAt}
                  </Text>
                </View>
                <View style={styles.right}>
                  <Text style={styles.amount}>{money.formatCents(item.amountCents)}</Text>
                  <Badge label={item.refundedAt ? 'Reembolsado' : 'Pagado'} tone={item.refundedAt ? 'neutral' : 'teal'} />
                </View>
              </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  left: { flex: 1, minWidth: 220, gap: 4 },
  right: { alignItems: 'flex-end', gap: spacing.xs },
  concept: { ...typography.h3, color: colors.ink },
  meta: { ...typography.bodySm, color: colors.muted },
  amount: { ...typography.price, color: colors.ink },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
