import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { RolePolicy } from '@/core/models/RolePolicy';
import { useManageHomeQuery, useReviewDecisionMutation } from '@/features/manage/useManage';
import { Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const LINKS: { href: Href; label: string; area: 'content' | 'finance' }[] = [
  { href: '/manage/people', label: 'Personas', area: 'content' },
  { href: '/manage/blog', label: 'Blog', area: 'content' },
  { href: '/manage/challenges', label: 'Retos', area: 'content' },
  { href: '/manage/plans', label: 'Planes', area: 'content' },
  { href: '/manage/products', label: 'Marketplace', area: 'content' },
  { href: '/manage/applications', label: 'Fichas', area: 'content' },
  { href: '/manage/coupons', label: 'Cupones', area: 'finance' },
  { href: '/manage/transfers', label: 'Transferencias', area: 'finance' },
  { href: '/manage/sales', label: 'Ventas', area: 'finance' },
  { href: '/manage/payouts', label: 'Liquidaciones', area: 'finance' },
  { href: '/manage/analytics', label: 'Analítica', area: 'finance' },
  { href: '/manage/clients', label: 'Clientes', area: 'finance' },
  { href: '/manage/donations', label: 'Donaciones', area: 'finance' },
];

export default function ManageHomeScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const person = useAuthStore((state) => state.person);
  const home = useManageHomeQuery();
  const decision = useReviewDecisionMutation();
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (!person || !RolePolicy.isStaff(person.role)) {
    return (
      <Screen narrow>
        <EmptyState icon="lock-closed-outline" title="Panel de gestión" description="Entra con una cuenta de profesor, contenido, finanzas o superadmin." actionLabel="Iniciar sesión" onAction={() => router.push('/auth/login')} />
      </Screen>
    );
  }

  const areas = home.data?.areas;

  return (
    <Screen>
      <SectionHeader eyebrow="Gestión" title="Operar la academia" subtitle="Publica cursos, atiende alumnos y administra el catálogo desde la misma app." />
      <View style={styles.links}>
        {LINKS.filter((item) => (item.area === 'content' ? areas?.content : areas?.finance)).map((item) => (
          <Button key={item.label} label={item.label} variant="secondary" onPress={() => router.push(item.href)} />
        ))}
        {RolePolicy.canAccessTeacherPanel(person.role) ? (
          <Button label="Mis cursos" variant="dark" onPress={() => router.push('/teacher')} />
        ) : null}
      </View>

      {areas?.publish ? (
        <Card style={styles.block}>
          <Text style={styles.title}>Revisiones de cursos</Text>
          {!home.data?.reviews.length ? <Text style={styles.muted}>No hay cursos esperando publicación.</Text> : home.data.reviews.map((course) => (
            <View key={course.id} style={styles.row}>
              <Text style={styles.name}>{course.title}</Text>
              <Text style={styles.muted}>{course.teacher || 'Academia'} · {course.lessons} clases{course.revision ? ' · actualización' : ''}</Text>
              <TextInput
                value={notes[course.id] || ''}
                onChangeText={(value) => setNotes((current) => ({ ...current, [course.id]: value }))}
                placeholder="Observaciones si lo devuelves"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
              <View style={styles.actions}>
                <Button label="Publicar" variant="primary" loading={decision.isPending} onPress={() => decision.mutate({ id: course.id, action: 'publish' })} />
                <Button label="Devolver" variant="secondary" onPress={() => decision.mutate({ id: course.id, action: 'return', feedback: notes[course.id] || '' })} />
                <Button label="Operar" variant="ghost" onPress={() => router.push(`/manage/course/${course.id}` as Href)} />
              </View>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  block: { gap: spacing.lg, marginTop: spacing.xl },
  row: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  title: { ...typography.h3, color: colors.ink },
  name: { ...typography.body, fontWeight: '700', color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
