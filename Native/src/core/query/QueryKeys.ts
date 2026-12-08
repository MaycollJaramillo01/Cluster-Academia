import type { CourseFilterParams } from '../services/AcademiaServices';

export class QueryKeys {
  static readonly courses = {
    all: ['courses'] as const,
    list: (filters: CourseFilterParams) => ['courses', 'list', filters] as const,
    mine: () => ['courses', 'mine'] as const,
    detail: (slug: string) => ['courses', 'detail', slug] as const,
    lesson: (courseSlug: string, lessonSlug: string) => ['courses', 'lesson', courseSlug, lessonSlug] as const,
  };

  static readonly profile = {
    current: () => ['profile', 'current'] as const,
  };

  static readonly certificates = {
    list: () => ['certificates', 'list'] as const,
    detail: (id: string) => ['certificates', 'detail', id] as const,
  };

  static readonly content = {
    receipts: () => ['content', 'receipts'] as const,
    receipt: (id: string) => ['content', 'receipts', id] as const,
    product: (id: string) => ['content', 'products', id] as const,
    plans: () => ['content', 'plans'] as const,
    blog: () => ['content', 'blog'] as const,
    blogPost: (slug: string) => ['content', 'blog', slug] as const,
    challenges: () => ['content', 'challenges'] as const,
    products: () => ['content', 'products'] as const,
    transfer: (reference: string) => ['content', 'transfer', reference] as const,
  };

  static readonly manage = {
    home: () => ['manage', 'home'] as const,
    course: (id: string) => ['manage', 'course', id] as const,
    assignments: (id: string) => ['manage', 'assignments', id] as const,
    reports: (id: string) => ['manage', 'reports', id] as const,
    community: (id: string) => ['manage', 'community', id] as const,
    coupons: () => ['manage', 'coupons'] as const,
    transfers: () => ['manage', 'transfers'] as const,
    people: () => ['manage', 'people'] as const,
    blog: () => ['manage', 'blog'] as const,
    challenges: () => ['manage', 'challenges'] as const,
    plans: () => ['manage', 'plans'] as const,
    sales: () => ['manage', 'sales'] as const,
    payouts: () => ['manage', 'payouts'] as const,
    analytics: (filter: string) => ['manage', 'analytics', filter] as const,
    clients: () => ['manage', 'clients'] as const,
    donations: () => ['manage', 'donations'] as const,
    applications: () => ['manage', 'applications'] as const,
    products: () => ['manage', 'products'] as const,
  };

  static readonly teacher = {
    dashboard: () => ['teacher', 'dashboard'] as const,
    course: (id: string) => ['teacher', 'course', id] as const,
    lesson: (courseId: string, lessonId: string) => ['teacher', 'lesson', courseId, lessonId] as const,
  };
}
