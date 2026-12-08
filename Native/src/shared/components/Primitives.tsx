import { useTheme } from '@/state/usePrefsStore';
import React, { type ReactNode, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { type AppColors, colors, layout, radius, shadow, spacing, typography } from '../theme/tokens';
import { useResponsive } from '../hooks/useResponsive';
import { DesktopFooter } from './WebShell';
import { useUiStore } from '@/state/useUiStore';

export function Screen({
  children,
  scroll = true,
  narrow = false,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  narrow?: boolean;
  contentStyle?: ViewStyle;
}) {
  const { colors, styles } = useStyles();
  const { isMobile } = useResponsive();
  const maxWidth = narrow ? layout.narrowWidth : layout.maxWidth;
  if (!scroll) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <View style={[styles.container, { maxWidth }, contentStyle]}>{children}</View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, !isMobile && styles.scrollContentDesktop]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.container, { maxWidth }, contentStyle]}>{children}</View>
        {!isMobile ? <DesktopFooter /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ResponsiveGrid({
  children,
  desktopColumns = 3,
  tabletColumns = 2,
  mobileColumns = 1,
  gap = spacing.lg,
}: {
  children: ReactNode;
  desktopColumns?: 1 | 2 | 3 | 4;
  tabletColumns?: 1 | 2 | 3;
  mobileColumns?: 1 | 2;
  gap?: number;
}) {
  const { colors, styles } = useStyles();
  const { isDesktop, isTablet } = useResponsive();
  const cols = isDesktop ? desktopColumns : isTablet ? tabletColumns : mobileColumns;
  const itemWidth = `${100 / cols}%` as `${number}%`;
  const halfGap = gap / 2;

  return (
    <View style={[styles.gridRow, { marginHorizontal: -halfGap, rowGap: gap }]}>
      {React.Children.map(children, (child) =>
        child ? (
          <View style={[styles.gridCell, { width: itemWidth, paddingHorizontal: halfGap }]}>
            {child}
          </View>
        ) : null,
      )}
    </View>
  );
}

export function Card({
  children,
  style,
  padded = true,
  dark = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  dark?: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <View
      style={[
        styles.card,
        padded && styles.cardPadded,
        dark && styles.cardDark,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost';

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  fullWidth = false,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  fullWidth?: boolean;
}) {
  const { colors, styles } = useStyles();
  const isDisabled = disabled || loading;
  const textColor =
    variant === 'primary' ? colors.onTurquoise : variant === 'dark' ? colors.onInverse : colors.ink;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.btnPrimary,
        variant === 'dark' && styles.btnDark,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        fullWidth && styles.btnFull,
        isDisabled && styles.btnDisabled,
        pressed && !isDisabled && styles.btnPressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          <Text style={[styles.btnLabel, { color: textColor }]}>{label}</Text>
          {icon ? <Ionicons name={icon} size={17} color={textColor} /> : null}
        </>
      )}
    </Pressable>
  );
}

export function Badge({
  label,
  tone = 'teal',
}: {
  label: string;
  tone?: 'teal' | 'mustard' | 'sky' | 'neutral' | 'dark';
}) {
  const { colors, styles } = useStyles();
  const bg =
    tone === 'mustard'
      ? colors.mustardSoft
      : tone === 'sky'
        ? colors.skySoft
        : tone === 'neutral'
          ? colors.surfaceSubtle
          : tone === 'dark'
            ? colors.brand
            : colors.primarySoft;
  const color =
    tone === 'mustard'
      ? colors.onMustard
      : tone === 'sky'
        ? colors.onSky
        : tone === 'neutral'
          ? colors.muted
          : tone === 'dark'
            ? colors.onBrand
            : colors.primary;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const { colors, styles } = useStyles();
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ now: clamped, min: 0, max: 100 }}>
      <View style={[styles.progressFill, { width: `${clamped}%` }]} />
    </View>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderText}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {action ? <View>{action}</View> : null}
    </View>
  );
}

export function EmptyState({
  icon = 'book-outline',
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, styles } = useStyles();
  return (
    <Card style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={24} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDesc}>{description}</Text>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="primary" /> : null}
    </Card>
  );
}

export function ToastHost() {
  const { colors, styles } = useStyles();
  const toasts = useUiStore((state) => state.toasts);
  const dismiss = useUiStore((state) => state.dismissToast);
  const insets = useSafeAreaInsets();
  if (!toasts.length) return null;

  return (
    <View style={[styles.toastContainer, { bottom: spacing.xxl + insets.bottom }]} pointerEvents="box-none">
      {toasts.map((toast) => (
        <Pressable
          key={toast.id}
          onPress={() => dismiss(toast.id)}
          style={[
            styles.toast,
            toast.tone === 'danger' && styles.toastDanger,
          ]}
        >
          <Ionicons
            name={toast.tone === 'danger' ? 'alert-circle' : 'checkmark-circle'}
            size={18}
            color={toast.tone === 'danger' ? colors.danger : colors.turquoise}
          />
          <Text style={[styles.toastText, toast.tone === 'danger' && styles.toastDangerText]}>
            {toast.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    flexGrow: 1,
  },
  scrollContentDesktop: {
    paddingTop: spacing.xxl,
    paddingBottom: 0,
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-between',
  },
  container: {
    width: '100%',
    gap: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    ...shadow.card,
  },
  cardPadded: {
    padding: spacing.xl,
  },
  cardDark: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
    borderRadius: radius.banner,
  },
  button: {
    minHeight: 42,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  btnPrimary: {
    backgroundColor: colors.turquoise,
  },
  btnDark: {
    backgroundColor: colors.inverse,
  },
  btnSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnGhost: {
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.md,
  },
  btnFull: {
    width: '100%',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnLabel: {
    ...typography.label,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  badgeText: {
    ...typography.eyebrow,
  },
  progressTrack: {
    height: 6,
    width: '100%',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.turquoise,
    borderRadius: radius.pill,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionHeaderText: {
    flex: 1,
    minWidth: 220,
    gap: spacing.xs,
  },
  eyebrow: {
    ...typography.eyebrow,
    color: colors.primary,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.ink,
  },
  sectionSubtitle: {
    ...typography.bodySm,
    color: colors.muted,
  },
  emptyCard: {
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.ink,
  },
  emptyDesc: {
    ...typography.bodySm,
    color: colors.muted,
  },
  toastContainer: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.inverse,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    maxWidth: 460,
  },
  toastDanger: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  toastText: {
    ...typography.label,
    color: colors.onInverse,
  },
  toastDangerText: {
    color: colors.danger,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
  gridCell: {
    flexGrow: 0,
    flexShrink: 0,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
