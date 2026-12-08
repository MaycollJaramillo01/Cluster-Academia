import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { makeRedirectUri, ResponseType, useAuthRequest } from 'expo-auth-session';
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
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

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

type GoogleModule = typeof import('expo-auth-session/providers/google');

function loadGoogle(): GoogleModule | null {
  try {
    return require('expo-auth-session/providers/google') as GoogleModule;
  } catch {
    return null;
  }
}

const googleAuth = Platform.OS === 'web' ? null : loadGoogle();

const googleDiscovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

type GoogleTokens = { idToken?: string; accessToken?: string };

function GoogleSignIn({
  label,
  loading,
  onToken,
}: {
  label: string;
  loading: boolean;
  onToken: (tokens: GoogleTokens) => void;
}) {
  if (Platform.OS === 'web') {
    if (!googleWeb) return <Button label={label} variant="secondary" fullWidth disabled />;
    return <WebGoogleSignIn label={label} loading={loading} onToken={onToken} />;
  }
  if (!googleAuth) {
    return <Button label={label} variant="secondary" fullWidth disabled />;
  }
  return <GoogleSignInReady Google={googleAuth} label={label} loading={loading} onToken={onToken} />;
}

function WebGoogleSignIn({
  label,
  loading,
  onToken,
}: {
  label: string;
  loading: boolean;
  onToken: (tokens: GoogleTokens) => void;
}) {
  const [request, , promptGoogle] = useAuthRequest(
    {
      clientId: googleWeb || 'unconfigured',
      responseType: ResponseType.Token,
      scopes: ['openid', 'profile', 'email'],
      redirectUri: makeRedirectUri(),
      extraParams: { prompt: 'select_account' },
    },
    googleDiscovery,
  );

  return (
    <Button
      label={label}
      variant="secondary"
      fullWidth
      loading={loading}
      disabled={!request}
      onPress={async () => {
        const result = await promptGoogle();
        if (result.type !== 'success') return;
        const params = result.params as Record<string, string>;
        const accessToken = result.authentication?.accessToken || params.access_token;
        const idToken = result.authentication?.idToken || params.id_token;
        if (!idToken && !accessToken) return;
        onToken({ idToken, accessToken });
      }}
    />
  );
}

function GoogleSignInReady({
  Google,
  label,
  loading,
  onToken,
}: {
  Google: GoogleModule;
  label: string;
  loading: boolean;
  onToken: (tokens: GoogleTokens) => void;
}) {
  const [request, , promptGoogle] = Google.useAuthRequest({
    clientId: googleClientId,
    webClientId: googleWeb,
    iosClientId: googleIos,
    androidClientId: googleAndroid,
    selectAccount: true,
  });

  return (
    <Button
      label={label}
      variant="secondary"
      fullWidth
      loading={loading}
      disabled={!request || googleClientId === 'unconfigured'}
      onPress={async () => {
        if (googleClientId === 'unconfigured') return;
        const result = await promptGoogle();
        if (result.type !== 'success') return;
        const params = result.params as Record<string, string>;
        const idToken = result.authentication?.idToken || params.id_token;
        const accessToken = result.authentication?.accessToken || params.access_token;
        if (!idToken && !accessToken) return;
        onToken({ idToken, accessToken });
      }}
    />
  );
}

export default function LoginScreen() {
  const { colors, styles } = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  const [registerMode, setRegisterMode] = useState(false);
  const [pending, setPending] = useState<{ loginId: string; email: string; name?: string; devCode?: string } | null>(
    null,
  );

  const requestMutation = useRequestCodeMutation();
  const verifyMutation = useVerifyCodeMutation();
  const sso = useSsoMutation();
  const pushToast = useUiStore((state) => state.pushToast);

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
      <ErrorBoundary fallbackTitle={t('auth.error')}>
        <SectionHeader
          eyebrow={pending ? t('auth.verifyEyebrow') : 'Cluster Academia'}
          title={pending ? t('auth.checkMail') : registerMode ? t('auth.createTitle') : t('auth.enterTitle')}
          subtitle={
            pending
              ? `${t('auth.sent')} ${pending.email}.`
              : t('auth.subtitle')
          }
        />

        <Card style={styles.card}>
          {!pending ? (
            <>
              <GoogleSignIn
                label={t('auth.google')}
                loading={sso.isPending}
                onToken={(tokens) => enter({ provider: 'google', ...tokens })}
              />
              <Button label={t('auth.apple')} variant="dark" fullWidth loading={sso.isPending} onPress={handleApple} />
              <Text style={styles.footerText}>{t('auth.orEmail')}</Text>
              {registerMode ? (
                <>
                  <FormInput control={requestForm.control} name="name" label={t('auth.name')} placeholder={t('auth.namePh')} />
                  <FormInput
                    control={requestForm.control}
                    name="phone"
                    label={t('account.phone')}
                    placeholder="+504 9999-0000"
                    keyboardType="phone-pad"
                  />
                </>
              ) : null}

              <FormInput
                control={requestForm.control}
                name="email"
                label={t('auth.email')}
                placeholder="tu@correo.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              {registerMode ? (
                <View style={styles.switches}>
                  <FormSwitch control={requestForm.control} name="consentWhatsapp" label={t('auth.whatsappMsgs')} />
                  <FormSwitch control={requestForm.control} name="consentEmail" label={t('account.emailNews')} />
                </View>
              ) : null}

              <Button
                label={registerMode ? t('auth.createSend') : t('auth.sendCode')}
                variant="primary"
                fullWidth
                loading={requestMutation.isPending}
                onPress={handleRequest}
              />

              <View style={styles.footer}>
                <Text style={styles.footerText}>{registerMode ? t('auth.hasAccount') : t('auth.firstTime')}</Text>
                <Button
                  label={registerMode ? t('auth.enter') : t('auth.create')}
                  variant="ghost"
                  onPress={() => setRegisterMode((prev) => !prev)}
                />
              </View>
            </>
          ) : (
            <>
              {pending.devCode ? (
                <Badge label={`${t('auth.demo')} ${pending.devCode}`} tone="mustard" />
              ) : null}

              <FormInput
                control={codeForm.control}
                name="code"
                label={t('auth.code')}
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={6}
                helperText={t('auth.codeHelp')}
              />

              <Button
                label={t('auth.verify')}
                variant="primary"
                fullWidth
                loading={verifyMutation.isPending}
                onPress={handleVerify}
              />
              <Button label={t('auth.otherEmail')} variant="ghost" fullWidth onPress={() => setPending(null)} />
            </>
          )}
        </Card>
      </ErrorBoundary>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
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
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
