import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useEffect, useState, useMemo } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { RolePolicy, type AppRole } from '@/core/models/RolePolicy';
import type { MessageKey } from '@/shared/i18n/messages';
import { services } from '@/core/services/ServiceRegistry';
import { useMyCoursesQuery } from '@/features/courses/hooks/useCourses';
import { useCancelPlanMutation, usePlansQuery, useReceiptsQuery } from '@/features/content/hooks/useContent';
import { useCertificatesQuery, useProfileQuery, useUpdateProfileMutation, useUploadPhotoMutation } from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { FormInput, FormSwitch } from '@/shared/components/FormControls';
import { ProfileSkeleton } from '@/shared/components/Skeleton';
import { AccountAvatar } from '@/shared/components/AccountAvatar';
import { AppearanceControls } from '@/shared/components/AppearanceControls';
import { Badge, Button, Card, EmptyState, ProgressBar, Screen } from '@/shared/components/Primitives';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre completo.'),
  phone: z.string().trim().max(30, 'Número demasiado largo.'),
  niche: z.string().trim().max(80, 'Máximo 80 caracteres.'),
  bio: z.string().trim().max(400, 'Máximo 400 caracteres.'),
  instagramUrl: z.string().trim().max(240, 'Máximo 240 caracteres.'),
  portfolioUrl: z.string().trim().max(240, 'Máximo 240 caracteres.'),
  paypalEmail: z.string().trim().max(240, 'Máximo 240 caracteres.'),
  consentEmail: z.boolean(),
  consentWhatsapp: z.boolean(),
  reminders: z.boolean(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;
type SectionId = 'perfil' | 'cursos' | 'membresia' | 'pagos' | 'constancias' | 'ajustes';

const SECTIONS: { id: SectionId; label: MessageKey; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'perfil', label: 'account.navProfile', icon: 'person-outline' },
  { id: 'cursos', label: 'account.navCourses', icon: 'play-circle-outline' },
  { id: 'membresia', label: 'account.navPlan', icon: 'sparkles-outline' },
  { id: 'pagos', label: 'account.navPay', icon: 'card-outline' },
  { id: 'constancias', label: 'account.navCerts', icon: 'ribbon-outline' },
  { id: 'ajustes', label: 'account.navSettings', icon: 'settings-outline' },
];

function roleKey(role?: AppRole | null): MessageKey {
  if (role === 'profesor' || role === 'contenido' || role === 'finanzas' || role === 'superadmin') {
    return `role.${role}`;
  }
  return 'role.alumno';
}

const money = new MoneyFormatter('HNL');

function openLegal(path: string) {
  const base = (services.api.base || 'https://academia.cluster.marketing').replace(/\/$/, '');
  void Linking.openURL(`${base}${path}`);
}

