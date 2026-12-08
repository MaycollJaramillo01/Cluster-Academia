import React, { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CourseArtwork, HERO_ART } from '@/core/models/CourseArtwork';
import type { CourseTopicId } from '@/core/models/CourseModel';
import { useCoursesQuery } from '@/features/courses/hooks/useCourses';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, ProgressBar, ResponsiveGrid, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { useUiStore } from '@/state/useUiStore';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

const TOPICS: { id: CourseTopicId; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
  { id: 'marketing', label: 'Marketing y Pauta', icon: 'megaphone-outline', desc: 'Anuncios y campañas para medir resultados.' },
  { id: 'diseno', label: 'Diseño y Contenido', icon: 'color-palette-outline', desc: 'Identidad visual y piezas para comunicar.' },
  { id: 'ventas', label: 'Ventas y Negocios', icon: 'logo-whatsapp', desc: 'Conversaciones que convierten el interés en venta.' },
  { id: 'tecnologia', label: 'Tecnología e IA', icon: 'hardware-chip-outline', desc: 'Automatización aplicada al trabajo diario.' },
];

const METHODOLOGY = [
  { icon: 'time-outline' as const, title: 'Clases directas', body: 'Cada lección va a la ejecución, para aplicarla el mismo día.' },
  { icon: 'shield-checkmark-outline' as const, title: 'Constancia con QR', body: 'Certificado verificable para compartir cuando terminas el curso.' },
  { icon: 'logo-whatsapp' as const, title: 'Soporte en Honduras', body: 'Dudas de acceso, tareas o campañas por WhatsApp.' },
];

