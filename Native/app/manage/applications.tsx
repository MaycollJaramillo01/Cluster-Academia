import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const STATUSES = [
  { id: 'nueva', label: 'Nueva' },
  { id: 'revision', label: 'En revisión' },
  { id: 'aceptada', label: 'Aceptada' },
  { id: 'rechazada', label: 'Rechazada' },
];

export default function ApplicationsScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.applications(), queryFn: () => services.manage.applications() });
  const save = useMutation({
    mutationFn: services.manage.reviewApplication.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.applications() });
      pushToast('Ficha actualizada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <Screen>
      <SectionHeader eyebrow="Alumnos" title="Fichas" subtitle="Aceptar crea la persona como asociado y le escribe." />
      {!list.data?.length ? <Text style={styles.muted}>Nadie ha enviado una ficha.</Text> : list.data.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.muted}>{[item.email, item.phone, item.status].filter(Boolean).join(' · ')}</Text>
          {item.details ? <Text style={styles.muted}>{item.details}</Text> : null}
          <TextInput
            value={notes[item.id] ?? item.notes}
            onChangeText={(value) => setNotes((current) => ({ ...current, [item.id]: value }))}
            placeholder="Nota interna"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          {STATUSES.map((status) => (
            <Button
              key={status.id}
              label={status.label}
              variant={item.status === status.id ? 'primary' : 'ghost'}
              onPress={() => save.mutate({ id: item.id, status: status.id, notes: notes[item.id] ?? item.notes })}
            />
          ))}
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
