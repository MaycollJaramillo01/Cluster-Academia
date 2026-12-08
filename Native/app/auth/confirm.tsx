import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRedeemLinkMutation } from '@/features/auth/hooks/useAuthMutations';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { colors, spacing, typography } from '@/shared/theme/tokens';

export default function ConfirmAccessScreen() {
  const router = useRouter();
  const { t } = useLocalSearchParams<{ t?: string }>();
  const redeem = useRedeemLinkMutation();
  const started = useRef(false);
  const token = typeof t === 'string' ? t : '';

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    redeem.mutate(token, { onSuccess: () => router.replace('/(tabs)') });
  }, [redeem, router, token]);

  return (
    <Screen narrow>
      <SectionHeader
        eyebrow="Acceso"
        title={token ? 'Confirmando tu enlace' : 'Falta el enlace'}
        subtitle="Este paso cambia el enlace del correo por una sesión en la app."
      />
      <Card style={styles.card}>
        <Text style={styles.body}>
          {redeem.isError
            ? 'El enlace venció o ya se usó. Pide un código nuevo.'
            : token
              ? 'Estamos abriendo tu cuenta.'
              : 'Abre el enlace que te enviamos por correo, o entra con un código.'}
        </Text>
        {redeem.isError || !token ? (
          <Button label="Entrar con código" variant="primary" onPress={() => router.replace('/auth/login')} />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  body: { ...typography.body, color: colors.muted },
});
