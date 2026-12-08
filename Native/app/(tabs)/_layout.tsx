import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProfileQuery } from '@/features/profile/hooks/useProfile';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { AccountAvatar } from '@/shared/components/AccountAvatar';
import { BrandLogo, DesktopHeader } from '@/shared/components/WebShell';
import { AppearanceControls } from '@/shared/components/AppearanceControls';
import { useI18n, useTheme } from '@/state/usePrefsStore';
import { useAuthStore } from '@/state/useAuthStore';

function AccountTabIcon({ size, focused }: { size: number; focused: boolean }) {
  const { colors } = useTheme();
  const session = useAuthStore((state) => state.person);
  const { data } = useProfileQuery();
  const person = data || session;
  const avatar = <AccountAvatar name={person?.name} photoUrl={person?.photoUrl} size={size} />;
  if (!person) return avatar;
  return (
    <View
      style={{
        borderWidth: focused ? 2 : 0,
        borderColor: colors.primary,
        borderRadius: size,
        padding: focused ? 1 : 0,
      }}
    >
      {avatar}
    </View>
  );
}

export default function TabsLayout() {
  const { isMobile } = useResponsive();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <Tabs
      screenOptions={{
        header: isMobile ? undefined : () => <DesktopHeader />,
        headerTitle: isMobile ? () => <BrandLogo /> : undefined,
        headerRight: isMobile ? () => <AppearanceControls compact /> : undefined,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: isMobile
          ? {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              height: 54 + bottomInset,
              paddingBottom: bottomInset,
              paddingTop: 6,
            }
          : { display: 'none' },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Cluster Academia',
          tabBarLabel: t('tab.home'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={typeof color === 'string' ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: t('tab.catalog'),
          tabBarLabel: t('tab.catalog'),
          tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="my-courses"
        options={{
          title: t('tab.myCourses'),
          tabBarLabel: t('tab.myCourses'),
          tabBarIcon: ({ color, size }) => <Ionicons name="play-circle-outline" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tab.account'),
          tabBarLabel: t('tab.account'),
          tabBarIcon: ({ size, focused }) => <AccountTabIcon size={size} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
