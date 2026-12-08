import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RolePolicy } from '@/core/models/RolePolicy';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';
import { AccountAvatar } from './AccountAvatar';
import { AppearanceControls } from './AppearanceControls';
import { type AppColors, colors, layout, radius, spacing, typography } from '../theme/tokens';
import { useResponsive } from '../hooks/useResponsive';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const logoWhite = require('../../../assets/logo-white.png');

export function BrandLogo() {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}>
        <Image source={logoWhite} style={styles.brandImage} resizeMode="contain" accessibilityLabel="Cluster Academia" />
      </View>
      <Text style={styles.brandCluster}>Cluster</Text>
      <Text style={styles.brandAcademia}>Academia</Text>
    </View>
  );
}

const NAV_ITEMS = [
  { href: '/(tabs)', match: '/', label: 'nav.home', teacherOnly: false },
  { href: '/(tabs)/catalog', match: '/catalog', label: 'nav.courses', teacherOnly: false },
  { href: '/blog', match: '/blog', label: 'nav.blog', teacherOnly: false },
  { href: '/challenges', match: '/challenges', label: 'nav.challenges', teacherOnly: false },
  { href: '/(tabs)/my-courses', match: '/my-courses', label: 'nav.myCourses', teacherOnly: false },
  { href: '/teacher', match: '/teacher', label: 'nav.teachers', teacherOnly: true },
] as const;

