import { useI18n, useTheme } from '@/state/usePrefsStore';
import type { MessageKey } from '@/shared/i18n/messages';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CourseTopicId } from '@/core/models/CourseModel';
import { useCoursesQuery } from '@/features/courses/hooks/useCourses';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { ErrorBoundary, ErrorFallback } from '@/shared/components/ErrorBoundary';
import { CourseListSkeleton } from '@/shared/components/Skeleton';
import { Button, EmptyState, ResponsiveGrid, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const ORDERS: { id: '' | 'precio-asc' | 'precio-desc' | 'nombre'; label: MessageKey }[] = [
  { id: '', label: 'catalog.relevance' },
  { id: 'precio-asc', label: 'catalog.priceAsc' },
  { id: 'precio-desc', label: 'catalog.priceDesc' },
  { id: 'nombre', label: 'catalog.name' },
];

const DURATIONS: { id: '' | 'corta' | 'larga'; label: MessageKey }[] = [
  { id: '', label: 'catalog.anyDuration' },
  { id: 'corta', label: 'catalog.short' },
  { id: 'larga', label: 'catalog.long' },
];

const TOPICS: { id: CourseTopicId | ''; label: MessageKey }[] = [
  { id: '', label: 'catalog.all' },
  { id: 'marketing', label: 'topic.marketing' },
  { id: 'diseno', label: 'catalog.design' },
  { id: 'ventas', label: 'catalog.sales' },
  { id: 'tecnologia', label: 'topic.tech' },
];

export default function CatalogScreen() {
  const { colors, styles } = useStyles();
  const { t } = useI18n();
  const { isMobile } = useResponsive();
  const insets = useSafeAreaInsets();
  const [filtersOpen, setFiltersOpen] = useState(false);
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

  const activeFilters = [
    selectedTopic
      ? { key: 'topic', label: t(TOPICS.find((item) => item.id === selectedTopic)?.label || 'catalog.all'), clear: () => setSelectedTopic('') }
      : null,
    priceFilter === 'gratis'
      ? { key: 'price', label: t('catalog.freeOnly'), clear: () => setPriceFilter('') }
      : null,
    order
      ? { key: 'order', label: t(ORDERS.find((item) => item.id === order)?.label || 'catalog.relevance'), clear: () => setOrder('') }
      : null,
    duration
      ? { key: 'duration', label: t(DURATIONS.find((item) => item.id === duration)?.label || 'catalog.anyDuration'), clear: () => setDuration('') }
      : null,
  ].filter((item): item is { key: string; label: string; clear: () => void } => Boolean(item));

  const clearChoices = () => {
    setSelectedTopic('');
    setPriceFilter('');
    setOrder('');
    setDuration('');
  };

  const filterChips = (
    <View style={styles.chipRow}>
      {TOPICS.map((topic) => {
        const active = selectedTopic === topic.id;
        return (
          <Pressable
            key={topic.label}
            onPress={() => setSelectedTopic(topic.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{t(topic.label)}</Text>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => setPriceFilter(priceFilter === 'gratis' ? '' : 'gratis')}
        style={[styles.chip, priceFilter === 'gratis' && styles.chipMustard]}
      >
        <Text style={[styles.chipText, priceFilter === 'gratis' && styles.chipMustardText]}>{t('catalog.freeOnly')}</Text>
      </Pressable>
      {ORDERS.map((item) => {
        const active = order === item.id;
        return (
          <Pressable key={item.label} onPress={() => setOrder(item.id)} style={[styles.chip, active && styles.chipActive]}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{t(item.label)}</Text>
          </Pressable>
        );
      })}
      {DURATIONS.filter((item) => item.id).map((item) => {
        const active = duration === item.id;
        return (
          <Pressable key={item.id} onPress={() => setDuration(active ? '' : item.id)} style={[styles.chip, active && styles.chipActive]}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{t(item.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  const { data: courses, isLoading, isError, refetch } = useCoursesQuery({
    q: searchQuery,
    topic: selectedTopic,
    price: priceFilter,
    order,
    duration,
  });

  return (
    <Screen>
      <ErrorBoundary fallbackTitle={t('catalog.error')}>
        <SectionHeader
          eyebrow={t('catalog.eyebrow')}
          title={t('catalog.title')}
          subtitle={t('catalog.subtitle')}
        />

        <View style={styles.controls}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={colors.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('catalog.search')}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} accessibilityLabel={t('catalog.clearSearch')}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          {isMobile ? (
            <View style={styles.mobileFilters}>
              <Pressable
                onPress={() => setFiltersOpen(true)}
                accessibilityRole="button"
                style={styles.filterButton}
              >
                <Ionicons name="options-outline" size={18} color={colors.ink} />
                <Text style={styles.filterButtonText}>{t('catalog.filters')}</Text>
                {activeFilters.length ? (
                  <View style={styles.filterCount}>
                    <Text style={styles.filterCountText}>{activeFilters.length}</Text>
                  </View>
                ) : null}
              </Pressable>
              {activeFilters.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
                  {activeFilters.map((item) => (
                    <Pressable key={item.key} onPress={item.clear} accessibilityRole="button" style={styles.activeChip}>
                      <Text style={styles.activeChipText}>{item.label}</Text>
                      <Ionicons name="close" size={14} color={colors.onInverse} />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ) : (
            filterChips
          )}
        </View>

        <Modal visible={filtersOpen} transparent animationType="slide" onRequestClose={() => setFiltersOpen(false)}>
          <View style={styles.modalRoot}>
            <Pressable style={styles.backdrop} onPress={() => setFiltersOpen(false)} accessibilityLabel={t('catalog.done')} />
            <View style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{t('catalog.filters')}</Text>
                <Pressable onPress={() => setFiltersOpen(false)} accessibilityRole="button" accessibilityLabel={t('catalog.done')}>
                  <Ionicons name="close" size={22} color={colors.ink} />
                </Pressable>
              </View>
              <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
                <Text style={styles.groupLabel}>{t('catalog.topic')}</Text>
                {TOPICS.map((topic) => (
                  <FilterOption
                    key={topic.id || 'all'}
                    label={t(topic.label)}
                    active={selectedTopic === topic.id}
                    onPress={() => setSelectedTopic(topic.id)}
                  />
                ))}
                <Text style={styles.groupLabel}>{t('catalog.price')}</Text>
                <FilterOption label={t('catalog.anyPrice')} active={priceFilter === ''} onPress={() => setPriceFilter('')} />
                <FilterOption label={t('catalog.freeOnly')} active={priceFilter === 'gratis'} onPress={() => setPriceFilter('gratis')} />
                <Text style={styles.groupLabel}>{t('catalog.sort')}</Text>
                {ORDERS.map((item) => (
                  <FilterOption key={item.id || 'relevance'} label={t(item.label)} active={order === item.id} onPress={() => setOrder(item.id)} />
                ))}
                <Text style={styles.groupLabel}>{t('catalog.duration')}</Text>
                {DURATIONS.map((item) => (
                  <FilterOption
                    key={item.id || 'any'}
                    label={t(item.label)}
                    active={duration === item.id}
                    onPress={() => setDuration(item.id)}
                  />
                ))}
              </ScrollView>
              <View style={styles.sheetActions}>
                <Button label={t('catalog.clear')} variant="secondary" onPress={clearChoices} />
                <Button label={t('catalog.done')} variant="primary" onPress={() => setFiltersOpen(false)} />
              </View>
            </View>
          </View>
        </Modal>

        {isLoading ? (
          <CourseListSkeleton count={3} desktopColumns={3} />
        ) : isError ? (
          <ErrorFallback title={t('catalog.loadError')} onRetry={() => refetch()} />
        ) : !courses?.length ? (
          <EmptyState
            icon="search-outline"
            title={t('catalog.empty')}
            description={t('catalog.emptyBody')}
            actionLabel={t('catalog.clear')}
            onAction={resetCatalogFilters}
          />
        ) : (
          <View style={styles.resultsWrap}>
            <View style={styles.resultsMeta}>
              <Text style={styles.resultsCount}>
                {t('catalog.showing')} {courses.length} {courses.length === 1 ? t('catalog.course') : t('catalog.courses')}
              </Text>
              {searchQuery || selectedTopic || priceFilter || order || duration ? (
                <Pressable onPress={resetCatalogFilters}>
                  <Text style={styles.clearLink}>{t('catalog.clear')}</Text>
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

function FilterOption({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors, styles } = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={styles.option}>
      <Text style={[styles.optionText, active && styles.optionTextActive]}>{label}</Text>
      {active ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : <View style={styles.optionMark} />}
    </Pressable>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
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
  mobileFilters: {
    gap: spacing.sm,
  },
  filterButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonText: {
    ...typography.label,
    color: colors.ink,
  },
  filterCount: {
    minWidth: 22,
    height: 22,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inverse,
  },
  filterCountText: {
    ...typography.label,
    color: colors.onInverse,
  },
  activeRow: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.inverse,
  },
  activeChipText: {
    ...typography.label,
    color: colors.onInverse,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.banner,
    borderTopRightRadius: radius.banner,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetBody: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  groupLabel: {
    ...typography.eyebrow,
    color: colors.primary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionText: {
    ...typography.body,
    color: colors.ink,
  },
  optionTextActive: {
    fontWeight: '600',
  },
  optionMark: {
    width: 18,
    height: 18,
  },
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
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
    backgroundColor: colors.inverse,
    borderColor: colors.inverse,
  },
  chipText: {
    ...typography.label,
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.onInverse,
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
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
