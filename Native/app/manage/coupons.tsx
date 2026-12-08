import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function CouponsScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.coupons(), queryFn: () => services.manage.coupons() });
  const save = useMutation({
    mutationFn: services.manage.saveCoupon.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.coupons() });
      pushToast('Cupón guardado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('');
  const [amount, setAmount] = useState('');

  return (
    <Screen>
      <SectionHeader eyebrow="Finanzas" title="Cupones" subtitle="Un porcentaje o un monto en lempiras. El uso se cuenta al entregar el curso." />
      <Card style={styles.block}>
        <TextInput value={code} onChangeText={setCode} placeholder="Código" autoCapitalize="characters" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={percent} onChangeText={setPercent} placeholder="Porcentaje" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={amount} onChangeText={setAmount} placeholder="Monto en lempiras, si no hay porcentaje" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        <Button label="Guardar cupón" variant="primary" loading={save.isPending} onPress={() => save.mutate({ code, percent: Number(percent) || 0, amountCents: Math.round((Number(amount) || 0) * 100) })} />
      </Card>
      {list.data?.map((item) => (
        <Card key={item.code} style={styles.block}>
          <Text style={styles.name}>{item.code}</Text>
          <Text style={styles.muted}>{item.percent ? `${item.percent}%` : `${item.amountCents / 100} HNL`} · {item.uses} usos{item.courseTitle ? ` · ${item.courseTitle}` : ''} · {item.active ? 'activo' : 'inactivo'}</Text>
        </Card>
      ))}
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  block: { gap: spacing.sm, marginTop: spacing.md },
  name: { ...typography.body, fontWeight: '700', color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, color: colors.ink },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
