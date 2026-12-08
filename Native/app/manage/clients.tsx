import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = (cents: number) => `L ${(cents / 100).toLocaleString('es-HN', { maximumFractionDigits: 0 })}`;

export default function ClientsScreen() {
  const { colors, styles } = useStyles();
  const list = useQuery({ queryKey: QueryKeys.manage.clients(), queryFn: () => services.manage.clients() });
  return (
    <Screen>
      <SectionHeader eyebrow="Alumnos" title="Clientes" subtitle="Compradores ordenados por lo que han pagado." />
      {!list.data?.length ? <Text style={styles.muted}>Todavía no hay compras.</Text> : list.data.map((client) => (
        <Card key={client.id} style={styles.block}>
          <Text style={styles.name}>{client.name}</Text>
          <Text style={styles.muted}>{client.email} · {client.purchases} compras · {money(client.spent)}</Text>
        </Card>
      ))}
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  block: { gap: spacing.xs, marginTop: spacing.md },
  name: { ...typography.body, fontWeight: '700', color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
