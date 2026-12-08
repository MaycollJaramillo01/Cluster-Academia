import type { ApiClient } from '../api/ApiClient';

export type ManageHome = {
  role: string;
  areas: { content: boolean; finance: boolean; courses: boolean; publish: boolean };
  reviews: { id: string; title: string; teacher: string; lessons: number; revision: boolean; requestedAt: string }[];
};

export type CoursePreview = {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverUrl: string;
  published: boolean;
  sections: { id: string; title: string }[];
  lessons: {
    id: string;
    title: string;
    content: string;
    videoUrl: string;
    sectionId: string | null;
    resources: { id: string; title: string; kind: string; url: string; content: string }[];
  }[];
};

export type AssignmentRow = {
  lessonId: string;
  lessonTitle: string;
  personId: string;
  studentName: string;
  studentEmail: string;
  response: string;
  status: string;
  feedback: string;
  submittedAt: string;
  attempt: number;
};

export class ManageService {
  constructor(private readonly api: ApiClient) {}

  home() {
    return this.api.get<ManageHome>('/api/academia/v1/manage');
  }

  preview(courseId: string) {
    return this.api.get<CoursePreview>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}`);
  }

  operate(courseId: string, body: Record<string, unknown>) {
    return this.api.post<{ ok: boolean }>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}`, body);
  }

  upload(courseId: string, form: FormData) {
    return this.api.upload<{ ok: boolean }>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}`, form);
  }

  assignments(courseId: string) {
    return this.api.get<AssignmentRow[]>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/assignments`);
  }

  grade(courseId: string, body: { lessonId: string; studentId: string; attempt: number; decision: 'approve' | 'changes'; feedback: string }) {
    return this.api.post(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/assignments`, body);
  }

  reports(courseId: string) {
    return this.api.get<{
      lessons: { id: string; title: string; section: string; started: number; finished: number; stalled: number; attempts: number; passed: number; average: number | null }[];
      students: { name: string; enrolled: string; lessons: number; completed: number; lastCompletion: string }[];
    }>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/reports`);
  }

  community(courseId: string) {
    return this.api.get<{
      questions: { id: string; question: string; answer: string; lessonTitle: string; studentName: string }[];
      reviews: { personId: string; rating: number; body: string; status: string; version: string; studentName: string }[];
    }>(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/community`);
  }

  answer(courseId: string, questionId: string, answer: string) {
    return this.api.post(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/community`, { action: 'answer', questionId, answer });
  }

  moderate(courseId: string, studentId: string, status: 'publicada' | 'oculta', version: string) {
    return this.api.post(`/api/academia/v1/manage/courses/${encodeURIComponent(courseId)}/community`, { action: 'review', studentId, status, version });
  }

  review(body: { id: string; action: 'publish' | 'draft' | 'return'; feedback?: string }) {
    return this.api.post('/api/academia/v1/manage/reviews', body);
  }

  coupons() {
    return this.api.get<{ code: string; percent: number; amountCents: number; courseTitle: string; uses: number; maxUses: number | null; active: boolean }[]>('/api/academia/v1/manage/coupons');
  }

  saveCoupon(body: { code: string; percent: number; amountCents: number; courseId?: string; maxUses?: number | null; expiresAt?: string; active?: boolean }) {
    return this.api.post('/api/academia/v1/manage/coupons', body);
  }

  transfers() {
    return this.api.get<{ id: string; reference: string; description: string; buyerName: string; amountCents: number; status: string; bankRef: string }[]>('/api/academia/v1/manage/transfers');
  }

  decideTransfer(body: { id: string; decision: 'approve' | 'reject'; bankRef?: string; note?: string }) {
    return this.api.post('/api/academia/v1/manage/transfers', body);
  }

  people() {
    return this.api.get<{ id: string; name: string; email: string; role: string; active: boolean }[]>('/api/academia/v1/manage/people');
  }

  updatePerson(body: { id: string; role?: string; active?: boolean; courseId?: string }) {
    return this.api.patch('/api/academia/v1/manage/people', body);
  }

  posts() {
    return this.api.get<{ id: string; title: string; status: string; excerpt: string }[]>('/api/academia/v1/manage/blog');
  }

  savePost(body: { id?: string; title: string; excerpt?: string; body?: string; published?: boolean }) {
    return this.api.post('/api/academia/v1/manage/blog', body);
  }

  challenges() {
    return this.api.get<{ id: string; title: string; kind: string; target: number; bonusXp: number; active: boolean }[]>('/api/academia/v1/manage/challenges');
  }

  saveChallenge(body: { id?: string; title: string; description?: string; kind?: string; target?: number; courseId?: string; bonusXp?: number; active?: boolean }) {
    return this.api.post('/api/academia/v1/manage/challenges', body);
  }

  plans() {
    return this.api.get<{ id: string; name: string; level: number; priceCents: number; benefits: string; active: boolean }[]>('/api/academia/v1/manage/plans');
  }

  savePlan(body: { id: string; name: string; priceCents: number; benefits: string; active: boolean }) {
    return this.api.patch('/api/academia/v1/manage/plans', body);
  }

  sales(page = 1) {
    return this.api.get<SalesDesk>(`/api/academia/v1/manage/sales?page=${page}`);
  }

  recordSale(body: Record<string, unknown>) {
    return this.api.post('/api/academia/v1/manage/sales', body);
  }

  payouts() {
    return this.api.get<PayoutDesk>('/api/academia/v1/manage/payouts');
  }

  payout(body: Record<string, unknown>) {
    return this.api.post('/api/academia/v1/manage/payouts', body);
  }

  analytics(query: { from?: string; to?: string; course?: string }) {
    const params = new URLSearchParams();
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    if (query.course) params.set('course', query.course);
    return this.api.get<AnalyticsDesk>(`/api/academia/v1/manage/analytics?${params.toString()}`);
  }

  clients() {
    return this.api.get<{ id: string; name: string; email: string; purchases: number; spent: number }[]>('/api/academia/v1/manage/clients');
  }

  donations() {
    return this.api.get<{ id: string; payer_name: string; payer_email: string; monthly_cents: number; months: number; total_cents: number; status: string }[]>('/api/academia/v1/manage/donations');
  }

  applications() {
    return this.api.get<ApplicationRow[]>('/api/academia/v1/manage/applications');
  }

  reviewApplication(body: { id: string; status: string; notes?: string }) {
    return this.api.post('/api/academia/v1/manage/applications', body);
  }

  products() {
    return this.api.get<ManagedProduct[]>('/api/academia/v1/manage/products');
  }

  reviewProduct(body: { id: string; status: string; reason?: string }) {
    return this.api.post('/api/academia/v1/manage/products', body);
  }

  uploadProduct(form: FormData) {
    return this.api.upload('/api/academia/v1/manage/products', form);
  }
}

