import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, spacing, typography } from '@/shared/theme/tokens';

const money = (cents: number) => `L ${(cents / 100).toLocaleString('es-HN', { maximumFractionDigits: 0 })}`;

export default function DonationsScreen() {
  const { colors, styles } = useStyles();
  const list = useQuery({ queryKey: QueryKeys.manage.donations(), queryFn: () => services.manage.donations() });
  const total = (list.data || []).reduce((sum, item) => sum + item.total_cents, 0);
  return (
    <Screen>
      <SectionHeader eyebrow="Finanzas" title="Donaciones" subtitle={list.data?.length ? `${money(total)} en ${list.data.length} registros` : 'Todavía no hay donaciones.'} />
      {list.data?.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.payer_name}</Text>
          <Text style={styles.muted}>{item.payer_email} · {money(item.monthly_cents)} × {item.months} · {money(item.total_cents)} · {item.status}</Text>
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
