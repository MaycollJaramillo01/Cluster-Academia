import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { Button, Card, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useUiStore } from '@/state/useUiStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const money = (cents: number) => (cents <= 0 ? 'Gratis' : `L ${(cents / 100).toLocaleString('es-HN', { maximumFractionDigits: 0 })}`);

export default function ProductsScreen() {
  const { colors, styles } = useStyles();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  const list = useQuery({ queryKey: QueryKeys.manage.products(), queryFn: () => services.manage.products() });
  const review = useMutation({
    mutationFn: services.manage.reviewProduct.bind(services.manage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.products() });
      pushToast('Recurso actualizado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const upload = useMutation({
    mutationFn: (form: FormData) => services.manage.uploadProduct(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.products() });
      pushToast('Recurso creado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger'),
  });
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const create = (file?: Blob) => {
    const form = new FormData();
    form.append('title', title.trim());
    form.append('price', price || '0');
    form.append('description', description.trim());
    form.append('published', '1');
    if (file) form.append('file', file);
    upload.mutate(form);
  };

  return (
    <Screen>
      <SectionHeader eyebrow="Contenido" title="Marketplace" subtitle="Un recurso de pago se guarda como archivo privado, hasta 8 MB." />
      <Card style={styles.block}>
        <TextInput value={title} onChangeText={setTitle} placeholder="Título" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={price} onChangeText={setPrice} placeholder="Precio en lempiras. 0 si es gratis" keyboardType="numeric" placeholderTextColor={colors.muted} style={styles.input} />
        <TextInput value={description} onChangeText={setDescription} placeholder="Descripción" placeholderTextColor={colors.muted} style={styles.input} />
        <Button label="Publicar con archivo" variant="primary" loading={upload.isPending} onPress={() => pickFile((file) => create(file))} />
        <Button label="Publicar sin archivo" variant="ghost" onPress={() => create()} />
      </Card>
      {list.data?.map((item) => (
        <Card key={item.id} style={styles.block}>
          <Text style={styles.name}>{item.title}</Text>
          <Text style={styles.muted}>{money(item.priceCents)} · {item.status}{item.creator ? ` · ${item.creator}` : ''}{item.hasFile ? ' · con archivo' : ''}</Text>
          {item.reason ? <Text style={styles.muted}>{item.reason}</Text> : null}
          <View style={styles.actions}>
            <Button label="Publicar" variant="primary" onPress={() => review.mutate({ id: item.id, status: 'publicado' })} />
            <Button label="Rechazar" variant="ghost" onPress={() => review.mutate({ id: item.id, status: 'rechazado' })} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function pickFile(onFile: (file: Blob) => void) {
  if (Platform.OS === 'web') {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) onFile(file);
    };
    input.click();
    return;
  }
  void import('expo-document-picker').then(async (picker) => {
    const result = await picker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    onFile({ uri: asset.uri, name: asset.name ?? 'archivo', type: asset.mimeType || 'application/octet-stream' } as unknown as Blob);
  });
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
