import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function BlogManageScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.blog(), queryFn: () => services.manage.posts() });
  const save = useMutation({
    mutationFn: services.manage.savePost.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.blog() });
      pushToast('Nota guardada.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');

  return (
    <Screen>
      <SectionHeader eyebrow="Contenido" title="Blog" subtitle="Una nota nueva queda pendiente hasta que la publiques." />
      <Card style={styles.block}>
        <TextInput value={title} onChangeText={setTitle} placeholder="Título" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={excerpt} onChangeText={setExcerpt} placeholder="Extracto" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={body} onChangeText={setBody} placeholder="Texto" multiline placeholderTextColor={colors.muted} style={[styles.input, styles.tall]} />
        <Button label="Guardar borrador" variant="secondary" onPress={() => save.mutate({ title, excerpt, body, published: false })} />
        <Button label="Publicar" variant="primary" loading={save.isPending} onPress={() => save.mutate({ title, excerpt, body, published: true })} />
      </Card>
      {list.data?.map((post) => (
        <Card key={post.id} style={styles.block}>
          <Text style={styles.name}>{post.title}</Text>
          <Text style={styles.muted}>{post.status}</Text>
          <Button label={post.status === 'publicado' ? 'Pasar a pendiente' : 'Publicar'} variant="ghost" onPress={() => save.mutate({ id: post.id, title: post.title, excerpt: post.excerpt, published: post.status !== 'publicado' })} />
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
  tall: { minHeight: 120, textAlignVertical: 'top' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
