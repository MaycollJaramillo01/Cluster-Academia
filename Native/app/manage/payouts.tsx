import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = (cents: number) => `L ${(cents / 100).toLocaleString('es-HN', { maximumFractionDigits: 2 })}`;

export default function PayoutsScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.payouts(), queryFn: () => services.manage.payouts() });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => services.manage.payout(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.payouts() });
      pushToast('Liquidación actualizada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [period, setPeriod] = useState('');
  const [commission, setCommission] = useState('');
  const [bank, setBank] = useState('');
  const [batch, setBatch] = useState<Record<string, string>>({});
  const [confirmPay, setConfirmPay] = useState<string | null>(null);

  return (
    <Screen>
      <SectionHeader
        eyebrow="Finanzas"
        title="Liquidaciones"
        subtitle={list.data?.paypal ? 'Con PayPal cargado, pagar envía el dinero al correo del vendedor.' : 'Sin PayPal, pagar solo marca la liquidación como transferida.'}
      />
      <Card style={styles.block}>
        <Text style={styles.name}>Comisión de la academia: {list.data?.commissionPercent ?? '—'}%</Text>
        <TextInput value={commission} onChangeText={setCommission} placeholder="Nuevo porcentaje" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={bank} onChangeText={setBank} placeholder={list.data?.bankDetails || 'Datos bancarios para transferencias'} placeholderTextColor={colors.muted} style={styles.input} />
        <Button label="Guardar comisión" variant="secondary" loading={save.isPending} onPress={() => save.mutate({ action: 'settings', commission: Number(commission || list.data?.commissionPercent || 0), bank: bank || undefined })} />
      </Card>
      <Card style={styles.block}>
        <TextInput value={period} onChangeText={setPeriod} placeholder={list.data?.period || '2026-12'} placeholderTextColor={colors.muted} style={styles.input} />
        <Button label="Calcular liquidaciones" variant="primary" loading={save.isPending} onPress={() => save.mutate({ action: 'build', period: period || list.data?.period || '' })} />
      </Card>
      {list.data?.payouts.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.name} · {money(item.amount_cents)}</Text>
          <Text style={styles.muted}>{item.period_ym} · {item.status}{item.paypal_email ? ` · ${item.paypal_email}` : ''}</Text>
          {item.notes ? <Text style={styles.muted}>{item.notes}</Text> : null}
          {item.status === 'pendiente' ? (
            confirmPay === item.id ? (
              <View style={styles.actions}>
                <Button
                  label={list.data?.paypal ? 'Confirmar envío de dinero' : 'Confirmar'}
                  variant="dark"
                  loading={save.isPending}
                  onPress={() => { setConfirmPay(null); save.mutate({ action: 'settle', id: item.id }); }}
                />
                <Button label="Cancelar" variant="ghost" onPress={() => setConfirmPay(null)} />
              </View>
            ) : (
              <Button label={list.data?.paypal ? 'Enviar por PayPal' : 'Marcar transferida'} variant="dark" onPress={() => setConfirmPay(item.id)} />
            )
          ) : null}
          {item.status === 'en revisión' ? (
            <View style={styles.actions}>
              <TextInput value={batch[item.id] || item.paypal_batch_id} onChangeText={(value) => setBatch((current) => ({ ...current, [item.id]: value }))} placeholder="Lote de PayPal" placeholderTextColor={colors.muted} style={styles.input} />
              <Button label="Comprobar pago" variant="ghost" onPress={() => save.mutate({ action: 'confirm', id: item.id, batchId: batch[item.id] || item.paypal_batch_id })} />
            </View>
          ) : null}
        </Card>
      ))}
      {list.data?.contracts.map((person) => (
        <Card key={person.id} style={styles.block}>
          <Text style={styles.name}>{person.name}</Text>
          <Text style={styles.muted}>{person.email} · {person.kind}{person.percent != null ? ` · ${person.percent}%` : ''}{person.fee_cents ? ` · ${money(person.fee_cents)}/mes` : ''}</Text>
          <View style={styles.actions}>
            <Button label="General" variant={person.kind === 'general' ? 'primary' : 'ghost'} onPress={() => save.mutate({ action: 'contract', id: person.id, kind: 'general', refund: person.refund })} />
            <Button label="Porcentaje" variant={person.kind === 'porcentaje' ? 'primary' : 'ghost'} onPress={() => save.mutate({ action: 'contract', id: person.id, kind: 'porcentaje', percent: person.percent ?? list.data?.commissionPercent ?? 30, refund: person.refund })} />
            <Button label="Honorario" variant={person.kind === 'honorario' ? 'primary' : 'ghost'} onPress={() => save.mutate({ action: 'contract', id: person.id, kind: 'honorario', feeCents: person.fee_cents, refund: person.refund })} />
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
