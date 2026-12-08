import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

function enabled() {
  const token = useAuthStore.getState().token;
  return Boolean(token) || !services.api.isConfigured;
}

export function useManageHomeQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.manage.home(),
    queryFn: () => services.manage.home(),
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function useCourseOpsQuery(courseId: string) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.manage.course(courseId),
    queryFn: () => services.manage.preview(courseId),
    enabled: Boolean(courseId) && (Boolean(token) || !services.api.isConfigured),
  });
}

export function useAssignmentsQuery(courseId: string) {
  return useQuery({
    queryKey: QueryKeys.manage.assignments(courseId),
    queryFn: () => services.manage.assignments(courseId),
    enabled: Boolean(courseId) && enabled(),
  });
}

export function useReportsQuery(courseId: string) {
  return useQuery({
    queryKey: QueryKeys.manage.reports(courseId),
    queryFn: () => services.manage.reports(courseId),
    enabled: Boolean(courseId) && enabled(),
  });
}

export function useCommunityQuery(courseId: string) {
  return useQuery({
    queryKey: QueryKeys.manage.community(courseId),
    queryFn: () => services.manage.community(courseId),
    enabled: Boolean(courseId) && enabled(),
  });
}

function toastError(pushToast: (message: string, tone?: 'danger') => void) {
  return (err: unknown) => pushToast(err instanceof Error ? err.message : 'No se pudo guardar.', 'danger');
}

export function useManageMutation(courseId: string, ok: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => services.manage.operate(courseId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.course(courseId) });
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.course(courseId) });
      pushToast(ok);
    },
    onError: toastError(pushToast),
  });
}

export function useCourseUploadMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (form: FormData) => services.manage.upload(courseId, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.course(courseId) });
      queryClient.invalidateQueries({ queryKey: QueryKeys.teacher.course(courseId) });
      pushToast('Archivo guardado.');
    },
    onError: toastError(pushToast),
  });
}

export function useGradeMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (body: { lessonId: string; studentId: string; attempt: number; decision: 'approve' | 'changes'; feedback: string }) =>
      services.manage.grade(courseId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.assignments(courseId) });
      pushToast('Entrega revisada.');
    },
    onError: toastError(pushToast),
  });
}

export function useAnswerMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { questionId: string; answer: string }) => services.manage.answer(courseId, input.questionId, input.answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.community(courseId) });
      pushToast('Respuesta publicada.');
    },
    onError: toastError(pushToast),
  });
}

export function useModerateMutation(courseId: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { studentId: string; status: 'publicada' | 'oculta'; version: string }) =>
      services.manage.moderate(courseId, input.studentId, input.status, input.version),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.community(courseId) });
      pushToast('Reseña actualizada.');
    },
    onError: toastError(pushToast),
  });
}

export function useReviewDecisionMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (body: { id: string; action: 'publish' | 'draft' | 'return'; feedback?: string }) => services.manage.review(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.manage.home() });
      pushToast('Revisión actualizada.');
    },
    onError: toastError(pushToast),
  });
}