export default function ProfileScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const { isMobile } = useResponsive();
  const queryClient = useQueryClient();
  const { token, person: sessionPerson, logout } = useAuthStore();
  const { data: profile, isLoading, isError, refetch } = useProfileQuery();
  const courses = useMyCoursesQuery();
  const plans = usePlansQuery();
  const receipts = useReceiptsQuery();
  const certificates = useCertificatesQuery();
  const updateProfile = useUpdateProfileMutation();
  const uploadPhoto = useUploadPhotoMutation();
  const cancelPlan = useCancelPlanMutation();
  const [section, setSection] = useState<SectionId>('perfil');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pushToast = useUiStore((state) => state.pushToast);
  const { t } = useI18n();

  const { control, handleSubmit, reset } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      phone: '',
      niche: '',
      bio: '',
      instagramUrl: '',
      portfolioUrl: '',
      paypalEmail: '',
      consentEmail: true,
      consentWhatsapp: true,
      reminders: true,
    },
  });

  const activePerson = profile || sessionPerson;
  const loggedIn = Boolean(token || activePerson);

  useEffect(() => {
    if (!activePerson) return;
    reset({
      name: activePerson.name,
      phone: activePerson.phone,
      niche: activePerson.niche,
      bio: activePerson.bio,
      instagramUrl: activePerson.instagramUrl || '',
      portfolioUrl: activePerson.portfolioUrl || '',
      paypalEmail: activePerson.paypalEmail || '',
      consentEmail: activePerson.consentEmail,
      consentWhatsapp: activePerson.consentWhatsapp,
      reminders: activePerson.reminders !== false,
    });
  }, [activePerson, reset]);

  const handleLogout = () => {
    logout();
    queryClient.clear();
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await services.profile.deleteAccount();
      handleLogout();
      router.replace('/auth/login');
    } catch (error) {
      setDeleting(false);
      pushToast(error instanceof Error ? error.message : t('toast.deleteError'), 'danger');
    }
  };

  const save = handleSubmit((values) => updateProfile.mutate(values));

  return (
    <Screen>
      <ErrorBoundary fallbackTitle={t('error.profile')}>
        <Text style={styles.eyebrow}>{t('account.eyebrow')}</Text>
        <Text style={styles.title}>{t('account.title')}</Text>

        {!loggedIn && !isLoading ? (
          <Card style={styles.panel}>
            <Text style={styles.body}>{t('account.loginPrompt')}</Text>
            <Button label={t('account.login')} variant="primary" onPress={() => router.push('/auth/login')} />
          </Card>
        ) : isLoading ? (
          <Card>
            <ProfileSkeleton />
          </Card>
        ) : isError ? (
          <ErrorFallback title={t('error.profileLoad')} onRetry={() => refetch()} />
        ) : (
          <View style={styles.page}>
            <Card style={styles.headerCard}>
              <AccountAvatar name={activePerson?.name} photoUrl={activePerson?.photoUrl} size={72} />
              <View style={styles.headerCopy}>
                <Text style={styles.name}>{activePerson?.name || t('account.title')}</Text>
                <Text style={styles.muted}>{activePerson?.email}</Text>
                <Badge
                  label={t(roleKey(activePerson?.role))}
                  tone={RolePolicy.isStaff(activePerson?.role) ? 'mustard' : 'teal'}
                />
              </View>
              <Button label={t('account.edit')} variant="secondary" onPress={() => setSection('perfil')} />
            </Card>

            <View style={[styles.stats, isMobile && styles.statsStack]}>
              <Stat label={t('account.courses')} value={String(courses.data?.length ?? 0)} />
              <Stat label={t('account.subscription')} value={plans.data?.current?.planName || t('account.noPlan')} />
              <Stat label={t('account.certificates')} value={String(certificates.data?.length ?? 0)} />
            </View>

            <View style={[styles.layout, isMobile && styles.layoutStack]}>
              {isMobile ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navScroll}>
                  {SECTIONS.map((item) => (
                    <NavItem key={item.id} item={item} active={section === item.id} onPress={() => setSection(item.id)} />
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.nav}>
                  {SECTIONS.map((item) => (
                    <NavItem key={item.id} item={item} active={section === item.id} onPress={() => setSection(item.id)} />
                  ))}
                </View>
              )}

              <View style={styles.content}>
                {section === 'perfil' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.profile')}</Text>
                    <Text style={styles.muted}>{t('account.profileHint')}</Text>
                    <View style={styles.photoRow}>
                      <AccountAvatar name={activePerson?.name} photoUrl={activePerson?.photoUrl} size={64} />
                      {token ? (
                        <Button
                          label={t('account.photo')}
                          variant="secondary"
                          loading={uploadPhoto.isPending}
                          onPress={() => pickProfilePhoto((form) => uploadPhoto.mutate(form))}
                        />
                      ) : null}
                    </View>
                    <FormInput control={control} name="name" label={t('account.name')} placeholder={t('auth.namePh')} />
                    <FormInput control={control} name="phone" label={t('account.phone')} placeholder="+504 9999-0000" keyboardType="phone-pad" />
                    <FormInput control={control} name="niche" label={t('account.niche')} placeholder="Ej. Agencia, tienda local…" />
                    <FormInput control={control} name="bio" label={t('account.bio')} placeholder="Cuéntanos qué quieres lograr…" multiline />
                    <FormInput control={control} name="instagramUrl" label={t('account.instagram')} placeholder="https://instagram.com/tuusuario" autoCapitalize="none" />
                    <FormInput control={control} name="portfolioUrl" label={t('account.website')} placeholder="https://tunegocio.com" autoCapitalize="none" />
                    <Button label={t('account.saveProfile')} variant="primary" loading={updateProfile.isPending} onPress={save} />
                  </Card>
                ) : null}

                {section === 'cursos' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.bought')}</Text>
                    <Text style={styles.muted}>{t('account.boughtHint')}</Text>
                    {courses.isLoading ? <Text style={styles.muted}>{t('account.loadingCourses')}</Text> : null}
                    {courses.isError ? <Button label={t('account.retry')} variant="ghost" onPress={() => courses.refetch()} /> : null}
                    {!courses.isLoading && !courses.data?.length ? (
                      <EmptyState
                        icon="play-circle-outline"
                        title={t('account.emptyCourses')}
                        description={t('account.emptyCoursesBody')}
                        actionLabel={t('account.seeCatalog')}
                        onAction={() => router.push('/(tabs)/catalog')}
                      />
                    ) : (
                      courses.data?.map((course) => (
                        <Pressable key={course.id} onPress={() => router.push(`/course/${course.slug}`)} style={styles.row}>
                          <View style={styles.rowCopy}>
                            <Text style={styles.rowTitle}>{course.title}</Text>
                            <Text style={styles.muted}>{course.data.completedLessons} {t('account.lessonsOf')} {course.data.lessonCount} {t('account.classes')} · {course.progressPercent}%</Text>
                            <ProgressBar percent={course.progressPercent} />
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                        </Pressable>
                      ))
                    )}
                  </Card>
                ) : null}

                {section === 'membresia' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.subscription')}</Text>
                    {plans.data?.current ? (
                      <View style={styles.block}>
                        <Badge label={plans.data.current.status === 'activa' ? t('account.planActive') : t('account.planEnding')} tone="mustard" />
                        <Text style={styles.rowTitle}>{plans.data.current.planName}</Text>
                        <Text style={styles.muted}>{t('account.planUntil')} {plans.data.current.currentPeriodEnd}</Text>
                        {plans.data.current.status === 'activa' ? (
                          <Button label={t('account.stopRenew')} variant="ghost" loading={cancelPlan.isPending} onPress={() => cancelPlan.mutate()} />
                        ) : null}
                      </View>
                    ) : (
                      <Text style={styles.body}>{t('account.noMembership')}</Text>
                    )}
                    <Button label={t('account.seePlans')} variant="primary" onPress={() => router.push('/subscriptions')} />
                  </Card>
                ) : null}

                {section === 'pagos' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.payments')}</Text>
                    <View style={styles.method}>
                      <Ionicons name="card-outline" size={20} color={colors.primary} />
                      <View style={styles.rowCopy}>
                        <Text style={styles.rowTitle}>{t('account.card')}</Text>
                        <Text style={styles.muted}>{t('account.cardBody')}</Text>
                      </View>
                    </View>
                    <View style={styles.method}>
                      <Ionicons name="business-outline" size={20} color={colors.primary} />
                      <View style={styles.rowCopy}>
                        <Text style={styles.rowTitle}>{t('account.transfer')}</Text>
                        <Text style={styles.muted}>{t('account.transferBody')}</Text>
                      </View>
                    </View>
                    <FormInput
                      control={control}
                      name="paypalEmail"
                      label={t('account.paypal')}
                      placeholder="tu@correo.com"
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                    <Text style={styles.muted}>{t('account.paypalHint')}</Text>
                    <Button label={t('account.savePaypal')} variant="secondary" loading={updateProfile.isPending} onPress={save} />
                    <Text style={styles.panelTitle}>{t('account.recentPayments')}</Text>
                    {!receipts.data?.length ? (
                      <Text style={styles.muted}>{t('account.noPayments')}</Text>
                    ) : (
                      receipts.data.slice(0, 6).map((item) => (
                        <Pressable key={item.id} onPress={() => router.push(`/receipts/${item.id}` as Href)} style={styles.row}>
                          <View style={styles.rowCopy}>
                            <Text style={styles.rowTitle}>{item.concept}</Text>
                            <Text style={styles.muted}>{item.method} · {item.createdAt}</Text>
                          </View>
                          <Text style={styles.amount}>{money.formatCents(item.amountCents)}</Text>
                        </Pressable>
                      ))
                    )}
                    <Button label={t('account.allReceipts')} variant="ghost" onPress={() => router.push('/receipts')} />
                  </Card>
                ) : null}

                {section === 'constancias' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.certs')}</Text>
                    {!certificates.data?.length ? (
                      <EmptyState
                        icon="ribbon-outline"
                        title={t('account.noCerts')}
                        description={t('account.noCertsBody')}
                      />
                    ) : (
                      certificates.data.map((item) => (
                        <Pressable key={item.id} onPress={() => router.push(`/certificate/${item.id}` as Href)} style={styles.row}>
                          <View style={styles.rowCopy}>
                            <Text style={styles.rowTitle}>{item.courseTitle}</Text>
                            <Text style={styles.muted}>{item.shared ? t('account.certPublic') : t('account.certPrivate')}</Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                        </Pressable>
                      ))
                    )}
                  </Card>
                ) : null}

                {section === 'ajustes' ? (
                  <Card style={styles.panel}>
                    <Text style={styles.panelTitle}>{t('account.settings')}</Text>
                    <AppearanceControls />
                    <View style={styles.emailBox}>
                      <Text style={styles.eyebrow}>{t('account.email')}</Text>
                      <Text style={styles.rowTitle}>{activePerson?.email}</Text>
                      <Text style={styles.muted}>{t('account.emailHint')}</Text>
                    </View>
                    <FormSwitch control={control} name="reminders" label={t('account.reminders')} description={t('account.remindersBody')} />
                    <FormSwitch control={control} name="consentEmail" label={t('account.emailNews')} description={t('account.emailNewsBody')} />
                    <FormSwitch control={control} name="consentWhatsapp" label={t('account.whatsapp')} description={t('account.whatsappBody')} />
                    <Button label={t('account.saveNotices')} variant="primary" loading={updateProfile.isPending} onPress={save} />
                    {RolePolicy.canAccessTeacherPanel(activePerson?.role) ? (
                      <Button label={t('account.teacherPanel')} variant="secondary" onPress={() => router.push('/teacher')} />
                    ) : null}
                    {RolePolicy.isStaff(activePerson?.role) ? (
                      <Button label={t('account.manage')} variant="dark" onPress={() => router.push('/manage')} />
                    ) : null}
                    <Button label={t('account.application')} variant="ghost" onPress={() => router.push('/ficha')} />
                    <Button label={t('account.logout')} variant="ghost" onPress={handleLogout} />
                    <Button label={t('account.privacy')} variant="ghost" onPress={() => openLegal('/privacidad')} />
                    <Button label={t('account.terms')} variant="ghost" onPress={() => openLegal('/terminos')} />
                    {sessionPerson && !RolePolicy.isStaff(activePerson?.role) ? (
                      confirmDelete ? (
                        <View style={styles.block}>
                          <Text style={styles.muted}>{t('account.deleteBody')}</Text>
                          <Button label={t('account.deleteConfirm')} variant="dark" loading={deleting} onPress={handleDelete} />
                          <Button label={t('account.cancel')} variant="ghost" onPress={() => setConfirmDelete(false)} />
                        </View>
                      ) : (
                        <Button label={t('account.delete')} variant="ghost" onPress={() => setConfirmDelete(true)} />
                      )
                    ) : null}
                    {sessionPerson && RolePolicy.isStaff(activePerson?.role) ? (
                      <Text style={styles.muted}>{t('account.staffHint')}</Text>
                    ) : null}
                  </Card>
                ) : null}
              </View>
            </View>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function NavItem({
  item,
  active,
  onPress,
}: {
  item: (typeof SECTIONS)[number];
  active: boolean;
  onPress: () => void;
}) {
  const { colors, styles } = useStyles();
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} style={[styles.navItem, active && styles.navItemActive]}>
      <Ionicons name={item.icon} size={18} color={active ? colors.primary : colors.muted} />
      <Text style={[styles.navLabel, active && styles.navLabelActive]}>{t(item.label)}</Text>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

