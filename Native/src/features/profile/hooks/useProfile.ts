import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import type { PersonDTO } from '@/core/models/CourseModel';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

export function useProfileQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.profile.current(),
    queryFn: async () => {
      const profile = await services.profile.getProfile();
      const current = useAuthStore.getState().person;
      if (current || profile) useAuthStore.getState().updatePerson(current ? { ...current, ...profile } : profile);
      return profile;
    },
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const updatePerson = useAuthStore((state) => state.updatePerson);
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (patch: Partial<PersonDTO>) => services.profile.updateProfile(patch),
    onSuccess: (updated) => {
      updatePerson(updated);
      queryClient.setQueryData(QueryKeys.profile.current(), updated);
      pushToast('Perfil actualizado correctamente.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos guardar los cambios.', 'danger');
    },
  });
}

export function useUploadPhotoMutation() {
  const queryClient = useQueryClient();
  const updatePerson = useAuthStore((state) => state.updatePerson);
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (form: FormData) => services.profile.uploadPhoto(form),
    onSuccess: (updated) => {
      updatePerson(updated);
      queryClient.setQueryData(QueryKeys.profile.current(), updated);
      pushToast('Foto de perfil actualizada.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos guardar la foto.', 'danger');
    },
  });
}

export function useCertificatesQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.certificates.list(),
    queryFn: () => services.certificates.listCertificates(),
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function useCertificateDetailQuery(id: string) {
  return useQuery({
    queryKey: QueryKeys.certificates.detail(id),
    queryFn: () => services.certificates.getCertificate(id),
    enabled: Boolean(id),
  });
}

export function useIssueCertificateMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (slug: string) => services.certificates.issueCertificate(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.certificates.list() });
      pushToast('Constancia emitida correctamente.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos emitir la constancia.', 'danger');
    },
  });
}

export function useToggleCertificateSharingMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) =>
      services.certificates.toggleSharing(id, shared),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.certificates.list() });
      queryClient.setQueryData(QueryKeys.certificates.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: QueryKeys.certificates.detail(updated.id) });
      pushToast(updated.shared ? 'Enlace de verificación QR activado.' : 'Constancia marcada como privada.');
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos actualizar la constancia.', 'danger');
    },
  });
}

export function useVerifyCertificateQuery(code: string) {
  return useQuery({
    queryKey: ['certificates', 'verify', code],
    queryFn: () => services.certificates.verifyCertificate(code),
    enabled: code.length > 3,
  });
}
