import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { services } from '@/core/services/ServiceRegistry';
import { useUiStore } from '@/state/useUiStore';
import { useRequestCodeMutation, useSsoMutation, useVerifyCodeMutation } from '@/features/auth/hooks/useAuthMutations';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { FormInput, FormSwitch } from '@/shared/components/FormControls';
import { Badge, Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { colors, spacing, typography } from '@/shared/theme/tokens';

const requestSchema = z.object({
  email: z.string().trim().email('Escribe un correo válido.'),
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  consentEmail: z.boolean(),
  consentWhatsapp: z.boolean(),
});

const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'El código debe tener exactamente 6 dígitos.'),
});

type RequestValues = z.infer<typeof requestSchema>;
type CodeValues = z.infer<typeof codeSchema>;

WebBrowser.maybeCompleteAuthSession();

const googleWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const googleIos = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleAndroid = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const googleClientId = Platform.select({ ios: googleIos, android: googleAndroid, default: googleWeb }) || 'unconfigured';

export default function LoginScreen() {
  const router = useRouter();
  const [registerMode, setRegisterMode] = useState(false);
  const [pending, setPending] = useState<{ loginId: string; email: string; name?: string; devCode?: string } | null>(
    null,
  );

  const requestMutation = useRequestCodeMutation();
  const verifyMutation = useVerifyCodeMutation();
  const sso = useSsoMutation();
  const pushToast = useUiStore((state) => state.pushToast);
  const [googleRequest, , promptGoogle] = Google.useAuthRequest({
    clientId: googleClientId,
    webClientId: googleWeb,
    iosClientId: googleIos,
    androidClientId: googleAndroid,
    selectAccount: true,
  });

  const requestForm = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: '', name: '', phone: '', consentEmail: true, consentWhatsapp: true },
  });

  const codeForm = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  const handleRequest = requestForm.handleSubmit(async (values) => {
    try {
      const result = await requestMutation.mutateAsync({
        email: values.email,
        register: registerMode,
        name: values.name,
        phone: values.phone,
        consentEmail: values.consentEmail,
        consentWhatsapp: values.consentWhatsapp,
      });
      setPending({ loginId: result.loginId, email: values.email, name: values.name, devCode: result.devCode });
      if (result.devCode) {
        codeForm.setValue('code', result.devCode);
      }
    } catch {
      // El toast de error ya se muestra en onError de la mutación.
    }
  });

  const enter = async (input: { provider: 'google' | 'apple'; idToken?: string; accessToken?: string; name?: string }) => {
    try {
      await sso.mutateAsync(input);
      router.replace('/(tabs)/my-courses');
    } catch {
      // El toast de error ya se muestra en onError de la mutación.
    }
  };

  const handleGoogle = async () => {
    if (googleClientId === 'unconfigured') return;
    const result = await promptGoogle();
    if (result.type !== 'success') return;
    const params = result.params as Record<string, string>;
    const idToken = result.authentication?.idToken || params.id_token;
    const accessToken = result.authentication?.accessToken || params.access_token;
    if (!idToken && !accessToken) return;
    await enter({ provider: 'google', idToken, accessToken });
  };

  const handleApple = async () => {
    if (Platform.OS === 'ios') {
      const AppleAuthentication = await import('expo-apple-authentication');
      const available = await AppleAuthentication.isAvailableAsync();
      if (available) {
        try {
          const credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });
          const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
          if (credential.identityToken) await enter({ provider: 'apple', idToken: credential.identityToken, name });
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (code !== 'ERR_REQUEST_CANCELED') {
            pushToast(error instanceof Error ? error.message : 'Apple no completó el ingreso.', 'danger');
          }
        }
        return;
      }
    }
    const target = Platform.OS === 'web' ? 'web' : 'app';
    const start = `${services.api.base}/api/academia/v1/auth/apple?target=${target}`;
    if (Platform.OS === 'web') {
      window.location.assign(start);
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(start, 'cluster-academia://auth/confirm');
    if (result.type !== 'success') return;
    const token = Linking.parse(result.url).queryParams?.t;
    const value = Array.isArray(token) ? token[0] : token;
    if (value) router.replace(`/auth/confirm?t=${encodeURIComponent(value)}` as Href);
  };

  const handleVerify = codeForm.handleSubmit(async (values) => {
    if (!pending) return;
    try {
      await verifyMutation.mutateAsync({
        loginId: pending.loginId,
        code: values.code,
        email: pending.email,
        name: pending.name,
      });
      router.replace('/(tabs)/my-courses');
    } catch {
      // El toast de error ya se muestra en onError de la mutación.
    }
  });

  return (
    <Screen narrow>
      <ErrorBoundary fallbackTitle="Error en el acceso">
        <SectionHeader
          eyebrow={pending ? 'Verificación en un paso' : 'Cluster Academia'}
          title={pending ? 'Revisa tu correo' : registerMode ? 'Crea tu cuenta' : 'Entra a la academia'}
          subtitle={
            pending
              ? `Enviamos un código de 6 dígitos a ${pending.email}.`
              : 'Entra con Google, Apple o un código de 6 dígitos en tu correo.'
          }
        />

        <Card style={styles.card}>
          {!pending ? (
            <>
              <Button label="Continuar con Google" variant="secondary" fullWidth loading={sso.isPending} disabled={!googleRequest || googleClientId === 'unconfigured'} onPress={handleGoogle} />
              <Button label="Continuar con Apple" variant="dark" fullWidth loading={sso.isPending} onPress={handleApple} />
              <Text style={styles.footerText}>o con tu correo</Text>
              {registerMode ? (
                <>
                  <FormInput control={requestForm.control} name="name" label="Nombre completo" placeholder="Tu nombre" />
                  <FormInput
                    control={requestForm.control}
                    name="phone"
                    label="WhatsApp"
                    placeholder="+504 9999-0000"
                    keyboardType="phone-pad"
                  />
                </>
              ) : null}

              <FormInput
                control={requestForm.control}
                name="email"
                label="Correo electrónico"
                placeholder="tu@correo.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              {registerMode ? (
                <View style={styles.switches}>
                  <FormSwitch control={requestForm.control} name="consentWhatsapp" label="Mensajes por WhatsApp" />
                  <FormSwitch control={requestForm.control} name="consentEmail" label="Novedades por correo" />
                </View>
              ) : null}

              <Button
                label={registerMode ? 'Crear cuenta y recibir código' : 'Enviarme un código'}
                variant="primary"
                fullWidth
                loading={requestMutation.isPending}
                onPress={handleRequest}
              />

              <View style={styles.footer}>
                <Text style={styles.footerText}>{registerMode ? '¿Ya tienes cuenta?' : '¿Es tu primera vez?'}</Text>
                <Button
                  label={registerMode ? 'Entrar' : 'Crear cuenta'}
                  variant="ghost"
                  onPress={() => setRegisterMode((prev) => !prev)}
                />
              </View>
            </>
          ) : (
            <>
              {pending.devCode ? (
                <Badge label={`Modo demo · Código: ${pending.devCode}`} tone="mustard" />
              ) : null}

              <FormInput
                control={codeForm.control}
                name="code"
                label="Código de 6 dígitos"
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={6}
                helperText="Sirve una sola vez y vence en 15 minutos."
              />

              <Button
                label="Verificar y entrar"
                variant="primary"
                fullWidth
                loading={verifyMutation.isPending}
                onPress={handleVerify}
              />
              <Button label="Usar otro correo" variant="ghost" fullWidth onPress={() => setPending(null)} />
            </>
          )}
        </Card>
      </ErrorBoundary>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  switches: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  footerText: {
    ...typography.bodySm,
    color: colors.muted,
  },
});
