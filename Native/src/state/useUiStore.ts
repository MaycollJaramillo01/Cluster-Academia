import { create } from 'zustand';
import type { CourseTopicId } from '@/core/models/CourseModel';

export type ToastTone = 'success' | 'info' | 'danger';

export interface ToastMessage {
  id: string;
  title: string;
  tone: ToastTone;
}

interface UiState {
  searchQuery: string;
  selectedTopic: CourseTopicId | '';
  priceFilter: 'gratis' | 'pago' | '';
  order: '' | 'precio-asc' | 'precio-desc' | 'nombre';
  duration: '' | 'corta' | 'larga';
  toasts: ToastMessage[];
  setSearchQuery: (query: string) => void;
  setSelectedTopic: (topic: CourseTopicId | '') => void;
  setPriceFilter: (price: 'gratis' | 'pago' | '') => void;
  setOrder: (order: '' | 'precio-asc' | 'precio-desc' | 'nombre') => void;
  setDuration: (duration: '' | 'corta' | 'larga') => void;
  resetCatalogFilters: () => void;
  pushToast: (title: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  searchQuery: '',
  selectedTopic: '',
  priceFilter: '',
  order: '',
  duration: '',
  toasts: [],
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedTopic: (selectedTopic) => set({ selectedTopic }),
  setPriceFilter: (priceFilter) => set({ priceFilter }),
  setOrder: (order) => set({ order }),
  setDuration: (duration) => set({ duration }),
  resetCatalogFilters: () => set({ searchQuery: '', selectedTopic: '', priceFilter: '', order: '', duration: '' }),
  pushToast: (title, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, title, tone }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) }));
    }, 3500);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),
}));
