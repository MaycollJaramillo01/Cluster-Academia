import React, { useEffect } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { RolePolicy } from '@/core/models/RolePolicy';
import { useProfileQuery, useUpdateProfileMutation, useUploadPhotoMutation } from '@/features/profile/hooks/useProfile';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { ProfileSkeleton } from '@/shared/components/Skeleton';
import { FormInput, FormSwitch } from '@/shared/components/FormControls';
import { AccountAvatar } from '@/shared/components/AccountAvatar';
import { Badge, Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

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

const QUICK_LINKS: { href: '/blog' | '/challenges' | '/marketplace' | '/subscriptions' | '/receipts' | '/apoyar' | '/ficha' | '/verificar'; icon: keyof typeof Ionicons.glyphMap; label: string; desc: string }[] = [
  { href: '/blog', icon: 'newspaper-outline', label: 'Blog práctico', desc: 'Guías rápidas de marketing y ventas' },
  { href: '/challenges', icon: 'trophy-outline', label: 'Retos aplicados', desc: 'Suma XP y reclama bonos activos' },
  { href: '/marketplace', icon: 'folder-open-outline', label: 'Recursos digitales', desc: 'Plantillas y herramientas listas' },
  { href: '/subscriptions', icon: 'sparkles-outline', label: 'Membresías HNL', desc: 'Planes mensuales sin comisión FX' },
  { href: '/receipts', icon: 'receipt-outline', label: 'Mis recibos', desc: 'Historial de pagos y comprobantes' },
  { href: '/apoyar', icon: 'heart-outline', label: 'Apoyar la academia', desc: 'Donación mensual en Lempiras' },
  { href: '/ficha', icon: 'document-text-outline', label: 'Ficha de asociado', desc: 'Solicita tu alta en la comunidad' },
  { href: '/verificar', icon: 'qr-code-outline', label: 'Verificar constancia', desc: 'Comprueba un código público' },
];

function openLegal(path: string) {
  const base = (services.api.base || 'https://academia.cluster.marketing').replace(/\/$/, '');
  void Linking.openURL(`${base}${path}`);
}

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token, person: sessionPerson, logout } = useAuthStore();
  const { data: profile, isLoading, isError, refetch } = useProfileQuery();
  const updateProfile = useUpdateProfileMutation();
  const uploadPhoto = useUploadPhotoMutation();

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

  useEffect(() => {
    const source = profile || sessionPerson;
    if (source) {
      reset({
        name: source.name,
        phone: source.phone,
        niche: source.niche,
        bio: source.bio,
        instagramUrl: source.instagramUrl || '',
        portfolioUrl: source.portfolioUrl || '',
        paypalEmail: source.paypalEmail || '',
        consentEmail: source.consentEmail,
        consentWhatsapp: source.consentWhatsapp,
        reminders: source.reminders !== false,
      });
    }
  }, [sessionPerson, profile, reset]);

  const activePerson = profile || sessionPerson;

  const handleLogout = () => {
    logout();
    queryClient.clear();
  };

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error en tu perfil">
        <SectionHeader
          eyebrow="Cuenta de alumno"
          title="Mi cuenta"
          subtitle="Tu nombre aparecerá tal cual en las constancias digitales emitidas."
          action={
            sessionPerson ? (
              <Badge label="Sesión activa" tone="teal" />
            ) : (
              <Button label="Iniciar sesión" variant="dark" onPress={() => router.push('/auth/login')} />
            )
          }
        />

        {!token && !profile && !isLoading ? (
          <Card style={styles.formCard}>
            <Text style={styles.emailValue}>Entra con tu correo para ver tu perfil, tu rol, tus constancias y tus recibos.</Text>
            <Button label="Entrar a la Academia" variant="primary" onPress={() => router.push('/auth/login')} />
          </Card>
        ) : isLoading ? (
          <Card>
            <ProfileSkeleton />
          </Card>
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar tu perfil" onRetry={() => refetch()} />
        ) : (
          <Card style={styles.formCard}>
            <View style={styles.photoRow}>
              <AccountAvatar name={activePerson?.name} photoUrl={activePerson?.photoUrl} size={72} />
              <View style={styles.photoCopy}>
                <Text style={styles.emailValue}>{activePerson?.name || 'Tu cuenta'}</Text>
                <Text style={styles.quickDesc}>Se muestra en la barra de la app.</Text>
                {token ? (
                  <Button
                    label="Cambiar foto"
                    variant="secondary"
                    loading={uploadPhoto.isPending}
                    onPress={() => pickProfilePhoto((form) => uploadPhoto.mutate(form))}
                  />
                ) : null}
              </View>
            </View>
            <View style={styles.emailBox}>
              <View style={styles.roleHeader}>
                <View>
                  <Text style={styles.emailLabel}>Correo de acceso</Text>
                  <Text style={styles.emailValue}>{sessionPerson?.email || profile?.email}</Text>
                </View>
                <Badge
                  label={RolePolicy.label(sessionPerson?.role || profile?.role)}
                  tone={RolePolicy.isStaff(sessionPerson?.role || profile?.role) ? 'mustard' : 'teal'}
                />
              </View>
              <Text style={styles.roleDesc}>{RolePolicy.description(sessionPerson?.role || profile?.role)}</Text>
            </View>

            <FormInput control={control} name="name" label="Nombre completo" placeholder="Tu nombre" />
            <FormInput
              control={control}
              name="phone"
              label="WhatsApp"
              placeholder="+504 9999-0000"
              keyboardType="phone-pad"
            />
            <FormInput control={control} name="niche" label="Rubro o negocio" placeholder="Ej. Agencia, tienda local…" />
            <FormInput control={control} name="bio" label="Sobre ti" placeholder="Cuéntanos qué quieres lograr…" multiline />
            <FormInput
              control={control}
              name="instagramUrl"
              label="Instagram (opcional)"
              placeholder="https://instagram.com/tuusuario"
              autoCapitalize="none"
            />
            <FormInput
              control={control}
              name="portfolioUrl"
              label="Sitio web o portafolio (opcional)"
              placeholder="https://tunegocio.com"
              autoCapitalize="none"
            />

            <FormInput
              control={control}
              name="paypalEmail"
              label="Correo de PayPal (opcional)"
              placeholder="tu@correo.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <View style={styles.divider} />
            <FormSwitch
              control={control}
              name="reminders"
              label="Recordatorios del curso"
              description="Avisos para retomar las clases que dejaste a medias."
            />
            <FormSwitch
              control={control}
              name="consentEmail"
              label="Novedades por correo"
              description="Avisos de nuevos cursos y materiales gratuitos."
            />
            <FormSwitch
              control={control}
              name="consentWhatsapp"
              label="Recordatorios por WhatsApp"
              description="Soporte y seguimiento de tus cursos activos."
            />

            <View style={styles.actions}>
              <Button
                label="Guardar cambios"
                variant="primary"
                loading={updateProfile.isPending}
                onPress={handleSubmit((values) => updateProfile.mutate(values))}
              />
              {RolePolicy.canAccessTeacherPanel(activePerson?.role) ? (
                <Button label="Panel de maestros" variant="secondary" onPress={() => router.push('/teacher')} />
              ) : null}
              {RolePolicy.isStaff(activePerson?.role) ? (
                <Button label="Gestionar plataforma" variant="dark" onPress={() => router.push('/manage')} />
              ) : null}
              {sessionPerson ? (
                <Button label="Cerrar sesión" variant="ghost" onPress={handleLogout} />
              ) : (
                <Button label="Entrar con código" variant="secondary" onPress={() => router.push('/auth/login')} />
              )}
              <Button label="Privacidad" variant="ghost" onPress={() => openLegal('/privacidad')} />
              <Button label="Términos" variant="ghost" onPress={() => openLegal('/terminos')} />
            </View>
          </Card>
        )}

        <Card style={styles.formCard}>
          <Text style={styles.quickTitle}>Explorar Cluster Academia</Text>
          <View style={styles.quickList}>
            {QUICK_LINKS.map((item) => (
              <Pressable
                key={item.href}
                onPress={() => router.push(item.href)}
                style={({ pressed }) => [styles.quickRow, pressed && styles.quickRowPressed]}
              >
                <View style={styles.quickIcon}>
                  <Ionicons name={item.icon} size={18} color={colors.primary} />
                </View>
                <View style={styles.quickCopy}>
                  <Text style={styles.emailValue}>{item.label}</Text>
                  <Text style={styles.quickDesc}>{item.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </Card>
      </ErrorBoundary>
    </Screen>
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

const styles = StyleSheet.create({
  formCard: {
    gap: spacing.lg,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  photoCopy: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  emailBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: spacing.md,
    gap: 2,
  },
  emailLabel: {
    ...typography.eyebrow,
    color: colors.muted,
  },
  emailValue: {
    ...typography.label,
    color: colors.ink,
  },
  roleHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  roleDesc: {
    ...typography.bodySm,
    color: colors.muted,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  quickTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  quickList: {
    gap: spacing.xs,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  quickRowPressed: {
    backgroundColor: colors.bg,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCopy: {
    flex: 1,
    gap: 2,
  },
  quickDesc: {
    ...typography.bodySm,
    color: colors.muted,
  },
});
