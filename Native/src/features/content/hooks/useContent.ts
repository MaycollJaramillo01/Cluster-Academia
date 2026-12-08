import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QueryKeys } from '@/core/query/QueryKeys';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';
import { useUiStore } from '@/state/useUiStore';

export function useReceiptQuery(id: string) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.content.receipt(id),
    queryFn: () => services.content.getReceipt(id),
    enabled: Boolean(id) && (Boolean(token) || !services.api.isConfigured),
  });
}

export function useProductQuery(id: string) {
  return useQuery({
    queryKey: QueryKeys.content.product(id),
    queryFn: () => services.content.getProduct(id),
    enabled: Boolean(id),
  });
}

export function useReceiptsQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: QueryKeys.content.receipts(),
    queryFn: () => services.content.listReceipts(),
    enabled: Boolean(token) || !services.api.isConfigured,
  });
}

export function usePlansQuery() {
  return useQuery({
    queryKey: QueryKeys.content.plans(),
    queryFn: () => services.content.getPlans(),
  });
}

export function useBlogPostsQuery() {
  return useQuery({
    queryKey: QueryKeys.content.blog(),
    queryFn: () => services.content.listBlogPosts(),
  });
}

export function useBlogPostQuery(slug: string) {
  return useQuery({
    queryKey: QueryKeys.content.blogPost(slug),
    queryFn: () => services.content.getBlogPost(slug),
    enabled: Boolean(slug),
  });
}

export function useChallengesQuery() {
  return useQuery({
    queryKey: QueryKeys.content.challenges(),
    queryFn: () => services.content.listChallenges(),
  });
}

export function useProductsQuery() {
  return useQuery({
    queryKey: QueryKeys.content.products(),
    queryFn: () => services.content.listProducts(),
  });
}

export function useTransferQuery(reference: string) {
  return useQuery({
    queryKey: QueryKeys.content.transfer(reference),
    queryFn: () => services.content.getTransfer(reference),
    enabled: Boolean(reference),
  });
}

export function useCheckoutPlanMutation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ planId, method }: { planId: string; method: 'tarjeta' | 'transferencia' }) =>
      services.content.checkoutPlan(planId, method),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.plans() });
      if (res.status === 'checkout' && res.checkoutUrl) {
        pushToast('Abriendo pasarela de Stripe…', 'info');
        Linking.openURL(res.checkoutUrl);
      } else if (res.status === 'transfer' && res.reference) {
        router.push(`/transfer/${encodeURIComponent(res.reference)}`);
      } else {
        pushToast('Membresía activada.');
      }
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No pudimos iniciar la suscripción.', 'danger'),
  });
}

export function useClaimChallengeMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (id: string) => services.content.claimChallenge(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.challenges() });
      queryClient.invalidateQueries({ queryKey: QueryKeys.profile.current() });
      pushToast(`Bono reclamado${res.bonusXp ? ` (+${res.bonusXp} XP)` : ''}.`);
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No pudimos reclamar el reto.', 'danger'),
  });
}

export function useCancelPlanMutation() {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: () => services.content.cancelPlan(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.plans() });
      pushToast('La membresía deja de renovarse al final del periodo.');
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos cancelar la renovación.', 'danger'),
  });
}

export function useDonateMutation() {
  const router = useRouter();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { name: string; email: string; monthlyCents: number; months: number; method: 'tarjeta' | 'transferencia' }) =>
      services.content.donate(input),
    onSuccess: (res) => {
      if (res.status === 'checkout' && res.checkoutUrl) {
        Linking.openURL(res.checkoutUrl);
        return;
      }
      if (res.status === 'transfer' && res.reference) {
        router.push(`/transfer/${encodeURIComponent(res.reference)}`);
        return;
      }
      pushToast('Donación registrada.');
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos registrar la donación.', 'danger'),
  });
}

export function useNewsletterMutation() {
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (email: string) => services.content.subscribeNewsletter(email),
    onSuccess: () => pushToast('Listo. Te avisaremos de las próximas notas.'),
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos guardar el correo.', 'danger'),
  });
}

export function useApplicationMutation() {
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (input: { email: string; fullName: string; fields: Record<string, string> }) => services.content.submitApplication(input),
    onSuccess: () => pushToast('Ficha enviada. El equipo la revisará.'),
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos enviar la ficha.', 'danger'),
  });
}

export function useUploadReceiptMutation(reference: string) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((state) => state.pushToast);
  return useMutation({
    mutationFn: (form: FormData) => services.content.uploadReceipt(reference, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QueryKeys.content.transfer(reference) });
      pushToast('Comprobante recibido. El acceso llega cuando confirmemos el depósito.');
    },
    onError: (error) => pushToast(error instanceof Error ? error.message : 'No pudimos subir el comprobante.', 'danger'),
  });
}

export function useCheckoutProductMutation() {
  const router = useRouter();
  const pushToast = useUiStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({ id, method }: { id: string; method: 'tarjeta' | 'transferencia' }) =>
      services.content.checkoutProduct(id, method),
    onSuccess: (res) => {
      if (res.status === 'checkout' && res.checkoutUrl) {
        pushToast('Abriendo Stripe…', 'info');
        Linking.openURL(res.checkoutUrl);
      } else if (res.status === 'transfer' && res.reference) {
        router.push(`/transfer/${encodeURIComponent(res.reference)}`);
      } else {
        pushToast('Recurso desbloqueado en tu cuenta.');
      }
    },
    onError: (err) => pushToast(err instanceof Error ? err.message : 'No pudimos procesar el recurso.', 'danger'),
  });
}
