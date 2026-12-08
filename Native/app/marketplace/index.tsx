import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { services } from '@/core/services/ServiceRegistry';
import { useCheckoutProductMutation, useProductsQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, EmptyState, ResponsiveGrid, Screen, SectionHeader } from '@/shared/components/Primitives';
import { openDownload } from '@/shared/openDownload';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function MarketplaceScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const { data: products, isLoading, isError, refetch } = useProductsQuery();
  const checkout = useCheckoutProductMutation();
  const pushToast = useUiStore((state) => state.pushToast);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const handleCheckout = (id: string, method: 'tarjeta' | 'transferencia') => {
    if (!token && services.api.isConfigured) {
      router.push('/auth/login');
      return;
    }
    const key = `${id}:${method}`;
    setPendingKey(key);
    checkout.mutate({ id, method }, { onSettled: () => setPendingKey(null) });
  };

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar recursos digitales">
        <SectionHeader
          eyebrow="Recursos digitales · Cluster"
          title="Plantillas y herramientas listas"
          subtitle="Descargables prácticos creados para ahorrar horas en tu operación diaria."
        />

        {isLoading ? (
          <CourseListSkeleton count={3} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar los recursos" onRetry={() => refetch()} />
        ) : !products?.length ? (
          <EmptyState icon="folder-open-outline" title="Sin recursos publicados" description="Pronto añadiremos plantillas y guías." />
        ) : (
          <ResponsiveGrid desktopColumns={3} tabletColumns={2} mobileColumns={1}>
            {products.map((item) => (
              <Card key={item.id} style={styles.card}>
                <Badge label={item.creatorName} tone="teal" />
                <Pressable onPress={() => router.push(`/marketplace/${item.id}` as Href)}>
                  <Text style={styles.title}>{item.title}</Text>
                </Pressable>
                <Text style={styles.desc}>{item.description}</Text>
                <View style={styles.footer}>
                  <Text style={styles.price}>{item.owned ? 'En tu biblioteca' : money.formatCents(item.priceCents)}</Text>
                  <View style={styles.actions}>
                    {item.owned && item.downloadPath ? (
                      <Button
                        label="Descargar"
                        variant="primary"
                        onPress={() =>
                          openDownload(item.downloadPath || '', item.title).catch((error) =>
                            pushToast(error instanceof Error ? error.message : 'No se pudo descargar.', 'danger'),
                          )
                        }
                      />
                    ) : (
                    <Button
                      label={item.priceCents > 0 ? 'Tarjeta' : 'Descargar gratis'}
                      variant="primary"
                      loading={checkout.isPending && pendingKey === `${item.id}:tarjeta`}
                      disabled={checkout.isPending}
                      onPress={() => handleCheckout(item.id, 'tarjeta')}
                    />
                    )}
                    {item.priceCents > 0 && !item.owned ? (
                      <Button
                        label="Transferencia HNL"
                        variant="secondary"
                        loading={checkout.isPending && pendingKey === `${item.id}:transferencia`}
                        disabled={checkout.isPending}
                        onPress={() => handleCheckout(item.id, 'transferencia')}
                      />
                    ) : null}
                  </View>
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
  card: { flex: 1, gap: spacing.md, justifyContent: 'space-between' },
  title: { ...typography.h3, color: colors.ink },
  desc: { ...typography.bodySm, color: colors.muted, flex: 1 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  price: { ...typography.price, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
