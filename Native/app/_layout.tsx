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
import { colors } from '@/shared/theme/tokens';
import { useUiStore } from '@/state/useUiStore';

function PaymentReturn() {
  const pushToast = useUiStore((state) => state.pushToast);
  useEffect(() => {
    const handle = (url: string) => {
      const pago = Linking.parse(url).queryParams?.pago;
      const value = Array.isArray(pago) ? pago[0] : pago;
      if (value === 'ok') pushToast('Pago confirmado.');
      if (value === 'error') pushToast('El pago no se completó.', 'danger');
    };
    void Linking.getInitialURL().then((url) => {
      if (url) handle(url);
    });
    const subscription = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => subscription.remove();
  }, [pushToast]);
  return null;
}

export default function RootLayout() {
  const { isMobile } = useResponsive();

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <ErrorBoundary fallbackTitle="Ocurrió un error en Cluster Academia">
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              header: isMobile ? undefined : () => <DesktopHeader />,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.ink,
              headerTitleStyle: { fontWeight: '600' },
              headerShadowVisible: false,
              headerBackTitle: 'Atrás',
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Inicio' }} />
            <Stack.Screen name="auth/login" options={{ title: 'Acceder a Cluster Academia' }} />
            <Stack.Screen name="auth/confirm" options={{ title: 'Confirmando acceso' }} />
            <Stack.Screen name="course/[slug]/index" options={{ title: 'Ficha del curso' }} />
            <Stack.Screen name="course/[slug]/[lesson]" options={{ title: 'Aula virtual' }} />
            <Stack.Screen name="subscriptions" options={{ title: 'Membresías' }} />
            <Stack.Screen name="receipts/index" options={{ title: 'Mis recibos' }} />
            <Stack.Screen name="receipts/[id]" options={{ title: 'Recibo de pago' }} />
            <Stack.Screen name="blog/index" options={{ title: 'Blog' }} />
            <Stack.Screen name="blog/[slug]" options={{ title: 'Nota del blog' }} />
            <Stack.Screen name="challenges" options={{ title: 'Retos' }} />
            <Stack.Screen name="marketplace/index" options={{ title: 'Recursos digitales' }} />
            <Stack.Screen name="marketplace/[id]" options={{ title: 'Recurso digital' }} />
            <Stack.Screen name="transfer/[reference]" options={{ title: 'Transferencia bancaria' }} />
            <Stack.Screen name="certificate/[id]" options={{ title: 'Constancia oficial' }} />
            <Stack.Screen name="certificate/verify/[code]" options={{ title: 'Verificar constancia' }} />
            <Stack.Screen name="verificar" options={{ title: 'Verificar constancia' }} />
            <Stack.Screen name="apoyar" options={{ title: 'Apoyar la academia' }} />
            <Stack.Screen name="ficha" options={{ title: 'Ficha de asociado' }} />
            <Stack.Screen name="teacher/index" options={{ title: 'Panel de maestros' }} />
            <Stack.Screen name="teacher/course/[id]" options={{ title: 'Editor del curso' }} />
            <Stack.Screen name="teacher/course/[id]/lesson/[lessonId]" options={{ title: 'Editar clase' }} />
            <Stack.Screen name="manage/index" options={{ title: 'Gestión' }} />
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
