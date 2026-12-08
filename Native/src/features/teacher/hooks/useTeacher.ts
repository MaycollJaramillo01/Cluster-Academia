import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

export function useTeacherDashboardQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.teacher.dashboard(),
    queryFn: () => services.teacher.getDashboard(),
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function useCreateTeacherCourseMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (input: { title: string; description: string; priceHnl: number }) =>
      services.teacher.createCourse(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.dashboard() });
      pushToast('Borrador de curso creado.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No pudimos crear el curso.', 'danger'),
  });
}

export function useTeacherCourseQuery(id: string) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.teacher.course(id),
    queryFn: () => services.teacher.getCourseEditor(id),
    enabled: Boolean(id) && (Boolean(token) || !services.api.isConfigured),
  });
}

export function useTeacherLessonQuery(courseId: string, lessonId: string) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.teacher.lesson(courseId, lessonId),
    queryFn: () => services.teacher.getLesson(courseId, lessonId),
    enabled: Boolean(courseId && lessonId) && (Boolean(token) || !services.api.isConfigured),
  });
}

function toastError(pushToast: (message: string, tone?: 'danger') => void) {
  return (err: unknown) => pushToast(err instanceof Error ? err.message : 'No pudimos guardar el cambio.', 'danger');
}

export function useSaveCoursePresentationMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { title: string; description: string; learningOutcomes: string; audience: string; prerequisites: string }) =>
      services.teacher.saveCoursePresentation(courseId, input),
    onSuccess: (course) => {
      queryClient.setQueryData(QueryKeys.teacher.course(courseId), course);
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.dashboard() });
      pushToast('Ficha del curso guardada.');
    },
    onError: toastError(pushToast),
  });
}

export function useAddSectionMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (title: string) => services.teacher.addSection(courseId, title),
    onSuccess: (course) => {
      queryClient.setQueryData(QueryKeys.teacher.course(courseId), course);
      pushToast('Módulo creado.');
    },
    onError: toastError(pushToast),
  });
}

export function useRenameSectionMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { sectionId: string; title: string }) => services.teacher.renameSection(courseId, input.sectionId, input.title),
    onSuccess: (course) => queryClient.setQueryData(QueryKeys.teacher.course(courseId), course),
    onError: toastError(pushToast),
  });
}

export function useRemoveSectionMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (sectionId: string) => services.teacher.removeSection(courseId, sectionId),
    onSuccess: (course) => {
      queryClient.setQueryData(QueryKeys.teacher.course(courseId), course);
      pushToast('Módulo eliminado.');
    },
    onError: toastError(pushToast),
  });
}

export function useAddLessonMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { sectionId: string; title: string }) => services.teacher.addLesson(courseId, input.sectionId, input.title),
    onSuccess: (result) => {
      queryClient.setQueryData(QueryKeys.teacher.course(courseId), result.course);
      pushToast('Clase creada.');
    },
    onError: toastError(pushToast),
  });
}

export function useSaveLessonMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { title: string; content: string; videoUrl: string; durationMin: number | null; mission: string; previewPublic: boolean; sectionId: string }) =>
      services.teacher.saveLesson(courseId, lessonId, input),
    onSuccess: (lesson) => {
      queryClient.setQueryData(QueryKeys.teacher.lesson(courseId, lessonId), lesson);
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.course(courseId) });
      pushToast('Clase guardada.');
    },
    onError: toastError(pushToast),
  });
}

export function useRemoveLessonMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (lessonId: string) => services.teacher.removeLesson(courseId, lessonId),
    onSuccess: (course) => {
      queryClient.setQueryData(QueryKeys.teacher.course(courseId), course);
      pushToast('Clase eliminada.');
    },
    onError: toastError(pushToast),
  });
}

export function useRequestCourseReviewMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (courseId: string) => services.teacher.requestReview(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.dashboard() });
      pushToast('Curso enviado a revisión para publicar.');
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No pudimos enviar a revisión.', 'danger'),
  });
}
