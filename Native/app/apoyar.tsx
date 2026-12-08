import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { useDonateMutation } from '@/features/content/hooks/useContent';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');
const MONTHS = [1, 3, 6, 12];

export default function ApoyarScreen() {
  const { colors, styles } = useStyles();
  const person = useAuthStore((state) => state.person);
  const donate = useDonateMutation();
  const [name, setName] = useState(person?.name || '');
  const [email, setEmail] = useState(person?.email || '');
  const [monthly, setMonthly] = useState('200');
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<'tarjeta' | 'transferencia' | null>(null);

  const monthlyCents = Math.max(0, Math.round(Number(monthly.replace(',', '.')) * 100) || 0);
  const total = monthlyCents * months;

  const submit = (next: 'tarjeta' | 'transferencia') => {
    setMethod(next);
    donate.mutate(
      { name: name.trim(), email: email.trim(), monthlyCents, months, method: next },
      { onSettled: () => setMethod(null) },
    );
  };

  return (
    <Screen narrow>
      <SectionHeader
        eyebrow="Comunidad Cluster"
        title="Apoya la academia"
        subtitle="Una donación mensual en Lempiras, por los meses que elijas."
      />
      <Card style={styles.card}>
        <Text style={styles.label}>Nombre</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Tu nombre" placeholderTextColor={colors.muted} style={styles.input} />
        <Text style={styles.label}>Correo</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="tu@correo.com"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        <Text style={styles.label}>Aporte mensual (L.)</Text>
        <TextInput
          value={monthly}
          onChangeText={setMonthly}
          keyboardType="decimal-pad"
          placeholder="200"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        <Text style={styles.label}>Meses</Text>
        <View style={styles.chips}>
          {MONTHS.map((value) => (
            <Pressable key={value} onPress={() => setMonths(value)} style={[styles.chip, months === value && styles.chipActive]}>
              <Text style={[styles.chipText, months === value && styles.chipTextActive]}>{value === 1 ? '1 mes' : `${value} meses`}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.total}>Total: {money.formatCents(total)}</Text>
        <Button
          label="Donar con tarjeta"
          variant="primary"
          fullWidth
          loading={donate.isPending && method === 'tarjeta'}
          disabled={donate.isPending || monthlyCents < 100}
          onPress={() => submit('tarjeta')}
        />
        <Button
          label="Donar por transferencia"
          variant="secondary"
          fullWidth
          loading={donate.isPending && method === 'transferencia'}
          disabled={donate.isPending || monthlyCents < 100}
          onPress={() => submit('transferencia')}
        />
      </Card>
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  chipText: { ...typography.label, color: colors.ink },
  chipTextActive: { color: colors.onInverse },
  total: { ...typography.h3, color: colors.ink },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
