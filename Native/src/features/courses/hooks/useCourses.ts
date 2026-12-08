import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { CourseModel, LessonModel, type LessonDTO } from '@/core/models/CourseModel';
import { QueryKeys } from '@/core/query/QueryKeys';
import type { CourseFilterParams } from '@/core/services/AcademiaServices';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

function passedLessons(lessons: LessonDTO[] | undefined, lessonSlug: string): LessonDTO[] | undefined {
  if (!lessons) return lessons;
  return lessons.map((item, index, all) => {
    if (item.slug === lessonSlug) return { ...item, completed: true };
    if (all[index - 1]?.slug === lessonSlug) return { ...item, locked: false };
    return item;
  });
}

function showLessonPassed(queryClient: QueryClient, courseSlug: string, lessonSlug: string) {
  queryClient.setQueryData(
    QueryKeys.courses.lesson(courseSlug, lessonSlug),
    (current: { course: CourseModel; lesson: LessonModel; note: string; noteVersion: string; questions: unknown[] } | null | undefined) => {
      if (!current) return current;
      const lessons = passedLessons(current.course.data.lessons, lessonSlug);
      const course = new CourseModel({
        ...current.course.data,
        lessons,
        completedLessons: (lessons || []).filter((item) => item.completed).length,
      });
      const lessonDto = lessons?.find((item) => item.slug === lessonSlug) ?? { ...current.lesson.data, completed: true };
      return { ...current, course, lesson: new LessonModel(lessonDto) };
    },
  );
  queryClient.setQueryData(QueryKeys.courses.detail(courseSlug), (current: CourseModel | null | undefined) => {
    if (!current?.data.lessons) return current;
    const lessons = passedLessons(current.data.lessons, lessonSlug);
    return new CourseModel({
      ...current.data,
      lessons,
      completedLessons: (lessons || []).filter((item) => item.completed).length,
    });
  });
}

export function useCoursesQuery(filters: CourseFilterParams = {}) {
  return useQuery({
    queryKey: QueryKeys.courses.list(filters),
    queryFn: () => services.courses.listCourses(filters),
  });
}

export function useMyCoursesQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.courses.mine(),
    queryFn: () => services.courses.listMyCourses(),
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function useCourseDetailQuery(slug: string) {
  return useQuery({
    queryKey: QueryKeys.courses.detail(slug),
    queryFn: () => services.courses.getCourseBySlug(slug),
    enabled: Boolean(slug),
  });
}

export function useLessonQuery(courseSlug: string, lessonSlug: string) {
  return useQuery({
    queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug),
    queryFn: () => services.courses.getLesson(courseSlug, lessonSlug),
    enabled: Boolean(courseSlug && lessonSlug),
  });
}

export function useEnrollCourseMutation(slug: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ method = 'tarjeta', coupon, bump }: { method?: 'tarjeta' | 'transferencia'; coupon?: string; bump?: boolean } = {}) =>
      services.courses.enrollCourse(slug, method, coupon, bump),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.all });
      if (result.status === 'checkout' && result.checkoutUrl) {
        pushToast('Abriendo pasarela segura de Stripe…', 'info');
        Linking.openURL(result.checkoutUrl);
        return;
      }
      if (result.status === 'transfer' && result.reference) {
        pushToast(`Transferencia creada (${result.reference}).`, 'info');
        router.push(`/transfer/${encodeURIComponent(result.reference)}`);
        return;
      }
      pushToast('Inscripción lista. Ya tienes acceso al curso.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos completar la inscripción.', 'danger');
    },
  });
}

export function useCompleteLessonMutation(courseSlug: string, lessonSlug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (lessonId: string) => services.courses.completeLesson(courseSlug, lessonId),
    onSuccess: () => {
      showLessonPassed(queryClient, courseSlug, lessonSlug);
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.detail(courseSlug) });
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug) });
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.mine() });
      queryClient.invalidateQueries({ queryKey: QueryKeys.profile.current() });
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.challenges() });
      pushToast('Avance guardado.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos guardar el avance.', 'danger');
    },
  });
}

export function useSaveLessonNoteMutation(courseSlug: string, lessonSlug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ lessonId, body, version }: { lessonId: string; body: string; version?: string }) =>
      services.courses.saveLessonNote(lessonId, body, version),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug) });
      pushToast('Nota guardada.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos guardar la nota.', 'danger');
    },
  });
}

export function useSubmitMissionMutation(courseSlug: string, lessonSlug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ lessonId, answers }: { lessonId: string; answers: string[] }) =>
      services.courses.submitMission(lessonId, answers),
    onSuccess: (res) => {
      if (res.passed) {
        showLessonPassed(queryClient, courseSlug, lessonSlug);
        queryClient.invalidateQueries({ queryKey: QueryKeys.courses.detail(courseSlug) });
        queryClient.invalidateQueries({ queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug) });
        queryClient.invalidateQueries({ queryKey: QueryKeys.courses.mine() });
        queryClient.invalidateQueries({ queryKey: QueryKeys.profile.current() });
        queryClient.invalidateQueries({ queryKey: QueryKeys.content.challenges() });
        pushToast(`Misión aprobada (${res.correct}/${res.total}). ¡Bien hecho!`);
      } else {
        pushToast(`Acertaste ${res.correct} de ${res.total}. Repasa e intenta de nuevo.`, 'danger');
      }
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos evaluar la misión.', 'danger');
    },
  });
}

export function useSubmitAssignmentMutation(courseSlug: string, lessonSlug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ lessonId, response, attempt }: { lessonId: string; response: string; attempt: number }) =>
      services.courses.submitAssignment(lessonId, response, attempt),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.detail(courseSlug) });
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug) });
      pushToast('Tarea enviada. El profesor la revisará.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos enviar la tarea.', 'danger');
    },
  });
}

export function usePostReviewMutation(slug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: ({ rating, body }: { rating: number; body: string }) => services.courses.postReview(slug, rating, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.detail(slug) });
      pushToast('Reseña enviada. Queda en moderación.');
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos publicar la reseña.', 'danger'),
  });
}

export function useUpsellMutation(slug: string) {
  const router = useRouter();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (method: 'tarjeta' | 'transferencia') => services.courses.buyUpsell(slug, method),
    onSuccess: (result) => {
      if (result.status === 'checkout' && result.checkoutUrl) {
        pushToast('Abriendo Stripe…', 'info');
        Linking.openURL(result.checkoutUrl);
        return;
      }
      if (result.status === 'transfer' && result.reference) {
        router.push(`/transfer/${encodeURIComponent(result.reference)}`);
        return;
      }
      pushToast('Oferta lista.');
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos iniciar la oferta.', 'danger'),
  });
}

export function usePostLessonQuestionMutation(courseSlug: string, lessonSlug: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ lessonId, body }: { lessonId: string; body: string }) =>
      services.courses.postLessonQuestion(lessonId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.courses.lesson(courseSlug, lessonSlug) });
      pushToast('Pregunta publicada.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos publicar la pregunta.', 'danger');
    },
  });
}
