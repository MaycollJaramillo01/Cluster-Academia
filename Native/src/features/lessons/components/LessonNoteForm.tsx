import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/shared/components/Primitives';
import { FormInput } from '@/shared/components/FormControls';
import { spacing } from '@/shared/theme/tokens';

const noteSchema = z.object({
  body: z.string().max(6000, 'La nota puede tener hasta 6000 caracteres.'),
});

type NoteValues = z.infer<typeof noteSchema>;

export function LessonNoteForm({
  initialBody,
  saving,
  onSave,
}: {
  initialBody: string;
  saving: boolean;
  onSave: (body: string) => void;
}) {
  const { control, handleSubmit, reset } = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { body: initialBody },
  });

  useEffect(() => {
    reset({ body: initialBody });
  }, [initialBody, reset]);

  return (
    <View style={styles.form}>
      <FormInput
        control={control}
        name="body"
        label="Mis notas personales"
        placeholder="Anota ideas, métricas o pendientes para aplicar en tu negocio…"
        multiline
      />
      <Button
        label="Guardar nota"
        variant="secondary"
        loading={saving}
        onPress={handleSubmit((values) => onSave(values.body))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
    alignItems: 'flex-start',
  },
});
