import { useTheme } from '@/state/usePrefsStore';
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/shared/components/Primitives';
import { FormInput } from '@/shared/components/FormControls';
import { type AppColors, spacing } from '@/shared/theme/tokens';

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
  const { colors, styles } = useStyles();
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

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  form: {
    gap: spacing.md,
    alignItems: 'flex-start',
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
