import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoneyFormatter } from '@/core/models/MoneyFormatter';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = new MoneyFormatter('HNL');

export default function PlansManageScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.plans(), queryFn: () => services.manage.plans() });
  const save = useMutation({
    mutationFn: services.manage.savePlan.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.plans() });
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.plans() });
      pushToast('Plan actualizado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });

  return (
    <Screen>
      <SectionHeader eyebrow="Contenido" title="Planes" subtitle="Precio y visibilidad de las membresías." />
      {list.data?.map((plan) => (
        <Card key={plan.id} style={styles.block}>
          <Text style={styles.name}>{plan.name}</Text>
          <Text style={styles.muted}>Nivel {plan.level} · {money.formatCents(plan.priceCents)} · {plan.active ? 'activo' : 'oculto'}</Text>
          <Button label={plan.active ? 'Ocultar' : 'Activar'} variant="secondary" loading={save.isPending} onPress={() => save.mutate({ ...plan, active: !plan.active })} />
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
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
