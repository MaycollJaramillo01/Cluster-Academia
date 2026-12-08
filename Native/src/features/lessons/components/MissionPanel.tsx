import { useI18n, useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AssignmentSubmissionDTO, PublicMissionDTO } from '@/core/models/CourseModel';
import { Badge, Button, Card } from '@/shared/components/Primitives';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export function MissionPanel({
  mission,
  submission,
  submitting,
  onSubmit,
  onSubmitAssignment,
}: {
  mission: PublicMissionDTO;
  submission?: AssignmentSubmissionDTO | null;
  submitting: boolean;
  onSubmit: (answers: string[]) => void;
  onSubmitAssignment?: (response: string, attempt: number) => void;
}) {
  const { colors, styles } = useStyles();
  const { t } = useI18n();
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [response, setResponse] = useState(submission?.status === 'cambios' ? submission.response : '');

  if (mission.kind === 'assignment') {
    const waiting = submission?.status === 'pendiente';
    const approved = submission?.status === 'aprobada';
    const attempt = submission?.status === 'cambios' ? submission.attempt : 0;
    return (
      <Card style={styles.card}>
        <View style={styles.header}>
          <Badge label={t('mission.task')} tone="mustard" />
          <Text style={styles.title}>{t('mission.taskTitle')}</Text>
        </View>
        <Text style={styles.itemText}>{mission.instructions}</Text>
        {submission?.feedback ? <Text style={styles.itemText}>{t('mission.comment')}: {submission.feedback}</Text> : null}
        {waiting || approved ? (
          <Text style={styles.itemText}>{approved ? t('mission.approved') : t('mission.waiting')}</Text>
        ) : (
          <>
            <TextInput
              value={response}
              onChangeText={setResponse}
              multiline
              placeholder={t('mission.write')}
              placeholderTextColor={colors.muted}
              style={styles.answer}
            />
            <Button
              label={submission?.status === 'cambios' ? t('mission.sendFix') : t('mission.sendTask')}
              variant="primary"
              loading={submitting}
              onPress={() => onSubmitAssignment?.(response.trim(), attempt)}
            />
          </>
        )}
      </Card>
    );
  }

  if (mission.kind === 'checklist') {
    return (
      <Card style={styles.card}>
        <View style={styles.header}>
          <Badge label={t('mission.check')} tone="mustard" />
          <Text style={styles.title}>{t('mission.checkTitle')}</Text>
        </View>
        {mission.items.map((item, idx) => {
          const isChecked = Boolean(checked[idx]);
          return (
            <Pressable
              key={item}
              onPress={() => setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
              style={styles.checkRow}
            >
              <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                {isChecked ? <Ionicons name="checkmark" size={14} color={colors.onTurquoise} /> : null}
              </View>
              <Text style={styles.itemText}>{item}</Text>
            </Pressable>
          );
        })}
        <Button
          label={t('mission.send')}
          variant="primary"
          loading={submitting}
          onPress={() => onSubmit(mission.items.map((_, idx) => (checked[idx] ? '1' : '0')))}
        />
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Badge label={t('mission.quiz')} tone="mustard" />
        <Text style={styles.title}>{t('mission.quizTitle')}</Text>
      </View>
      {mission.questions.map((question, qIdx) => (
        <View key={question.prompt} style={styles.questionBlock}>
          <Text style={styles.questionPrompt}>
            {qIdx + 1}. {question.prompt}
          </Text>
          {question.options.map((option, oIdx) => {
            const selected = quizAnswers[qIdx] === String(oIdx);
            return (
              <Pressable
                key={option}
                onPress={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: String(oIdx) }))}
                style={[styles.optionRow, selected && styles.optionRowSelected]}
              >
                <View style={[styles.radio, selected && styles.radioSelected]} />
                <Text style={styles.itemText}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Button
        label={t('mission.grade')}
        variant="primary"
        loading={submitting}
        onPress={() => onSubmit(mission.questions.map((_, idx) => quizAnswers[idx] ?? ''))}
      />
    </Card>
  );
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  card: { gap: spacing.md },
  header: { gap: spacing.xs },
  title: { ...typography.h3, color: colors.ink },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.turquoise,
    borderColor: colors.turquoise,
  },
  questionBlock: { gap: spacing.sm },
  questionPrompt: { ...typography.label, color: colors.ink },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  radio: {
    width: 16,
    height: 16,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.muted,
  },
  radioSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.turquoise,
  },
  itemText: { ...typography.bodySm, color: colors.ink, flex: 1 },
  answer: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    color: colors.ink,
    textAlignVertical: 'top',
  },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
