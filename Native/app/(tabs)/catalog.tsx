import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { CourseTopicId } from '@/core/models/CourseModel';
import { useCoursesQuery } from '@/features/courses/hooks/useCourses';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { EmptyState, ResponsiveGrid, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

const ORDERS: { id: '' | 'precio-asc' | 'precio-desc' | 'nombre'; label: string }[] = [
  { id: '', label: 'Relevancia' },
  { id: 'precio-asc', label: 'Precio ↑' },
  { id: 'precio-desc', label: 'Precio ↓' },
  { id: 'nombre', label: 'Nombre' },
];

const DURATIONS: { id: '' | 'corta' | 'larga'; label: string }[] = [
  { id: '', label: 'Cualquier duración' },
  { id: 'corta', label: 'Hasta 2 h' },
  { id: 'larga', label: 'Más de 2 h' },
];

const TOPICS: { id: CourseTopicId | ''; label: string }[] = [
  { id: '', label: 'Todos' },
  { id: 'marketing', label: 'Marketing y Pauta' },
  { id: 'diseno', label: 'Diseño' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'tecnologia', label: 'Tecnología e IA' },
];

export default function CatalogScreen() {
  const router = useRouter();
  const {
    searchQuery,
    selectedTopic,
    priceFilter,
    order,
    duration,
    setSearchQuery,
    setSelectedTopic,
    setPriceFilter,
    setOrder,
    setDuration,
    resetCatalogFilters,
  } = useUiStore();

  const { data: courses, isLoading, isError, refetch } = useCoursesQuery({
    q: searchQuery,
    topic: selectedTopic,
    price: priceFilter,
    order,
    duration,
  });

  return (
    <Screen>
      <ErrorBoundary fallbackTitle="Error al mostrar el catálogo">
        <SectionHeader
          eyebrow="Catálogo de cursos"
          title="Explora nuestros cursos prácticos"
          subtitle="Precios claros en Lempiras (L. HNL) sin cargos ocultos."
        />

        <View style={styles.controls}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={colors.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Buscar por curso, tema o profesor…"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} accessibilityLabel="Limpiar búsqueda">
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.chipRow}>
            {TOPICS.map((topic) => {
              const active = selectedTopic === topic.id;
              return (
                <Pressable
                  key={topic.label}
                  onPress={() => setSelectedTopic(topic.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{topic.label}</Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setPriceFilter(priceFilter === 'gratis' ? '' : 'gratis')}
              style={[styles.chip, priceFilter === 'gratis' && styles.chipMustard]}
            >
              <Text style={[styles.chipText, priceFilter === 'gratis' && styles.chipMustardText]}>Solo gratis</Text>
            </Pressable>
            {ORDERS.map((item) => {
              const active = order === item.id;
              return (
                <Pressable key={item.label} onPress={() => setOrder(item.id)} style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
            {DURATIONS.filter((item) => item.id).map((item) => {
              const active = duration === item.id;
              return (
                <Pressable key={item.id} onPress={() => setDuration(active ? '' : item.id)} style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {isLoading ? (
          <CourseListSkeleton count={3} desktopColumns={3} />
        ) : isError ? (
          <ErrorFallback title="No pudimos cargar el catálogo" onRetry={() => refetch()} />
        ) : !courses?.length ? (
          <EmptyState
            icon="search-outline"
            title="No encontramos cursos con esos filtros"
            description="Prueba otra palabra clave o limpia los filtros activos."
            actionLabel="Limpiar filtros"
            onAction={resetCatalogFilters}
          />
        ) : (
          <View style={styles.resultsWrap}>
            <View style={styles.resultsMeta}>
              <Text style={styles.resultsCount}>
                Mostrando {courses.length} {courses.length === 1 ? 'curso' : 'cursos'}
              </Text>
              {searchQuery || selectedTopic || priceFilter || order || duration ? (
                <Pressable onPress={resetCatalogFilters}>
                  <Text style={styles.clearLink}>Limpiar filtros</Text>
                </Pressable>
              ) : null}
            </View>
            <ResponsiveGrid desktopColumns={3} tabletColumns={2} mobileColumns={1}>
              {courses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  onPress={() => router.push(`/course/${course.slug}`)}
                />
              ))}
            </ResponsiveGrid>
          </View>
        )}
      </ErrorBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.ink,
    paddingVertical: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  chipText: {
    ...typography.label,
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.white,
  },
  chipMustard: {
    backgroundColor: colors.mustard,
    borderColor: colors.mustard,
  },
  chipMustardText: {
    color: colors.onMustard,
  },
  resultsWrap: {
    gap: spacing.md,
  },
  resultsMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  resultsCount: {
    ...typography.bodySm,
    color: colors.muted,
  },
  clearLink: {
    ...typography.label,
    color: colors.primary,
  },
});
