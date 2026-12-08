import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useBlogPostsQuery, useNewsletterMutation } from '@/features/content/hooks/useContent';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Badge, Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function BlogScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const { data: posts, isLoading, isError, refetch } = useBlogPostsQuery();
  const newsletter = useNewsletterMutation();
  const [email, setEmail] = useState('');

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al cargar el blog">
        <SectionHeader
          eyebrow="Blog práctico · Cluster Academia"
          title="Notas de la Academia"
          subtitle="Guías rápidas sobre marketing, pauta, ventas y herramientas digitales."
        />

        <Card style={styles.card}>
          <Text style={styles.title}>Avisos de nuevas notas</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="tu@correo.com"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          <Button
            label="Quiero recibirlas"
            variant="primary"
            loading={newsletter.isPending}
            onPress={() => {
              newsletter.mutate(email.trim(), { onSuccess: () => setEmail('') });
            }}
          />
        </Card>

        {isLoading ? (
          <CourseListSkeleton count={2} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar las notas" onRetry={() => refetch()} />
        ) : !posts?.length ? (
          <EmptyState icon="newspaper-outline" title="Sin notas todavía" description="Pronto publicaremos nuevos artículos." />
        ) : (
          <View style={styles.list}>
            {posts.map((post) => (
              <Pressable key={post.id} onPress={() => router.push(`/blog/${post.slug}`)}>
                <Card style={styles.card}>
                  <Badge label={post.authorName} tone="teal" />
                  <Text style={styles.title}>{post.title}</Text>
                  <Text style={styles.excerpt}>{post.excerpt}</Text>
                  <Text style={styles.date}>{post.publishedAt} · Leer nota →</Text>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  title: { ...typography.h2, color: colors.ink },
  excerpt: { ...typography.body, color: colors.muted },
  date: { ...typography.label, color: colors.primary },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
