import { useMutation, useQueryClient } from '@tanstack/react-query';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

export function useRequestCodeMutation() {
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (input: {
      email: string;
      register: boolean;
      name?: string;
      phone?: string;
      consentEmail?: boolean;
      consentWhatsapp?: boolean;
    }) => services.auth.requestCode(input),
    onSuccess: (data) => {
      pushToast(
        data.devCode
          ? `Código de prueba generado: ${data.devCode}`
          : 'Te enviamos un código de 6 dígitos a tu correo.',
      );
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No pudimos enviar el código.', 'danger');
    },
  });
}

export function useRedeemLinkMutation() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((state) => state.setSession);
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (token: string) => services.auth.redeemLink(token),
    onSuccess: (data) => {
      setSession(data.token, data.person);
      queryClient.clear();
      pushToast(`Hola, ${data.person.name.split(' ')[0] || 'bienvenido'}.`);
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'El enlace no es válido.', 'danger'),
  });
}

export function useSsoMutation() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((state) => state.setSession);
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { provider: 'google' | 'apple'; idToken?: string; accessToken?: string; name?: string }) =>
      services.auth.signInWithSso(input),
    onSuccess: (data) => {
      setSession(data.token, data.person);
      queryClient.invalidateQueries();
      pushToast(`Bienvenido, ${data.person.name}.`);
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'No se pudo iniciar sesión.', 'danger');
    },
  });
}

export function useVerifyCodeMutation() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((state) => state.setSession);
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (input: { loginId: string; code: string; email: string; name?: string }) =>
      services.auth.verifyCode(input),
    onSuccess: (data) => {
      setSession(data.token, data.person);
      queryClient.invalidateQueries();
      pushToast(`Bienvenido, ${data.person.name}.`);
    },
    onError: (error) => {
      pushToast(error instanceof Error ? error.message : 'Código incorrecto o vencido.', 'danger');
    },
  });
}
