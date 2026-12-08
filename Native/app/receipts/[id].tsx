import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { useReceiptQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function ReceiptDetailScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id || '');
  const query = useReceiptQuery(id);

  if (!token) {
    return (
      <Screen narrow>
        <EmptyState icon="receipt-outline" title="Inicia sesión para ver tu recibo" description="El comprobante solo lo ve quien hizo el pago." actionLabel="Iniciar sesión" onAction={() => router.push('/auth/login')} />
      </Screen>
    );
  }

  const receipt = query.data;
  const rows = receipt
    ? [
        ['Cliente', receipt.buyerName],
        ['Correo', receipt.buyerEmail],
        ['Concepto', receipt.concept],
        ['Método de pago', receipt.method],
        ['Moneda', 'HNL'],
      ]
    : [];

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error al abrir el recibo">
        <SectionHeader eyebrow="Comprobante privado" title="Recibo de pago" subtitle="No es una factura fiscal. Es el registro interno de tu pago." />
        {query.isLoading ? (
          <CourseListSkeleton count={1} />
        ) : query.isError || !receipt ? (
          <ErrorFallback title="No encontramos ese recibo" onRetry={() => query.refetch()} />
        ) : (
          <Card style={styles.card}>
            <View style={styles.head}>
              <View style={styles.grow}>
                <Text style={styles.brand}>Cluster Academia</Text>
                <Text style={styles.number}>N.º {receipt.number}</Text>
                <Text style={styles.meta}>{receipt.createdAt}</Text>
              </View>
              <Badge label={receipt.refundedAt ? 'Reembolsado' : 'Pagado'} tone={receipt.refundedAt ? 'neutral' : 'teal'} />
            </View>
            {rows.map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
            <View style={styles.total}>
              <Text style={styles.label}>Total pagado</Text>
              <Text style={[styles.amount, receipt.refundedAt ? styles.struck : null]}>{money.formatCents(receipt.amountCents)} HNL</Text>
            </View>
            {receipt.refundedAt ? (
              <Text style={styles.notice}>
                Reembolsado el {receipt.refundedAt}
                {receipt.refundReason ? ` (${receipt.refundReason})` : ''}.
              </Text>
            ) : null}
            <Text style={styles.meta}>Referencia interna {receipt.id}</Text>
            <Button label="Volver a mis recibos" variant="ghost" onPress={() => router.back()} />
          </Card>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: { gap: spacing.md },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  grow: { flex: 1, gap: 4 },
  brand: { ...typography.eyebrow, color: colors.primary },
  number: { ...typography.h2, color: colors.ink },
  meta: { ...typography.bodySm, color: colors.muted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  label: { ...typography.bodySm, color: colors.muted },
  value: { ...typography.label, color: colors.ink, flex: 1, textAlign: 'right' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 12, padding: spacing.md },
  amount: { ...typography.h2, color: colors.ink },
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  notice: { ...typography.bodySm, color: colors.ink, backgroundColor: colors.mustardSoft, padding: spacing.md, borderRadius: 12 },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
