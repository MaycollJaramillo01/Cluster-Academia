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

export default function SalesScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.sales(), queryFn: () => services.manage.sales() });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => services.manage.recordSale(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.sales() });
      pushToast('Venta registrada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [form, setForm] = useState({ name: '', email: '', kind: 'curso', courseId: '', productId: '', planId: '', months: '1' });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Screen>
      <SectionHeader eyebrow="Finanzas" title="Ventas" subtitle="Quitar acceso marca la venta y cierra el curso. No devuelve el dinero en Stripe ni en el banco." />
      <Card style={styles.block}>
        <Text style={styles.name}>Registrar una venta manual</Text>
        <TextInput value={form.name} onChangeText={set('name')} placeholder="Nombre" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={form.email} onChangeText={set('email')} placeholder="Correo" autoCapitalize="none" placeholderTextColor={colors.muted} style={styles.input} />
        <View style={styles.actions}>
          {(['curso', 'producto', 'suscripcion'] as const).map((kind) => (
            <Button key={kind} label={kind === 'suscripcion' ? 'Suscripción' : kind === 'producto' ? 'Producto' : 'Curso'} variant={form.kind === kind ? 'primary' : 'ghost'} onPress={() => set('kind')(kind)} />
          ))}
        </View>
        <View style={styles.actions}>
          {(form.kind === 'curso' ? list.data?.courses || [] : form.kind === 'producto' ? list.data?.products || [] : list.data?.plans || []).map((item) => {
            const id = item.id;
            const selected = form.kind === 'curso' ? form.courseId : form.kind === 'producto' ? form.productId : form.planId;
            const key = form.kind === 'curso' ? 'courseId' : form.kind === 'producto' ? 'productId' : 'planId';
            return <Button key={id} label={'title' in item ? item.title : item.name} variant={selected === id ? 'primary' : 'ghost'} onPress={() => set(key)(id)} />;
          })}
        </View>
        {form.kind === 'suscripcion' ? (
          <TextInput value={form.months} onChangeText={set('months')} placeholder="Meses" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        ) : null}
        <Button
          label="Registrar venta"
          variant="primary"
          loading={save.isPending}
          onPress={() => save.mutate({ action: 'record', ...form, months: Number(form.months) || 1 })}
        />
      </Card>
      {list.data?.sales.map((sale) => (
        <Card key={sale.id} style={styles.block}>
          <Text style={styles.name}>{sale.item_title}</Text>
          <Text style={styles.muted}>{sale.buyer_name} · {sale.seller_name || 'Academia'} · {money(sale.amount_cents)} · comisión {money(sale.fee_cents)}</Text>
          {sale.refunded_at ? <Text style={styles.muted}>Acceso retirado</Text> : confirmId === sale.id ? (
            <View style={styles.actions}>
              <Button label="Confirmar" variant="dark" loading={save.isPending} onPress={() => { setConfirmId(null); save.mutate({ action: 'refund', id: sale.id }); }} />
              <Button label="Cancelar" variant="ghost" onPress={() => setConfirmId(null)} />
            </View>
          ) : (
            <Button label="Quitar acceso" variant="ghost" onPress={() => setConfirmId(sale.id)} />
          )}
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
