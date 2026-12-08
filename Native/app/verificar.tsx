import React, { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function VerificarScreen() {
  const router = useRouter();
  const [code, setCode] = useState('');

  return (
    <Screen narrow>
      <SectionHeader
        eyebrow="Constancias"
        title="Verificar una constancia"
        subtitle="Escribe el código público que aparece en el certificado."
      />
      <Card style={styles.card}>
        <Text style={styles.label}>Código</Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          placeholder="CLUST-…"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        <Button
          label="Verificar"
          variant="primary"
          disabled={code.trim().length < 4}
          onPress={() => router.push(`/certificate/verify/${encodeURIComponent(code.trim())}`)}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  label: { ...typography.label, color: colors.ink },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
  },
});
