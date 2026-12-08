import { useTheme } from '@/state/usePrefsStore';
import React, { useState, useMemo } from 'react';
import { Image, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RolePolicy } from '@/core/models/RolePolicy';
import {
  useAnswerMutation,
  useAssignmentsQuery,
  useCommunityQuery,
  useCourseOpsQuery,
  useCourseUploadMutation,
  useGradeMutation,
  useManageMutation,
  useModerateMutation,
  useReportsQuery,
} from '@/features/manage/useManage';
import { Button, Card, EmptyState, Screen, SectionHeader } from '@/shared/components/Primitives';
import { useAuthStore } from '@/state/useAuthStore';
import { type AppColors, colors, radius, spacing, typography } from '@/shared/theme/tokens';

export default function ManageCourseScreen() {
  const { colors, styles } = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const courseId = String(params.id || '');
  const person = useAuthStore((state) => state.person);
  const course = useCourseOpsQuery(courseId);
  const assignments = useAssignmentsQuery(courseId);
  const reports = useReportsQuery(courseId);
  const community = useCommunityQuery(courseId);
  const operate = useManageMutation(courseId, 'Curso actualizado.');
  const upload = useCourseUploadMutation(courseId);
  const grade = useGradeMutation(courseId);
  const answer = useAnswerMutation(courseId);
  const moderate = useModerateMutation(courseId);
  const [material, setMaterial] = useState({ lessonId: '', title: '' });
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});

  if (!person || !RolePolicy.canOperateCourse(person.role)) {
    return (
      <Screen narrow>
        <EmptyState icon="lock-closed-outline" title="Operación del curso" description="Entra con una cuenta que pueda gestionar cursos." actionLabel="Volver" onAction={() => router.back()} />
      </Screen>
    );
  }

  const data = course.data;

  return (
    <Screen>
      <SectionHeader eyebrow="Operar curso" title={data?.title || 'Curso'} subtitle="Orden, portada, materiales, entregas, reportes y comunidad." />
      {course.isLoading ? <Text style={styles.muted}>Cargando…</Text> : null}
      {data ? (
        <>
          <Card style={styles.block}>
            <Text style={styles.title}>Vista previa</Text>
            <Text style={styles.muted}>{data.published ? 'Publicado' : 'Borrador'} · {data.lessons.length} clases</Text>
            {data.lessons.map((lesson) => (
              <View key={lesson.id} style={styles.item}>
                <Text style={styles.name}>{lesson.title}</Text>
                <Text style={styles.muted} numberOfLines={2}>{lesson.videoUrl || lesson.content || 'Sin contenido todavía'}</Text>
                {lesson.resources.map((resource) => (
                  <View key={resource.id} style={styles.actions}>
                    <Text style={styles.muted}>{resource.title}</Text>
                    <Button label="Quitar" variant="ghost" onPress={() => operate.mutate({ action: 'remove-resource', resourceId: resource.id })} />
                  </View>
                ))}
              </View>
            ))}
          </Card>

          <Card style={styles.block}>
            <Text style={styles.title}>Orden del temario</Text>
            {data.sections.map((section, index) => (
              <View key={section.id} style={styles.actions}>
                <Text style={styles.name}>{section.title}</Text>
                <Button label="Subir" variant="ghost" disabled={index === 0} onPress={() => operate.mutate({ action: 'move', kind: 'section', itemId: section.id, direction: 'up' })} />
                <Button label="Bajar" variant="ghost" disabled={index === data.sections.length - 1} onPress={() => operate.mutate({ action: 'move', kind: 'section', itemId: section.id, direction: 'down' })} />
              </View>
            ))}
            {data.lessons.map((lesson, index) => (
              <View key={lesson.id} style={styles.actions}>
                <Text style={styles.muted}>{lesson.title}</Text>
                <Button label="Subir" variant="ghost" disabled={index === 0} onPress={() => operate.mutate({ action: 'move', kind: 'lesson', itemId: lesson.id, direction: 'up' })} />
                <Button label="Bajar" variant="ghost" disabled={index === data.lessons.length - 1} onPress={() => operate.mutate({ action: 'move', kind: 'lesson', itemId: lesson.id, direction: 'down' })} />
              </View>
            ))}
          </Card>

          <Card style={styles.block}>
            <Text style={styles.title}>Portada</Text>
            {data.coverUrl.startsWith('https://') ? (
              <Image source={{ uri: data.coverUrl }} style={styles.cover} resizeMode="cover" accessibilityLabel="Portada del curso" />
            ) : (
              <Text style={styles.muted}>Sin portada</Text>
            )}
            <Button label="Subir portada" variant="primary" loading={upload.isPending} onPress={() => pickCourseFile('image/jpeg,image/png,image/webp,image/gif', ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], (file) => {
              const form = new FormData();
              form.append('action', 'cover');
              form.append('file', file);
              upload.mutate(form);
            })} />
          </Card>

          <Card style={styles.block}>
            <Text style={styles.title}>Material de una clase</Text>
            <View style={styles.actions}>
              {data.lessons.map((lesson) => (
                <Button
                  key={lesson.id}
                  label={lesson.title}
                  variant={material.lessonId === lesson.id ? 'primary' : 'ghost'}
                  onPress={() => setMaterial((current) => ({ ...current, lessonId: lesson.id }))}
                />
              ))}
            </View>
            <TextInput value={material.title} onChangeText={(title) => setMaterial((current) => ({ ...current, title }))} placeholder="Título del material" placeholderTextColor={colors.muted} style={styles.input} />
            <Button
              label="Subir archivo"
              variant="dark"
              loading={upload.isPending}
              onPress={() => {
                if (!material.lessonId || material.title.trim().length < 2) return;
                pickCourseFile('', null, (file) => {
                  const form = new FormData();
                  form.append('action', 'resource');
                  form.append('lessonId', material.lessonId);
                  form.append('title', material.title.trim());
                  form.append('file', file);
                  upload.mutate(form);
                });
              }}
            />
          </Card>
        </>
      ) : null}

      <Card style={styles.block}>
        <Text style={styles.title}>Entregas</Text>
        {!assignments.data?.length ? <Text style={styles.muted}>No hay entregas.</Text> : assignments.data.map((item) => (
          <View key={`${item.lessonId}-${item.personId}`} style={styles.item}>
            <Text style={styles.name}>{item.studentName} · {item.lessonTitle}</Text>
            <Text style={styles.muted}>{item.status} · intento {item.attempt}</Text>
            <Text style={styles.body}>{item.response}</Text>
            {item.status === 'pendiente' ? (
              <>
                <TextInput value={feedback[item.personId + item.lessonId] || ''} onChangeText={(value) => setFeedback((current) => ({ ...current, [item.personId + item.lessonId]: value }))} placeholder="Observación" placeholderTextColor={colors.muted} style={styles.input} />
                <View style={styles.actions}>
                  <Button label="Aprobar" variant="primary" onPress={() => grade.mutate({ lessonId: item.lessonId, studentId: item.personId, attempt: item.attempt, decision: 'approve', feedback: feedback[item.personId + item.lessonId] || '' })} />
                  <Button label="Pedir cambios" variant="secondary" onPress={() => grade.mutate({ lessonId: item.lessonId, studentId: item.personId, attempt: item.attempt, decision: 'changes', feedback: feedback[item.personId + item.lessonId] || '' })} />
                </View>
              </>
            ) : null}
          </View>
        ))}
      </Card>

      <Card style={styles.block}>
        <Text style={styles.title}>Reportes</Text>
        {reports.data?.lessons.map((lesson) => (
          <Text key={lesson.id} style={styles.muted}>{lesson.title}: {lesson.finished} terminaron, {lesson.stalled} se detuvieron{lesson.average != null ? `, quiz ${lesson.average}%` : ''}</Text>
        ))}
        {reports.data?.students.map((student) => (
          <Text key={`${student.name}-${student.enrolled}`} style={styles.body}>{student.name}: {student.completed}/{student.lessons}</Text>
        ))}
      </Card>

      <Card style={styles.block}>
        <Text style={styles.title}>Comunidad</Text>
        {community.data?.questions.map((question) => (
          <View key={question.id} style={styles.item}>
            <Text style={styles.name}>{question.studentName} · {question.lessonTitle}</Text>
            <Text style={styles.body}>{question.question}</Text>
            {question.answer ? <Text style={styles.muted}>{question.answer}</Text> : (
              <>
                <TextInput value={replies[question.id] || ''} onChangeText={(value) => setReplies((current) => ({ ...current, [question.id]: value }))} placeholder="Respuesta" placeholderTextColor={colors.muted} style={styles.input} />
                <Button label="Responder" variant="primary" onPress={() => answer.mutate({ questionId: question.id, answer: replies[question.id] || '' })} />
              </>
            )}
          </View>
        ))}
        {community.data?.reviews.map((review) => (
          <View key={review.personId} style={styles.item}>
            <Text style={styles.name}>{review.studentName} · {review.status}</Text>
            <Text style={styles.body}>{review.body}</Text>
            {RolePolicy.canManageContent(person.role) ? (
              <View style={styles.actions}>
                <Button label="Publicar" variant="ghost" onPress={() => moderate.mutate({ studentId: review.personId, status: 'publicada', version: review.version })} />
                <Button label="Ocultar" variant="ghost" onPress={() => moderate.mutate({ studentId: review.personId, status: 'oculta', version: review.version })} />
              </View>
            ) : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

function pickCourseFile(accept: string, types: string[] | null, onFile: (file: Blob) => void) {
  if (Platform.OS === 'web') {
    const input = document.createElement('input');
    input.type = 'file';
    if (accept) input.accept = accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) onFile(file);
    };
    input.click();
    return;
  }
  void import('expo-document-picker').then(async (picker) => {
    const result = await picker.getDocumentAsync({
      ...(types ? { type: types } : {}),
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    onFile({
      uri: asset.uri,
      name: asset.name ?? 'archivo',
      type: asset.mimeType || 'application/octet-stream',
    } as unknown as Blob);
  });
}

function buildStyles(colors: AppColors) {
  return StyleSheet.create({
  block: { gap: spacing.md, marginTop: spacing.lg },
  item: { gap: spacing.xs, paddingTop: spacing.sm },
  title: { ...typography.h3, color: colors.ink },
  name: { ...typography.body, fontWeight: '700', color: colors.ink },
  muted: { ...typography.bodySm, color: colors.muted },
  body: { ...typography.body, color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, color: colors.ink },
  cover: { width: '100%', height: 180, borderRadius: radius.sm, backgroundColor: colors.surfaceSubtle },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
});
}


function useStyles() {
  const { colors } = useTheme();
  return { colors, styles: useMemo(() => buildStyles(colors), [colors]) };
}