export function DesktopHeader() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const person = useAuthStore((state) => state.person);
  const { searchQuery, setSearchQuery } = useUiStore();
  const canTeach = RolePolicy.canAccessTeacherPanel(person?.role);
  const { t } = useI18n();
  const visibleNav = NAV_ITEMS.filter((item) => !item.teacherOnly || canTeach);

  const isActive = (match: string) => {
    if (match === '/') return pathname === '/' || pathname === '/index';
    return pathname.startsWith(match);
  };

  return (
    <View
      style={[
        styles.headerOuter,
        {
          paddingTop: insets.top,
          paddingLeft: Math.max(spacing.xl, insets.left),
          paddingRight: Math.max(spacing.xl, insets.right),
        },
      ]}
    >
      <View style={styles.headerInner}>
        <Pressable
          onPress={() => router.push('/(tabs)')}
          accessibilityRole="link"
        >
          <BrandLogo />
        </Pressable>

        <View style={styles.navRow}>
          {visibleNav.map((item) => {
            const active = isActive(item.match);
            return (
              <Pressable
                key={item.label}
                onPress={() => router.push(item.href)}
                style={({ pressed }) => [
                  styles.navLink,
                  active && styles.navLinkActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.navLinkText, active && styles.navLinkTextActive]}>
                  {t(item.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isDesktop ? (
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={16} color={colors.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={(text) => setSearchQuery(text)}
              onSubmitEditing={() => router.push('/(tabs)/catalog')}
              placeholder={t('nav.search')}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              style={styles.searchInput}
            />
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={styles.rightRow}>
          <AppearanceControls compact />
          {isDesktop ? (
            <View style={styles.currencyPill}>
              <Text style={styles.currencyText}>HNL (L.)</Text>
            </View>
          ) : null}

          {person ? (
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              style={({ pressed }) => [styles.avatarPill, pressed && styles.pressed]}
            >
              <AccountAvatar name={person.name} photoUrl={person.photoUrl} size={22} />
              <Text style={styles.avatarText} numberOfLines={1}>
                {person.name.split(' ')[0]}
              </Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                onPress={() => router.push('/auth/login')}
                style={({ pressed }) => [styles.loginLink, pressed && styles.pressed]}
              >
                <Text style={styles.loginLinkText}>{t('nav.login')}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/catalog')}
                style={({ pressed }) => [styles.ctaPill, pressed && styles.pressed]}
              >
                <Text style={styles.ctaPillText}>{t('nav.explore')}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

export function DesktopFooter() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const person = useAuthStore((state) => state.person);
  const canTeach = RolePolicy.canAccessTeacherPanel(person?.role);
  const { t } = useI18n();

  return (
    <View style={[styles.footerOuter, { paddingBottom: spacing.xxl + insets.bottom }]}>
      <View style={styles.footerInner}>
        <View style={styles.footerGrid}>
          <View style={styles.footerBrandCol}>
            <BrandLogo />
            <Text style={styles.footerDesc}>{t('footer.about')}</Text>
            <Text style={styles.footerLocation}>Tegucigalpa · San Pedro Sula</Text>
          </View>

          <View style={styles.footerCol}>
            <Text style={styles.footerColTitle}>{t('footer.learning')}</Text>
            <Pressable onPress={() => router.push('/(tabs)/catalog')}>
              <Text style={styles.footerLink}>{t('footer.catalog')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/marketplace')}>
              <Text style={styles.footerLink}>{t('footer.marketplace')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/blog')}>
              <Text style={styles.footerLink}>{t('footer.blog')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/challenges')}>
              <Text style={styles.footerLink}>{t('footer.challenges')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/apoyar')}>
              <Text style={styles.footerLink}>{t('footer.support')}</Text>
            </Pressable>
          </View>

          <View style={styles.footerCol}>
            <Text style={styles.footerColTitle}>{t('footer.account')}</Text>
            <Pressable onPress={() => router.push('/(tabs)/my-courses')}>
              <Text style={styles.footerLink}>{t('footer.myCourses')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/receipts')}>
              <Text style={styles.footerLink}>{t('footer.receipts')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/subscriptions')}>
              <Text style={styles.footerLink}>{t('footer.plans')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/profile')}>
              <Text style={styles.footerLink}>{t('footer.profile')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/ficha')}>
              <Text style={styles.footerLink}>{t('footer.application')}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/verificar')}>
              <Text style={styles.footerLink}>{t('footer.verify')}</Text>
            </Pressable>
            {canTeach ? (
              <Pressable onPress={() => router.push('/teacher')}>
                <Text style={styles.footerLink}>{t('footer.teachers')}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.footerCol}>
            <Text style={styles.footerColTitle}>{t('footer.region')}</Text>
            <Text style={styles.footerDesc}>{t('footer.regionBody')}</Text>
          </View>
        </View>

        <View style={styles.footerBottom}>
          <Text style={styles.footerLegal}>© {new Date().getFullYear()} Cluster Academia · Honduras</Text>
          <Text style={styles.footerLegal}>BAC · Ficohsa · Atlántida · Banpaís · Tarjeta</Text>
        </View>
      </View>
    </View>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  headerOuter: {
    width: '100%',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  headerInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandImage: {
    width: 24,
    height: 16,
  },
  brandCluster: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: -0.3,
  },
  brandAcademia: {
    fontSize: 18,
    fontWeight: '500',
    color: colors.primary,
    letterSpacing: -0.3,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  navLink: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  navLinkActive: {
    backgroundColor: colors.primarySoft,
  },
  navLinkText: {
    ...typography.label,
    color: colors.muted,
  },
  navLinkTextActive: {
    color: colors.primary,
  },
  searchBox: {
    flex: 1,
    maxWidth: 280,
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.ink,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  currencyPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  currencyText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  avatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    maxWidth: 140,
  },
  avatarText: {
    ...typography.label,
    color: colors.primary,
  },
  loginLink: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  loginLinkText: {
    ...typography.label,
    color: colors.ink,
  },
  ctaPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.inverse,
  },
  ctaPillText: {
    ...typography.label,
    color: colors.onInverse,
  },
  pressed: {
    opacity: 0.8,
  },
  footerOuter: {
    width: '100%',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    marginTop: spacing.xxl,
  },
  footerInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    gap: spacing.xl,
  },
  footerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xl,
    justifyContent: 'space-between',
  },
  footerBrandCol: {
    flex: 1.5,
    minWidth: 240,
    gap: spacing.sm,
  },
  footerCol: {
    flex: 1,
    minWidth: 160,
    gap: spacing.sm,
  },
  footerColTitle: {
    ...typography.label,
    color: colors.ink,
    marginBottom: 2,
  },
  footerLink: {
    ...typography.bodySm,
    color: colors.muted,
    paddingVertical: 2,
  },
  footerDesc: {
    ...typography.bodySm,
    color: colors.muted,
    maxWidth: 320,
  },
  footerLocation: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  footerBottom: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerLegal: {
    fontSize: 12,
    color: colors.muted,
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