export type SalesDesk = {
  page: number;
  hasNext: boolean;
  sales: { id: string; kind: string; amount_cents: number; fee_cents: number; seller_cents: number; buyer_name: string; seller_name: string; item_title: string; refunded_at: string }[];
  courses: { id: string; title: string }[];
  products: { id: string; title: string }[];
  plans: { id: string; name: string }[];
};

export type PayoutDesk = {
  paypal: boolean;
  commissionPercent: number;
  bankDetails: string;
  period: string;
  payouts: { id: string; period_ym: string; amount_cents: number; status: string; name: string; paypal_email: string; notes: string; paypal_batch_id: string }[];
  contracts: { id: string; name: string; email: string; kind: string; percent: number | null; fee_cents: number; refund: string }[];
};

export type AnalyticsDesk = {
  filter: { from: string; to: string; courseId: string };
  courses: { id: string; title: string }[];
  revenue: number;
  fees: number;
  orders: number;
  sales: number;
  aov: number;
  refunds: { count: number; cents: number };
  conversion: number | null;
  purchases: number;
  checkouts: number;
  bumps: number;
  activeStudents: number;
  completion: number | null;
  finished: number;
  started: number;
  activation: number | null;
  mrr: number;
  newSubscriptions: number;
};

export type ApplicationRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: string;
  notes: string;
  createdAt: string;
  details: string;
};

export type ManagedProduct = {
  id: string;
  title: string;
  priceCents: number;
  status: string;
  reason: string;
  creator: string;
  hasFile: boolean;
};