const FAQ_ITEMS = [
  ['¿Cómo empiezo un curso?', 'Elige un curso, revisa su contenido e inscríbete. Entra con el mismo correo para verlo en Mis cursos.'],
  ['¿Puedo ver una clase antes de inscribirme?', 'Si el curso tiene una clase de muestra, aparece marcada en el temario.'],
  ['¿En qué horario puedo estudiar?', 'Las clases quedan grabadas. Tu avance se guarda para cuando vuelvas.'],
  ['¿Dónde están los materiales?', 'Dentro de cada clase, en Materiales y descargas.'],
  ['¿Cómo consigo mi constancia?', 'Completa las clases y las actividades. Después puedes emitirla desde el curso.'],
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { isDesktop } = useResponsive();
  const setSelectedTopic = useUiStore((state) => state.setSelectedTopic);
  const { data: courses, isLoading, isError, refetch } = useCoursesQuery();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const freeCourse = courses?.find((course) => course.isFree) ?? courses?.[0];
  const heroCourse = freeCourse ?? courses?.[0];
  const countByTopic = (id: CourseTopicId) => (courses || []).filter((course) => course.data.topicId === id).length;

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al mostrar el inicio">
        <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>CLUSTER ACADEMIA · APRENDE HACIENDO</Text>
            <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
              Aprende marketing que <Text style={styles.heroItalic}>sí vende.</Text>
            </Text>
            <Text style={styles.heroSubtitle}>
              Cursos prácticos del equipo de Cluster, en lempiras y sin comisión por cambio de divisa.
            </Text>
            <View style={styles.heroActions}>
              <Button label="Explorar cursos" variant="dark" onPress={() => router.push('/(tabs)/catalog')} />
              <Button
                label="Empezar gratis"
                variant="secondary"
                onPress={() => router.push(freeCourse ? `/course/${freeCourse.slug}` : '/(tabs)/catalog')}
              />
            </View>
            <View style={styles.trustRow}>
              <Badge label="HN" tone="mustard" />
              <Text style={styles.trustText}>Tegucigalpa y San Pedro Sula</Text>
            </View>
          </View>

          <Card style={styles.heroCard} padded={false}>
            <Pressable
              onPress={() => router.push(heroCourse ? `/course/${heroCourse.slug}` : '/(tabs)/catalog')}
              style={styles.heroMedia}
            >
              <Image source={HERO_ART} style={styles.heroImage} resizeMode="cover" accessibilityLabel="Clase práctica en Cluster Academia" />
              <View style={styles.heroPlayWrap}>
                <View style={styles.heroPlay}>
                  <Ionicons name="play" size={22} color={colors.white} />
                </View>
              </View>
            </Pressable>
            <View style={styles.heroCardBody}>
              <View style={styles.heroCardTop}>
                <Text style={styles.heroCardMeta}>
                  {heroCourse?.data.lessonCount || 6} clases
                  {heroCourse?.durationLabel ? ` · ${heroCourse.durationLabel}` : ''}
                </Text>
                <Badge label={heroCourse?.data.enrolled ? 'En progreso' : 'Para empezar'} tone="mustard" />
              </View>
              <Text style={styles.heroCardTitle}>{heroCourse?.title || 'Meta Ads para negocios locales'}</Text>
              {heroCourse?.data.enrolled ? <ProgressBar percent={heroCourse.progressPercent} /> : null}
              <Pressable onPress={() => router.push(heroCourse ? `/course/${heroCourse.slug}` : '/(tabs)/catalog')}>
                <Text style={styles.inlineLinkText}>{heroCourse?.data.enrolled ? 'Continuar lección' : 'Ver la clase de muestra'}</Text>
              </Pressable>
            </View>
          </Card>
        </View>

        <View style={styles.topicGrid}>
          {TOPICS.map((topic) => (
            <Pressable
              key={topic.id}
              onPress={() => {
                setSelectedTopic(topic.id);
                router.push('/(tabs)/catalog');
              }}
              style={({ pressed }) => [styles.topicCard, pressed && styles.pressed]}
            >
              <View style={styles.topicTop}>
                <View style={styles.topicIcon}>
                  <Ionicons name={topic.icon} size={18} color={colors.primary} />
                </View>
                <Text style={styles.topicCount}>{countByTopic(topic.id)}</Text>
              </View>
              <Text style={styles.topicTitle}>{topic.label}</Text>
              <Text style={styles.topicDesc} numberOfLines={2}>{topic.desc}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <SectionHeader
            eyebrow="Plan de estudios"
            title="Cursos para aplicar esta semana"
            action={<Button label="Ver catálogo" variant="ghost" icon="arrow-forward" onPress={() => router.push('/(tabs)/catalog')} />}
          />
          {isLoading ? (
            <CourseListSkeleton count={4} desktopColumns={4} />
          ) : isError ? (
            <ErrorFallback title="No pudimos cargar los cursos" onRetry={() => refetch()} />
          ) : (
            <ResponsiveGrid desktopColumns={4} tabletColumns={2} mobileColumns={1}>
              {(courses || []).map((course) => (
                <CourseCard key={course.id} course={course} onPress={() => router.push(`/course/${course.slug}`)} />
              ))}
            </ResponsiveGrid>
          )}
        </View>

        <Card style={styles.methodSection}>
          <SectionHeader eyebrow="Sin relleno" title="Hecho para quien ya tiene un negocio" />
          <View style={styles.methodGrid}>
            {METHODOLOGY.map((item) => (
              <View key={item.title} style={styles.methodItem}>
                <View style={styles.methodIcon}>
                  <Ionicons name={item.icon} size={18} color={colors.primary} />
                </View>
                <Text style={styles.methodTitle}>{item.title}</Text>
                <Text style={styles.methodBody}>{item.body}</Text>
              </View>
            ))}
          </View>
          <View style={styles.paymentBar}>
            <Text style={styles.paymentTitle}>Tarjeta o transferencia en lempiras</Text>
            <Text style={styles.paymentSub}>BAC, Ficohsa, Atlántida y Banpaís. Sin comisión por cambio de divisa.</Text>
            <Pressable onPress={() => Linking.openURL('https://wa.me/50499990000')}>
              <Text style={styles.inlineLinkText}>Hablar por WhatsApp</Text>
            </Pressable>
          </View>
        </Card>

        {freeCourse ? (
          <Card dark padded={false} style={styles.freeBanner}>
            <View style={[styles.freeBannerInner, isDesktop && styles.freeBannerDesktop]}>
              <View style={[styles.freeArtFrame, isDesktop && styles.freeArtFrameDesktop]}>
                <Image
                  source={CourseArtwork.forCourse(freeCourse.data)}
                  style={styles.freeArt}
                  resizeMode="cover"
                  accessibilityLabel={freeCourse.title}
                />
              </View>
              <View style={styles.freeCopy}>
                <Badge label="Empieza sin costo" tone="mustard" />
                <Text style={styles.freeTitle}>{freeCourse.title}</Text>
                <Text style={styles.freeDesc} numberOfLines={3}>{freeCourse.data.description}</Text>
                <Button label="Empezar este curso" variant="primary" onPress={() => router.push(`/course/${freeCourse.slug}`)} />
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.faqWrap}>
          <SectionHeader eyebrow="Dudas rápidas" title="Preguntas frecuentes" />
          <Card padded={false}>
            {FAQ_ITEMS.map(([question, answer], idx) => {
              const expanded = openFaq === idx;
              return (
                <View key={question} style={[styles.faqItem, idx > 0 && styles.faqDivider]}>
                  <Pressable onPress={() => setOpenFaq(expanded ? null : idx)} style={styles.faqTrigger}>
                    <Text style={styles.faqQuestion}>{question}</Text>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
                  </Pressable>
                  {expanded ? <Text style={styles.faqAnswer}>{answer}</Text> : null}
                </View>
              );
            })}
          </Card>
        </View>
      </ErrorBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.xl, paddingVertical: spacing.md },
  heroDesktop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxxl },
  heroLeft: { flex: 1, gap: spacing.lg },
  heroEyebrow: { ...typography.eyebrow, color: colors.primary },
  heroTitle: { ...typography.hero, color: colors.ink },
  heroTitleDesktop: { fontSize: 52, lineHeight: 56, letterSpacing: -1.4 },
  heroItalic: { color: colors.primary, fontStyle: 'italic' },
  heroSubtitle: { ...typography.body, color: colors.muted, maxWidth: 480 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trustText: { ...typography.bodySm, color: colors.muted },
  heroCard: { flex: 1, maxWidth: 480, width: '100%', overflow: 'hidden' },
  heroMedia: { width: '100%', aspectRatio: 16 / 10, backgroundColor: colors.ink },
  heroImage: { width: '100%', height: '100%' },
  heroPlayWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  heroPlay: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCardBody: { padding: spacing.lg, gap: spacing.sm },
  heroCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  heroCardMeta: { ...typography.bodySm, color: colors.muted },
  heroCardTitle: { ...typography.h3, color: colors.ink },
  inlineLinkText: { ...typography.label, color: colors.primary },
  topicGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  topicCard: {
    flex: 1,
    minWidth: 210,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.9 },
  topicTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topicIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicCount: { ...typography.label, color: colors.muted },
  topicTitle: { ...typography.h3, color: colors.ink },
  topicDesc: { ...typography.bodySm, color: colors.muted },
  section: { gap: spacing.lg },
  methodSection: { gap: spacing.xl },
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  methodItem: { flex: 1, minWidth: 200, gap: spacing.sm },
  methodIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodTitle: { ...typography.h3, color: colors.ink },
  methodBody: { ...typography.bodySm, color: colors.muted },
  paymentBar: {
    gap: 4,
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    padding: spacing.lg,
  },
  paymentTitle: { ...typography.label, color: colors.ink },
  paymentSub: { ...typography.bodySm, color: colors.muted },
  freeBanner: { overflow: 'hidden' },
  freeBannerInner: {},
  freeBannerDesktop: { flexDirection: 'row-reverse', alignItems: 'stretch' },
  freeArtFrame: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', backgroundColor: colors.ink },
  freeArtFrameDesktop: { width: '46%', aspectRatio: undefined, alignSelf: 'stretch', minHeight: 280 },
  freeArt: { width: '100%', height: '100%' },
  freeCopy: { flex: 1, alignItems: 'flex-start', gap: spacing.md, padding: spacing.xl },
  freeTitle: { ...typography.h1, color: colors.white },
  freeDesc: { ...typography.body, color: '#D5DDE0' },
  faqWrap: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: spacing.md },
  faqItem: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  faqDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  faqTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  faqQuestion: { ...typography.label, fontSize: 15, color: colors.ink, flex: 1 },
  faqAnswer: { ...typography.bodySm, color: colors.muted, marginTop: spacing.sm },
});
