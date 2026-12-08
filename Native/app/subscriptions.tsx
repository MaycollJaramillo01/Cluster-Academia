import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { services } from '@/core/services/ServiceRegistry';
import { useCancelPlanMutation, useCheckoutPlanMutation, usePlansQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, ResponsiveGrid, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function SubscriptionsScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const { data, isLoading, isError, refetch } = usePlansQuery();
  const checkoutPlan = useCheckoutPlanMutation();
  const cancelPlan = useCancelPlanMutation();
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const handleCheckout = (planId: string, method: 'tarjeta' | 'transferencia') => {
    if (!token && services.api.isConfigured) {
      router.push('/auth/login');
      return;
    }
    const key = `${planId}:${method}`;
    setPendingKey(key);
    checkoutPlan.mutate({ planId, method }, { onSettled: () => setPendingKey(null) });
  };

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar las membresías">
        <SectionHeader
          eyebrow="Membresía Cluster · HNL"
          title="Aprende con una membresía mensual"
          subtitle="Un solo pago mensual en Lempiras con 0% comisión por cambio de divisa."
        />

        {data?.current ? (
          <Card style={styles.activeCard}>
            <Badge label={data.current.status === 'activa' ? 'Membresía activa' : 'No se renueva'} tone="mustard" />
            <Text style={styles.planTitle}>Plan {data.current.planName}</Text>
            <Text style={styles.muted}>Vigente hasta: {data.current.currentPeriodEnd}</Text>
            {data.current.status === 'activa' ? (
              <Button
                label="Dejar de renovar"
                variant="ghost"
                loading={cancelPlan.isPending}
                onPress={() => cancelPlan.mutate()}
              />
            ) : null}
          </Card>
        ) : null}

        {isLoading ? (
          <CourseListSkeleton count={3} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar los planes" onRetry={() => refetch()} />
        ) : (
          <ResponsiveGrid desktopColumns={3} tabletColumns={2} mobileColumns={1}>
            {(data?.plans || []).map((plan, idx) => (
              <Card key={plan.id} style={styles.planCard} dark={idx === 1}>
                <Badge label={`Nivel ${plan.level}`} tone={idx === 1 ? 'mustard' : 'teal'} />
                <Text style={[styles.planTitle, idx === 1 && styles.whiteText]}>{plan.name}</Text>
                <Text style={[styles.price, idx === 1 && styles.whiteText]}>{money.formatCents(plan.priceCents)} / mes</Text>
                <View style={styles.benefits}>
                  {plan.benefits.map((benefit) => (
                    <View key={benefit} style={styles.benefitRow}>
                      <Ionicons name="checkmark-circle" size={16} color={idx === 1 ? colors.turquoise : colors.primary} />
                      <Text style={[styles.benefitText, idx === 1 && styles.lightText]}>{benefit}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.planActions}>
                  <Button
                    label={`Pagar ${plan.name} con tarjeta`}
                    variant={idx === 1 ? 'primary' : 'dark'}
                    fullWidth
                    loading={checkoutPlan.isPending && pendingKey === `${plan.id}:tarjeta`}
                    disabled={checkoutPlan.isPending}
                    onPress={() => handleCheckout(plan.id, 'tarjeta')}
                  />
                  <Button
                    label="Transferencia bancaria (HNL)"
                    variant="secondary"
                    fullWidth
                    loading={checkoutPlan.isPending && pendingKey === `${plan.id}:transferencia`}
                    disabled={checkoutPlan.isPending}
                    onPress={() => handleCheckout(plan.id, 'transferencia')}
                  />
                </View>
              </Card>
            ))}
          </ResponsiveGrid>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  activeCard: { gap: spacing.xs },
  planCard: { flex: 1, gap: spacing.md, justifyContent: 'space-between' },
  planTitle: { ...typography.h2, color: colors.ink },
  price: { ...typography.price, color: colors.ink },
  benefits: { gap: spacing.sm, flex: 1 },
  benefitRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  benefitText: { ...typography.bodySm, color: colors.muted, flex: 1 },
  muted: { ...typography.bodySm, color: colors.muted },
  whiteText: { color: colors.white },
  lightText: { color: '#D5DDE0' },
  planActions: { gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
