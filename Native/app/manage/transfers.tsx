import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function TransfersScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.transfers(), queryFn: () => services.manage.transfers() });
  const decide = useMutation({
    mutationFn: services.manage.decideTransfer.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.transfers() });
      pushToast('Transferencia actualizada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo actualizar.', 'danger'),
  });
  const [refs, setRefs] = useState<Record<string, string>>({});

  return (
    <Screen>
      <SectionHeader eyebrow="Finanzas" title="Transferencias" subtitle="Aprueba solo después de ver el depósito. Anota el número de operación del banco." />
      {list.data?.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.reference} · {item.buyerName}</Text>
          <Text style={styles.muted}>{item.description} · {money.formatCents(item.amountCents)} · {item.status}</Text>
          <TextInput value={refs[item.id] || item.bankRef} onChangeText={(value) => setRefs((current) => ({ ...current, [item.id]: value }))} placeholder="Número de operación" placeholderTextColor={colors.muted} style={styles.input} />
          <View style={styles.actions}>
            <Button label="Aprobar" variant="primary" loading={decide.isPending} onPress={() => decide.mutate({ id: item.id, decision: 'approve', bankRef: refs[item.id] || item.bankRef })} />
            <Button label="Rechazar" variant="secondary" onPress={() => decide.mutate({ id: item.id, decision: 'reject' })} />
          </View>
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
  actions: { flexDirection: 'row', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
