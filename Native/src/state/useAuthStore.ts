import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PersonDTO } from '@/core/models/CourseModel';
import { services } from '@/core/services/ServiceRegistry';

interface AuthState {
  token: string | null;
  person: PersonDTO | null;
  hydrated: boolean;
  setSession: (token: string, person: PersonDTO) => void;
  updatePerson: (person: PersonDTO) => void;
  logout: () => void;
  setHydrated: (hydrated: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      person: null,
      hydrated: false,
      setSession: (token, person) => set({ token, person }),
      updatePerson: (person) => set({ person }),
      logout: () => set({ token: null, person: null }),
      setHydrated: (hydrated) => set({ hydrated }),
    }),
    {
      name: 'auth-session',
      storage: createJSONStorage(() => services.storage),
      partialize: (state) => ({ token: state.token, person: state.person }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

services.api.setTokenGetter(() => useAuthStore.getState().token);
