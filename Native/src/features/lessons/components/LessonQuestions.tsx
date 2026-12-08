import { useTheme } from '@/state/usePrefsStore';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LessonQuestionDTO } from '@/core/models/CourseModel';
import { Button, Card } from '@/shared/components/Primitives';
import { FormInput } from '@/shared/components/FormControls';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

const questionSchema = z.object({
  body: z.string().trim().min(4, 'Escribe tu pregunta con al menos 4 caracteres.').max(1200),
});

type QuestionValues = z.infer<typeof questionSchema>;

export function LessonQuestions({
  questions,
  submitting,
  onSubmit,
}: {
  questions: LessonQuestionDTO[];
  submitting: boolean;
  onSubmit: (body: string) => Promise<void> | void;
}) {
  const { colors, styles } = useStyles();
  const { control, handleSubmit, reset } = useForm<QuestionValues>({
    resolver: zodResolver(questionSchema),
    defaultValues: { body: '' },
  });

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Preguntas y tutoría ({questions.length})</Text>
      <FormInput
        control={control}
        name="body"
        label="¿Tienes alguna duda sobre esta clase?"
        placeholder="Escribe tu consulta para el equipo docente…"
        multiline
      />
      <Button
        label="Publicar pregunta"
        variant="secondary"
        loading={submitting}
        onPress={handleSubmit(async (values) => {
          await onSubmit(values.body);
          reset();
        })}
      />

      {questions.length ? (
        <View style={styles.list}>
          {questions.map((item) => (
            <View key={item.id} style={styles.qItem}>
              <Text style={styles.qAuthor}>{item.authorName}</Text>
              <Text style={styles.qBody}>{item.body}</Text>
              {item.answer ? (
                <View style={styles.answerBox}>
                  <Text style={styles.answerLabel}>Respuesta del equipo</Text>
                  <Text style={styles.answerBody}>{item.answer}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: { gap: spacing.md, alignItems: 'flex-start' },
  title: { ...typography.h3, color: colors.ink },
  list: { width: '100%', gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  qItem: { gap: spacing.xs, backgroundColor: colors.bg, padding: spacing.md, borderRadius: radius.sm },
  qAuthor: { ...typography.label, color: colors.ink },
  qBody: { ...typography.bodySm, color: colors.ink },
  answerBox: {
    marginTop: spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: colors.turquoise,
    paddingLeft: spacing.md,
    gap: 2,
  },
  answerLabel: { ...typography.eyebrow, color: colors.primary },
  answerBody: { ...typography.bodySm, color: colors.muted },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
