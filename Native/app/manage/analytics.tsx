import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = (cents: number) => `L ${(cents / 100).toLocaleString('es-HN', { maximumFractionDigits: 0 })}`;
const pct = (value: number | null) => (value == null ? '—' : `${Math.round(value * 100)}%`);

export default function AnalyticsScreen() {
  const { colors, styles } = useStyles();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [course, setCourse] = useState('');
  const [filter, setFilter] = useState({ from: '', to: '', course: '' });
  const report = useQuery({
    queryKey: QueryKeys.manage.analytics(`${filter.from}|${filter.to}|${filter.course}`),
    queryFn: () => services.manage.analytics(filter),
  });
  const data = report.data;

  return (
    <Screen>
      <SectionHeader eyebrow="Finanzas" title="Analítica" subtitle="Ventas, aprendizaje y membresías. Por defecto, los últimos 30 días." />
      <Card style={styles.block}>
        <TextInput value={from} onChangeText={setFrom} placeholder={data?.filter.from || 'Desde AAAA-MM-DD'} placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={to} onChangeText={setTo} placeholder={data?.filter.to || 'Hasta AAAA-MM-DD'} placeholderTextColor={colors.muted} style={styles.input} />
        <View style={styles.actions}>
          <Button label="Todos los cursos" variant={course ? 'ghost' : 'primary'} onPress={() => setCourse('')} />
          {data?.courses.map((item) => (
            <Button key={item.id} label={item.title} variant={course === item.id ? 'primary' : 'ghost'} onPress={() => setCourse(item.id)} />
          ))}
        </View>
        <Button label="Filtrar" variant="primary" onPress={() => setFilter({ from, to, course })} />
      </Card>
      {data ? (
        <Card style={styles.block}>
          <Text style={styles.name}>Ventas</Text>
          <Text style={styles.muted}>Ingresos {money(data.revenue)} · comisión {money(data.fees)}</Text>
          <Text style={styles.muted}>{data.orders} pedidos · ticket {money(data.aov)} · {data.refunds.count} reembolsos ({money(data.refunds.cents)})</Text>
          <Text style={styles.muted}>Conversión {pct(data.conversion)} · {data.purchases} de {data.checkouts} checkouts · {data.bumps} bumps</Text>
          <Text style={styles.name}>Aprendizaje</Text>
          <Text style={styles.muted}>{data.activeStudents} alumnos activos · finalización {pct(data.completion)} ({data.finished} de {data.started})</Text>
          <Text style={styles.muted}>Activación en 24 h {pct(data.activation)}</Text>
          <Text style={styles.name}>Membresías</Text>
          <Text style={styles.muted}>{money(data.mrr)} al mes · {data.newSubscriptions} nuevas en el rango</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  block: { gap: spacing.sm, marginTop: spacing.md },
  name: { ...typography.body, fontWeight: '700', color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
