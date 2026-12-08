import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { services } from '@/core/services/ServiceRegistry';
import { useMyCoursesQuery } from '@/features/courses/hooks/useCourses';
import { CourseCard } from '@/features/courses/components/CourseCard';
import {
  useCertificatesQuery,
  useProfileQuery,
  useToggleCertificateSharingMutation,
} from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ResponsiveGrid,
  Screen,
  SectionHeader,
} from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function MyCoursesScreen() {
  const router = useRouter();
  const { token, person } = useAuthStore();
  const { data: profile } = useProfileQuery();
  const { data: courses, isLoading, isError, refetch } = useMyCoursesQuery();
  const { data: certificates } = useCertificatesQuery();
  const toggleShare = useToggleCertificateSharingMutation();
  const [pendingCertId, setPendingCertId] = useState<string | null>(null);

  const isLoggedOut = !token && services.api.isConfigured;
  const xp = profile?.xp ?? person?.xp ?? 0;
  const level = Math.floor(xp / 100) + 1;

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar tus cursos">
        <SectionHeader
          eyebrow="Tu aprendizaje"
          title="Mis cursos"
          subtitle="Retoma tus clases donde las dejaste y descarga tus constancias verificables."
          action={!isLoggedOut ? <Badge label={`Nivel ${level} · ${xp} XP`} tone="mustard" /> : undefined}
        />

        {isLoggedOut ? (
          <EmptyState
            icon="person-circle-outline"
            title="Inicia sesión para ver tus cursos"
            description="Entra con el mismo correo con el que te inscribiste para retomar tus clases y descargar tus constancias."
            actionLabel="Iniciar sesión"
            onAction={() => router.push('/auth/login')}
          />
        ) : isLoading ? (
          <CourseListSkeleton count={2} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar tus cursos" onRetry={() => refetch()} />
        ) : !courses?.length ? (
          <EmptyState
            icon="play-circle-outline"
            title="Tu biblioteca está vacía"
            description="Cuando te inscribas en un curso aparecerá aquí con tu avance clase por clase."
            actionLabel="Explorar catálogo"
            onAction={() => router.push('/(tabs)/catalog')}
          />
        ) : (
          <ResponsiveGrid desktopColumns={3} tabletColumns={2} mobileColumns={1}>
            {courses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                showProgress
                onPress={() => router.push(`/course/${course.slug}`)}
              />
            ))}
          </ResponsiveGrid>
        )}

        <View style={styles.section}>
          <SectionHeader
            eyebrow="Acreditación oficial con código QR"
            title="Mis constancias"
            subtitle="Activa o desactiva el enlace público de verificación cuando lo necesites."
          />
          {!certificates?.length ? (
            <EmptyState
              icon="ribbon-outline"
              title="Todavía no tienes constancias"
              description="Completa todas las clases de un curso para emitir tu constancia oficial."
            />
          ) : (
            <View style={styles.certList}>
              {certificates.map((cert) => (
                <Card key={cert.id} style={styles.certCard}>
                  <View style={styles.certIcon}>
                    <Ionicons name="star" size={20} color={colors.onMustard} />
                  </View>
                  <View style={styles.certBody}>
                    <Text style={styles.certTitle}>{cert.courseTitle}</Text>
                    <Text style={styles.certMeta}>
                      Folio {cert.id} · Completado el {cert.completedAt} · {cert.lessonCount} clases
                    </Text>
                    <Badge
                      label={cert.shared ? 'Verificación QR activa' : 'Constancia privada'}
                      tone={cert.shared ? 'teal' : 'neutral'}
                    />
                  </View>
                  <View style={styles.certActions}>
                    <Button
                      label="Ver diploma"
                      variant="dark"
                      onPress={() => router.push(`/certificate/${encodeURIComponent(cert.id)}`)}
                    />
                    <Button
                      label={cert.shared ? 'Hacer privada' : 'Activar QR'}
                      variant={cert.shared ? 'secondary' : 'primary'}
                      loading={toggleShare.isPending && pendingCertId === cert.id}
                      disabled={toggleShare.isPending}
                      onPress={() => {
                        setPendingCertId(cert.id);
                        toggleShare.mutate(
                          { id: cert.id, shared: !cert.shared },
                          { onSettled: () => setPendingCertId(null) },
                        );
                      }}
                    />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      </ErrorBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  gridItem: {
    flex: 1,
    flexBasis: 280,
  },
  section: {
    gap: spacing.lg,
  },
  certList: {
    gap: spacing.md,
  },
  certCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.lg,
  },
  certIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.mustardSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certBody: {
    flex: 1,
    minWidth: 220,
    gap: spacing.xs,
  },
  certTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  certMeta: {
    ...typography.bodySm,
    color: colors.muted,
  },
  certActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
