import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { useTransferQuery, useUploadReceiptMutation } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function TransferScreen() {
  const { colors, styles } = useStyles();
  const { reference } = useLocalSearchParams<{ reference: string }>();
  const router = useRouter();
  const { data: transfer, isLoading, isError, refetch } = useTransferQuery(reference || '');
  const upload = useUploadReceiptMutation(reference || '');

  const pending = transfer?.status === 'pendiente';
  const whatsappMsg = encodeURIComponent(
    `Hola, envío mi comprobante de transferencia para la referencia ${transfer?.reference || reference}.`,
  );

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error al cargar la transferencia" resetKey={reference}>
        <SectionHeader
          eyebrow="Transferencia bancaria · Honduras"
          title={pending ? 'Completa tu depósito' : 'Estado de tu transferencia'}
          subtitle={transfer?.description || 'Sigue estos pasos para confirmar tu acceso.'}
        />

        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError || !transfer ? (
          <ErrorFallback title="No encontramos esta transferencia" onRetry={() => refetch()} />
        ) : (
          <View style={styles.stack}>
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>Monto exacto</Text>
                <Badge label={pending ? 'Pendiente de depósito' : transfer.status} tone={pending ? 'mustard' : 'teal'} />
              </View>
              <Text style={styles.amount}>{money.formatCents(transfer.amountCents)}</Text>
              <View style={styles.refBox}>
                <Text style={styles.refLabel}>REFERENCIA EN EL CONCEPTO</Text>
                <Text style={styles.refValue}>{transfer.reference}</Text>
              </View>
              <View style={styles.bankBox}>
                <Text style={styles.bankText}>{transfer.bankDetails}</Text>
              </View>
              <Text style={styles.meta}>Plazo límite: {transfer.expiresAt}</Text>

              <View style={styles.actions}>
                {pending && !transfer.receiptUploaded ? (
                  <Button
                    label="Subir comprobante"
                    variant="primary"
                    icon="cloud-upload-outline"
                    fullWidth
                    loading={upload.isPending}
                    onPress={() => pickReceipt((form) => upload.mutate(form))}
                  />
                ) : null}
                <Button
                  label="Validar comprobante por WhatsApp"
                  variant="secondary"
                  icon="logo-whatsapp"
                  fullWidth
                  onPress={() => Linking.openURL(`https://wa.me/50499990000?text=${whatsappMsg}`)}
                />
                <Button
                  label="Ir a mis cursos"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.push('/(tabs)/my-courses')}
                />
              </View>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.stepHeading}>Seguimiento</Text>
              {[
                { label: 'Pedido creado', done: true },
                { label: 'Depósito y comprobante', done: transfer.receiptUploaded || transfer.status === 'aprobada' },
                { label: 'Confirmación del equipo y acceso', done: transfer.status === 'aprobada' },
              ].map((step) => (
                <View key={step.label} style={styles.stepRow}>
                  <Ionicons
                    name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={step.done ? colors.primary : colors.muted}
                  />
                  <Text style={[styles.stepText, step.done && styles.stepTextDone]}>{step.label}</Text>
                </View>
              ))}
            </Card>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function pickReceipt(onFile: (form: FormData) => void) {
  if (Platform.OS === 'web') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,application/pdf';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const form = new FormData();
      form.append('receipt', file);
      onFile(form);
    };
    input.click();
    return;
  }
  void import('expo-document-picker').then(async (picker) => {
    const result = await picker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const form = new FormData();
    form.append('receipt', {
      uri: asset.uri,
      name: asset.name ?? 'comprobante',
      type: asset.mimeType || 'application/octet-stream',
    } as unknown as Blob);
    onFile(form);
  });
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  stack: { gap: spacing.lg },
  card: { gap: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  label: { ...typography.label, color: colors.muted },
  amount: { fontSize: 32, lineHeight: 38, fontWeight: '700', color: colors.ink },
  refBox: {
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: 4,
  },
  refLabel: { ...typography.eyebrow, color: colors.muted },
  refValue: { fontSize: 22, fontWeight: '700', letterSpacing: 2, color: colors.ink },
  bankBox: { backgroundColor: colors.primarySoft, borderRadius: radius.card, padding: spacing.lg },
  bankText: { ...typography.bodySm, color: colors.ink },
  meta: { ...typography.bodySm, color: colors.muted },
  actions: { gap: spacing.sm, paddingTop: spacing.sm },
  stepHeading: { ...typography.h3, color: colors.ink },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepText: { ...typography.bodySm, color: colors.muted },
  stepTextDone: { color: colors.ink, fontWeight: '600' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
