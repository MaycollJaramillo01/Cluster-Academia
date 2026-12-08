import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { services } from '@/core/services/ServiceRegistry';
import { useCheckoutProductMutation, useProductQuery } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { openDownload } from '@/shared/openDownload';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function ProductDetailScreen() {
  const { colors, styles } = useStyles();
  useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id || '');
  const token = useAuthStore((state) => state.token);
  const query = useProductQuery(id);
  const checkout = useCheckoutProductMutation();
  const pushToast = useUiStore((state) => state.pushToast);
  const [method, setMethod] = useState<'tarjeta' | 'transferencia' | null>(null);
  const product = query.data;

  const buy = (next: 'tarjeta' | 'transferencia') => {
    if (!token && services.api.isConfigured) {
      router.push('/auth/login');
      return;
    }
    setMethod(next);
    checkout.mutate({ id, method: next }, { onSettled: () => setMethod(null) });
  };

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al abrir el recurso">
        {query.isLoading ? (
          <CourseListSkeleton count={1} />
        ) : query.isError || !product ? (
          <ErrorFallback title="No encontramos ese recurso" onRetry={() => query.refetch()} />
        ) : (
          <View style={styles.layout}>
            <View style={styles.copy}>
              <SectionHeader eyebrow="Recurso digital · Cluster" title={product.title} subtitle={`Por ${product.creatorName || 'Cluster Academia'}`} />
              {product.description ? <Text style={styles.description}>{product.description}</Text> : null}
              <Card>
                <Text style={styles.blockTitle}>Qué recibes</Text>
                <Text style={styles.description}>Un archivo descargable. Lo bajas desde esta página cuando tienes acceso.</Text>
              </Card>
            </View>
            <Card style={styles.buy}>
              {product.coverUrl ? <Image source={{ uri: product.coverUrl }} style={styles.cover} /> : null}
              <Text style={styles.priceLabel}>{product.priceCents > 0 ? 'Inversión única' : 'Acceso gratuito'}</Text>
              <Text style={styles.price}>{product.priceCents > 0 ? `${money.formatCents(product.priceCents)} HNL` : money.formatCents(0)}</Text>
              {product.owned && product.downloadPath ? (
                <Button
                  label="Descargar"
                  variant="primary"
                  onPress={() =>
                    openDownload(product.downloadPath || '', product.title).catch((error) =>
                      pushToast(error instanceof Error ? error.message : 'No se pudo descargar.', 'danger'),
                    )
                  }
                />
              ) : product.owned ? (
                <Text style={styles.description}>Tienes acceso. El archivo aún no está disponible.</Text>
              ) : (
                <View style={styles.actions}>
                  <Button
                    label={product.priceCents > 0 ? 'Pagar con tarjeta' : 'Obtener gratis'}
                    variant="primary"
                    loading={checkout.isPending && method === 'tarjeta'}
                    disabled={checkout.isPending}
                    onPress={() => buy('tarjeta')}
                  />
                  {product.priceCents > 0 ? (
                    <Button
                      label="Transferencia"
                      variant="secondary"
                      loading={checkout.isPending && method === 'transferencia'}
                      disabled={checkout.isPending}
                      onPress={() => buy('transferencia')}
                    />
                  ) : null}
                </View>
              )}
            </Card>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  layout: { gap: spacing.lg },
  copy: { gap: spacing.md },
  description: { ...typography.body, color: colors.ink },
  blockTitle: { ...typography.h3, color: colors.ink, marginBottom: spacing.xs },
  buy: { gap: spacing.md, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.sm, backgroundColor: colors.ink },
  priceLabel: { ...typography.eyebrow, color: colors.muted },
  price: { ...typography.h1, color: colors.ink },
  actions: { gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
