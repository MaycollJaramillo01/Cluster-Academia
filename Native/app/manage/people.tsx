import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const ROLES = ['usuario', 'suscriptor', 'asociado', 'profesor', 'junta'];

export default function PeopleScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.people(), queryFn: () => services.manage.people() });
  const update = useMutation({
    mutationFn: services.manage.updatePerson.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.people() });
      pushToast('Persona actualizada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [courseId, setCourseId] = useState('');

  return (
    <Screen>
      <SectionHeader eyebrow="Contenido" title="Personas" subtitle="Activa la cuenta, cambia el rol o inscribe a un curso." />
      <TextInput value={courseId} onChangeText={setCourseId} placeholder="Id del curso para inscribir" placeholderTextColor={colors.muted} style={styles.input} />
      {list.data?.map((person) => (
        <Card key={person.id} style={styles.block}>
          <Text style={styles.name}>{person.name}</Text>
          <Text style={styles.muted}>{person.email} · {person.role} · {person.active ? 'activa' : 'inactiva'}</Text>
          <View style={styles.actions}>
            {ROLES.map((role) => (
              <Button key={role} label={role} variant={person.role === role ? 'primary' : 'ghost'} onPress={() => update.mutate({ id: person.id, role, active: person.active })} />
            ))}
            <Button label={person.active ? 'Desactivar' : 'Activar'} variant="secondary" onPress={() => update.mutate({ id: person.id, role: person.role, active: !person.active })} />
            <Button label="Inscribir" variant="dark" disabled={!courseId} onPress={() => update.mutate({ id: person.id, courseId })} />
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
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, color: colors.ink, marginTop: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