function pickProfilePhoto(onFile: (form: FormData) => void) {
  if (Platform.OS === 'web') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const form = new FormData();
      form.append('photo', file);
      onFile(form);
    };
    input.click();
    return;
  }
  void import('expo-document-picker').then(async (picker) => {
    const result = await picker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const form = new FormData();
    form.append('photo', {
      uri: asset.uri,
      name: asset.name ?? 'foto.jpg',
      type: asset.mimeType || 'image/jpeg',
    } as unknown as Blob);
    onFile(form);
  });
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  eyebrow: { ...typography.eyebrow, color: colors.primary },
  title: { ...typography.h1, color: colors.ink },
  name: { ...typography.h2, color: colors.ink },
  body: { ...typography.body, color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
  page: { gap: spacing.lg },
  headerCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.lg },
  headerCopy: { flex: 1, minWidth: 180, gap: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.md },
  statsStack: { flexDirection: 'column' },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: 2 },
  statValue: { ...typography.h3, color: colors.ink },
  layout: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg, width: '100%' },
  layoutStack: { flexDirection: 'column', alignItems: 'stretch' },
  nav: { width: 230, gap: spacing.xs },
  navScroll: { gap: spacing.sm, paddingBottom: spacing.sm },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  navItemActive: { backgroundColor: colors.primarySoft },
  navLabel: { ...typography.label, color: colors.muted },
  navLabelActive: { color: colors.primary },
  content: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  panel: { gap: spacing.md },
  panelTitle: { ...typography.h3, color: colors.ink },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  block: { gap: spacing.sm },
  method: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...typography.label, color: colors.ink },
  amount: { ...typography.label, color: colors.ink },
  emailBox: { backgroundColor: colors.bg, borderRadius: radius.sm, padding: spacing.md, gap: spacing.xs },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
