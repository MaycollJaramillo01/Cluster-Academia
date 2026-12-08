import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function ChallengesManageScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.challenges(), queryFn: () => services.manage.challenges() });
  const save = useMutation({
    mutationFn: services.manage.saveChallenge.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.challenges() });
      pushToast('Reto guardado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('1');

  return (
    <Screen>
      <SectionHeader eyebrow="Contenido" title="Retos" subtitle="La meta es de XP, de misiones o de terminar un curso." />
      <Card style={styles.block}>
        <TextInput value={title} onChangeText={setTitle} placeholder="Título del reto" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={target} onChangeText={setTarget} placeholder="Meta" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        <Button label="Crear reto de XP" variant="primary" loading={save.isPending} onPress={() => save.mutate({ title, kind: 'xp', target: Number(target) || 1, active: true })} />
      </Card>
      {list.data?.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.title}</Text>
          <Text style={styles.muted}>{item.kind} · meta {item.target} · {item.bonusXp} XP · {item.active ? 'activo' : 'inactivo'}</Text>
          <Button label={item.active ? 'Pausar' : 'Activar'} variant="ghost" onPress={() => save.mutate({ id: item.id, title: item.title, kind: item.kind, target: item.target, bonusXp: item.bonusXp, active: !item.active })} />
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
