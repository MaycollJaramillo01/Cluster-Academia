import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  useCertificateDetailQuery,
  useToggleCertificateSharingMutation,
} from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseDetailSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, Screen } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function CertificateDetailScreen() {
  const { colors, styles } = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: cert, isLoading, isError, refetch } = useCertificateDetailQuery(id || '');
  const toggleShare = useToggleCertificateSharingMutation();

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error al cargar la constancia" resetKey={id}>
        {isLoading ? (
          <CourseDetailSkeleton />
        ) : isError || !cert ? (
          <ErrorFallback title="No encontramos esta constancia" onRetry={() => refetch()} />
        ) : (
          <View style={styles.stack}>
            <Card style={styles.diplomaOuter}>
              <View style={styles.diplomaInner}>
                <Badge label="Certificado oficial · Honduras" tone="mustard" />
                <Text style={styles.brand}>CLUSTER ACADEMIA · APRENDE HACIENDO</Text>
                <Text style={styles.heading}>Constancia de finalización</Text>
                <Text style={styles.sub}>Otorgada a</Text>
                <Text style={styles.student}>{cert.studentName}</Text>
                <Text style={styles.sub}>por completar satisfactoriamente el curso práctico</Text>
                <Text style={styles.course}>{cert.courseTitle}</Text>

                <View style={styles.metaGrid}>
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>FINALIZACIÓN</Text>
                    <Text style={styles.metaValue}>{cert.completedAt}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>CLASES</Text>
                    <Text style={styles.metaValue}>{cert.lessonCount}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>FOLIO</Text>
                    <Text style={styles.metaValue}>{cert.id}</Text>
                  </View>
                </View>

                <Text style={styles.footerNote}>Tegucigalpa · San Pedro Sula, Honduras</Text>
              </View>
            </Card>

            <Card style={styles.controls}>
              <Badge label={cert.shared ? 'Verificación pública activa' : 'Constancia privada'} tone={cert.shared ? 'teal' : 'neutral'} />
              <View style={styles.actions}>
                {Platform.OS === 'web' ? (
                  <Button
                    label="Imprimir / Guardar PDF"
                    variant="dark"
                    icon="print-outline"
                    onPress={() => {
                      if (typeof window !== 'undefined') window.print();
                    }}
                  />
                ) : null}
                {cert.verificationUrl ? (
                  <Button
                    label="Abrir verificación QR"
                    variant="secondary"
                    icon="open-outline"
                    onPress={() => Linking.openURL(cert.verificationUrl!)}
                  />
                ) : null}
                <Button
                  label={cert.shared ? 'Desactivar enlace' : 'Activar verificación QR'}
                  variant="primary"
                  loading={toggleShare.isPending}
                  onPress={() => toggleShare.mutate({ id: cert.id, shared: !cert.shared })}
                />
              </View>
            </Card>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  stack: { gap: spacing.lg },
  diplomaOuter: { padding: spacing.md, borderRadius: radius.banner },
  diplomaInner: {
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 4,
    borderTopColor: colors.turquoise,
    borderRadius: radius.card,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  brand: { ...typography.eyebrow, color: colors.primary, textAlign: 'center' },
  heading: { ...typography.h1, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.bodySm, color: colors.muted, textAlign: 'center' },
  student: { fontSize: 28, lineHeight: 34, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  course: { ...typography.h2, color: colors.primary, textAlign: 'center' },
  metaGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
    marginTop: spacing.sm,
  },
  metaItem: { alignItems: 'center', gap: 2 },
  metaLabel: { ...typography.eyebrow, color: colors.muted },
  metaValue: { ...typography.label, color: colors.ink },
  footerNote: { fontSize: 12, color: colors.muted, marginTop: spacing.sm },
  controls: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
