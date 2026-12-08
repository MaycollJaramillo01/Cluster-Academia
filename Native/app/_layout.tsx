import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryProvider } from '@/core/query/QueryProvider';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { ToastHost } from '@/shared/components/Primitives';
import { DesktopHeader } from '@/shared/components/WebShell';
import { useResponsive } from '@/shared/hooks/useResponsive';
import { AppearanceControls } from '@/shared/components/AppearanceControls';
import { useI18n, useTheme } from '@/state/usePrefsStore';
import { useUiStore } from '@/state/useUiStore';

function PaymentReturn() {
  const pushToast = useUiStore((state) => state.pushToast);
  const { t } = useI18n();
  useEffect(() => {
    const handle = (url: string) => {
      const pago = Linking.parse(url).queryParams?.pago;
      const value = Array.isArray(pago) ? pago[0] : pago;
      if (value === 'ok') pushToast(t('toast.payOk'));
      if (value === 'error') pushToast(t('toast.payError'), 'danger');
    };
    void Linking.getInitialURL().then((url) => {
      if (url) handle(url);
    });
    const subscription = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => subscription.remove();
  }, [pushToast, t]);
  return null;
}

export default function RootLayout() {
  const { isMobile } = useResponsive();
  const { colors, mode } = useTheme();
  const { t } = useI18n();

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <ErrorBoundary fallbackTitle={t('error.app')}>
          <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              header: isMobile ? undefined : () => <DesktopHeader />,
              headerRight: isMobile ? () => <AppearanceControls compact /> : undefined,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.ink,
              headerTitleStyle: { fontWeight: '600', color: colors.ink },
              headerShadowVisible: false,
              headerBackTitle: t('screen.back'),
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('nav.home') }} />
            <Stack.Screen name="auth/login" options={{ title: t('screen.login') }} />
            <Stack.Screen name="auth/confirm" options={{ title: t('screen.confirm') }} />
            <Stack.Screen name="course/[slug]/index" options={{ title: t('screen.course') }} />
            <Stack.Screen name="course/[slug]/[lesson]" options={{ title: t('screen.lesson') }} />
            <Stack.Screen name="subscriptions" options={{ title: t('screen.plans') }} />
            <Stack.Screen name="receipts/index" options={{ title: t('screen.receipts') }} />
            <Stack.Screen name="receipts/[id]" options={{ title: t('screen.receipt') }} />
            <Stack.Screen name="blog/index" options={{ title: t('screen.blog') }} />
            <Stack.Screen name="blog/[slug]" options={{ title: t('screen.post') }} />
            <Stack.Screen name="challenges" options={{ title: t('screen.challenges') }} />
            <Stack.Screen name="marketplace/index" options={{ title: t('screen.marketplace') }} />
            <Stack.Screen name="marketplace/[id]" options={{ title: t('screen.product') }} />
            <Stack.Screen name="transfer/[reference]" options={{ title: t('screen.transfer') }} />
            <Stack.Screen name="certificate/[id]" options={{ title: t('screen.certificate') }} />
            <Stack.Screen name="certificate/verify/[code]" options={{ title: t('screen.verify') }} />
            <Stack.Screen name="verificar" options={{ title: t('screen.verify') }} />
            <Stack.Screen name="apoyar" options={{ title: t('screen.support') }} />
            <Stack.Screen name="ficha" options={{ title: t('screen.application') }} />
            <Stack.Screen name="teacher/index" options={{ title: t('screen.teachers') }} />
            <Stack.Screen name="teacher/course/[id]" options={{ title: t('screen.editor') }} />
            <Stack.Screen name="teacher/course/[id]/lesson/[lessonId]" options={{ title: t('screen.editLesson') }} />
            <Stack.Screen name="manage/index" options={{ title: t('screen.manage') }} />
            <Stack.Screen name="manage/course/[id]" options={{ title: 'Operar curso' }} />
            <Stack.Screen name="manage/people" options={{ title: 'Personas' }} />
            <Stack.Screen name="manage/blog" options={{ title: 'Blog' }} />
            <Stack.Screen name="manage/challenges" options={{ title: 'Retos' }} />
            <Stack.Screen name="manage/plans" options={{ title: 'Planes' }} />
            <Stack.Screen name="manage/coupons" options={{ title: 'Cupones' }} />
            <Stack.Screen name="manage/transfers" options={{ title: 'Transferencias' }} />
            <Stack.Screen name="manage/sales" options={{ title: 'Ventas' }} />
            <Stack.Screen name="manage/payouts" options={{ title: 'Liquidaciones' }} />
            <Stack.Screen name="manage/analytics" options={{ title: 'Analítica' }} />
            <Stack.Screen name="manage/clients" options={{ title: 'Clientes' }} />
            <Stack.Screen name="manage/donations" options={{ title: 'Donaciones' }} />
            <Stack.Screen name="manage/applications" options={{ title: 'Fichas' }} />
            <Stack.Screen name="manage/products" options={{ title: 'Marketplace' }} />
          </Stack>
          <PaymentReturn />
          <ToastHost />
        </ErrorBoundary>
      </QueryProvider>
    </SafeAreaProvider>
  );
}
