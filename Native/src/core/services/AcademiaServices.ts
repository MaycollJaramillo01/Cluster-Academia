import { Platform } from 'react-native';
import { BaseService } from './BaseService';
import { DEMO_CERTIFICATES, DEMO_COURSES, DEMO_PERSON } from './demoData';
import {
  CourseModel,
  LessonModel,
  type BlogPostDTO,
  type CertificateDTO,
  type ChallengeDTO,
  type CourseDTO,
  type CourseTopicId,
  type EnrollResultDTO,
  type LessonQuestionDTO,
  type PersonDTO,
  type PlansResponseDTO,
  type EditorCourseDTO,
  type EditorLessonDetailDTO,
  type ProductDTO,
  type ReceiptDetailDTO,
  type ReceiptDTO,
  type TeacherCourseDTO,
  type TeacherDashboardDTO,
  type TransferDTO,
} from '../models/CourseModel';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface CourseFilterParams {
  q?: string;
  topic?: CourseTopicId | '';
  price?: 'gratis' | 'pago' | '';
  order?: '' | 'precio-asc' | 'precio-desc' | 'nombre';
  duration?: '' | 'corta' | 'larga';
}

export class CourseService extends BaseService {
  private localCourses: CourseDTO[] = deepClone(DEMO_COURSES);
  private localNotes: Record<string, string> = {
    'l-1': 'Revisar límites de tarjeta en BAC antes de activar la primera campaña.',
  };
  private localQuestions: Record<string, LessonQuestionDTO[]> = {
    'l-1': [
      {
        id: 'q-demo-1',
        authorName: 'María López',
        body: '¿Conviene crear la cuenta publicitaria en Lempiras o en dólares?',
        answer: 'En Lempiras (HNL) para evitar el 3–5% de comisión bancaria por cambio de divisa.',
        createdAt: '2026-11-26',
      },
    ],
  };

  async listCourses(filters: CourseFilterParams = {}): Promise<CourseModel[]> {
    const dtos = await this.withFallback(
      () => {
        const params = new URLSearchParams();
        if (filters.q) params.set('q', filters.q);
        if (filters.topic) params.set('categoria', filters.topic);
        if (filters.price) params.set('tipo', filters.price);
        if (filters.order) params.set('orden', filters.order);
        if (filters.duration) params.set('duracion', filters.duration);
        const suffix = params.toString() ? `?${params.toString()}` : '';
        return this.api.get<CourseDTO[]>(`/api/academia/v1/courses${suffix}`);
      },
      () => {
        const q = (filters.q || '').trim().toLowerCase();
        return this.localCourses.filter((course) => {
          if (filters.topic && course.topicId !== filters.topic) return false;
          if (filters.price === 'gratis' && course.priceCents > 0) return false;
          if (filters.price === 'pago' && course.priceCents <= 0) return false;
          if (q) {
            const haystack = `${course.title} ${course.description} ${course.teacherName} ${course.topicLabel}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
      },
    );
    return dtos.map((dto) => new CourseModel(dto));
  }

  async listMyCourses(): Promise<CourseModel[]> {
    const dtos = await this.withFallback(
      () => this.api.get<CourseDTO[]>('/api/academia/v1/my-courses'),
      () => this.localCourses.filter((course) => course.enrolled),
    );
    return dtos.map((dto) => new CourseModel(dto));
  }

  async getCourseBySlug(slug: string): Promise<CourseModel | null> {
    const dto = await this.withFallback(
      () => this.api.get<CourseDTO>(`/api/academia/v1/courses/${encodeURIComponent(slug)}`),
      () => this.localCourses.find((course) => course.slug === slug) ?? null,
    );
    return dto ? new CourseModel(dto) : null;
  }

  async getLesson(
    courseSlug: string,
    lessonSlug: string,
  ): Promise<{ course: CourseModel; lesson: LessonModel; note: string; noteVersion: string; questions: LessonQuestionDTO[] } | null> {
    const course = await this.getCourseBySlug(courseSlug);
    if (!course) return null;
    const lessonDto =
      course.data.lessons?.find((item) => item.slug === lessonSlug) ?? course.data.lessons?.[0];
    if (!lessonDto) return null;
    return {
      course,
      lesson: new LessonModel(lessonDto),
      note: lessonDto.note ?? this.localNotes[lessonDto.id] ?? '',
      noteVersion: lessonDto.noteVersion || '',
      questions: lessonDto.questions ?? this.localQuestions[lessonDto.id] ?? [],
    };
  }

  async enrollCourse(
    slug: string,
    method: 'tarjeta' | 'transferencia' = 'tarjeta',
    coupon?: string,
    bump = false,
  ): Promise<EnrollResultDTO> {
    return this.withFallback(
      () =>
        this.api.post<EnrollResultDTO>(`/api/academia/v1/courses/${encodeURIComponent(slug)}/enroll`, {
          method,
          client: Platform.OS === 'web' ? 'web' : 'app',
          ...(coupon ? { coupon } : {}),
          ...(bump ? { bump: true } : {}),
        }),
      () => {
        const course = this.localCourses.find((item) => item.slug === slug);
        if (!course) throw new Error('Curso no encontrado');
        if (method === 'transferencia' && course.priceCents > 0) {
          return { status: 'transfer', reference: 'CL-DEMO2026' };
        }
        course.enrolled = true;
        return { status: 'enrolled', slug: course.slug };
      },
    );
  }

  async completeLesson(courseSlug: string, lessonId: string): Promise<void> {
    await this.withFallback(
      () => this.api.post(`/api/academia/v1/lessons/${encodeURIComponent(lessonId)}/complete`),
      () => {
        const course = this.localCourses.find((item) => item.slug === courseSlug);
        const lesson = course?.lessons?.find((item) => item.id === lessonId);
        if (course && lesson && !lesson.completed) {
          lesson.completed = true;
          course.completedLessons = Math.min(course.lessonCount, course.completedLessons + 1);
        }
      },
    );
  }

  async saveLessonNote(lessonId: string, body: string, version = ''): Promise<{ body: string; version: string }> {
    return this.withFallback(
      () => this.api.patch<{ body: string; version: string }>(`/api/academia/v1/lessons/${encodeURIComponent(lessonId)}/note`, { body, version }),
      () => {
        this.localNotes[lessonId] = body.trim();
        return { body: this.localNotes[lessonId], version: 'demo' };
      },
    );
  }

  async submitAssignment(lessonId: string, response: string, attempt: number): Promise<{ status: string; attempt: number }> {
    return this.api.post(`/api/academia/v1/lessons/${encodeURIComponent(lessonId)}/assignment`, { response, attempt });
  }

  async postReview(slug: string, rating: number, body: string): Promise<{ status: string }> {
    return this.api.post(`/api/academia/v1/courses/${encodeURIComponent(slug)}/reviews`, { rating, body });
  }

  async buyUpsell(slug: string, method: 'tarjeta' | 'transferencia'): Promise<EnrollResultDTO> {
    return this.api.post(`/api/academia/v1/courses/${encodeURIComponent(slug)}/upsell`, { accept: true, method, client: Platform.OS === 'web' ? 'web' : 'app' });
  }

  async submitMission(lessonId: string, answers: string[]): Promise<{ passed: boolean; correct: number; total: number }> {
    return this.withFallback(
      () =>
        this.api.post<{ passed: boolean; correct: number; total: number }>(
          `/api/academia/v1/lessons/${encodeURIComponent(lessonId)}/mission`,
          { answers },
        ),
      () => ({ passed: true, correct: answers.length, total: answers.length }),
    );
  }

  async postLessonQuestion(lessonId: string, body: string): Promise<LessonQuestionDTO> {
    return this.withFallback(
      () =>
        this.api.post<LessonQuestionDTO>(`/api/academia/v1/lessons/${encodeURIComponent(lessonId)}/questions`, {
          body,
        }),
      () => {
        const item: LessonQuestionDTO = {
          id: `q-${Date.now()}`,
          authorName: DEMO_PERSON.name,
          body: body.trim(),
          answer: '',
          createdAt: new Date().toISOString().slice(0, 10),
        };
        this.localQuestions[lessonId] = [item, ...(this.localQuestions[lessonId] || [])];
        return item;
      },
    );
  }
}

export class AuthService extends BaseService {
  async requestCode(input: {
    email: string;
    register: boolean;
    name?: string;
    phone?: string;
    consentEmail?: boolean;
    consentWhatsapp?: boolean;
  }): Promise<{ loginId: string; devCode?: string }> {
    return this.withFallback(
      () => this.api.post<{ loginId: string; devCode?: string }>('/api/academia/v1/auth/start', input),
      () => ({ loginId: `demo-${Date.now()}`, devCode: '123456' }),
    );
  }

  async verifyCode(input: { loginId: string; code: string; email: string; name?: string }): Promise<{ token: string; person: PersonDTO }> {
    return this.withFallback(
      () => this.api.post<{ token: string; person: PersonDTO }>('/api/academia/v1/auth/verify', input),
      () => {
        if (!/^\d{6}$/.test(input.code.trim())) {
          throw new Error('Escribe un código válido de 6 dígitos.');
        }
        return {
          token: `demo-token-${Date.now()}`,
          person: {
            ...DEMO_PERSON,
            email: input.email.trim().toLowerCase(),
            name: input.name?.trim() || DEMO_PERSON.name,
          },
        };
      },
    );
  }

  async signInWithSso(input: { provider: 'google' | 'apple'; idToken?: string; accessToken?: string; name?: string }): Promise<{ token: string; person: PersonDTO }> {
    if (!this.api.isConfigured) throw new Error('Falta la dirección del servidor.');
    return this.api.post('/api/academia/v1/auth/sso', input);
  }

  async redeemLink(token: string): Promise<{ token: string; person: PersonDTO }> {
    return this.api.post('/api/academia/v1/auth/link', { token });
  }
}

export class ProfileService extends BaseService {
  private localPerson: PersonDTO = deepClone(DEMO_PERSON);

  async getProfile(): Promise<PersonDTO> {
    return this.withFallback(
      () => this.api.get<PersonDTO>('/api/academia/v1/profile'),
      () => ({ ...this.localPerson }),
    );
  }

  async uploadPhoto(form: FormData): Promise<PersonDTO> {
    return this.api.upload<PersonDTO>('/api/academia/v1/profile/photo', form);
  }

  async deleteAccount(): Promise<{ ok: true }> {
    if (!this.api.isConfigured) throw new Error('Falta la dirección del servidor.');
    return this.api.delete('/api/academia/v1/account');
  }

  async updateProfile(patch: Partial<PersonDTO>): Promise<PersonDTO> {
    return this.withFallback(
      () => this.api.patch<PersonDTO>('/api/academia/v1/profile', patch),
      () => {
        this.localPerson = { ...this.localPerson, ...patch };
        return { ...this.localPerson };
      },
    );
  }
}

export class CertificateService extends BaseService {
  private localCertificates: CertificateDTO[] = deepClone(DEMO_CERTIFICATES);

  async listCertificates(): Promise<CertificateDTO[]> {
    return this.withFallback(
      () => this.api.get<CertificateDTO[]>('/api/academia/v1/certificates'),
      () => [...this.localCertificates],
    );
  }

  async getCertificate(id: string): Promise<CertificateDTO | null> {
    return this.withFallback(
      () => this.api.get<CertificateDTO>(`/api/academia/v1/certificates/${encodeURIComponent(id)}`),
      () => this.localCertificates.find((item) => item.id === id) ?? null,
    );
  }

  async issueCertificate(slug: string): Promise<{ id: string }> {
    return this.withFallback(
      () => this.api.post<{ id: string }>('/api/academia/v1/certificates/issue', { slug }),
      () => {
        const id = `CLUST-HN-2026-${Math.floor(1000 + Math.random() * 9000)}`;
        this.localCertificates.unshift({
          id,
          courseTitle: slug,
          studentName: DEMO_PERSON.name,
          completedAt: new Date().toISOString().slice(0, 10),
          issuedAt: new Date().toISOString().slice(0, 10),
          lessonCount: 6,
          shared: true,
          shareCode: `clust-hn-${id.slice(-4)}`,
        });
        return { id };
      },
    );
  }

  async toggleSharing(id: string, shared: boolean): Promise<CertificateDTO> {
    return this.withFallback(
      () => this.api.patch<CertificateDTO>(`/api/academia/v1/certificates/${encodeURIComponent(id)}/sharing`, { shared }),
      () => {
        const cert = this.localCertificates.find((item) => item.id === id);
        if (!cert) throw new Error('Constancia no encontrada');
        cert.shared = shared;
        cert.shareCode = shared ? cert.shareCode || `clust-hn-${id.slice(-4).toLowerCase()}` : null;
        return { ...cert };
      },
    );
  }

  async verifyCertificate(code: string): Promise<CertificateDTO | null> {
    return this.withFallback(
      () => this.api.get<CertificateDTO>(`/api/academia/v1/certificates/verify/${encodeURIComponent(code)}`),
      () => this.localCertificates.find((item) => item.shareCode === code) ?? null,
    );
  }
}

export class ContentService extends BaseService {
  async listReceipts(): Promise<ReceiptDTO[]> {
    return this.withFallback(
      () => this.api.get<ReceiptDTO[]>('/api/academia/v1/receipts'),
      () => [
        {
          id: 'rcpt-demo-1',
          number: 'CL-2026-0041',
          concept: 'Inteligencia Artificial aplicada a PyMEs',
          method: 'Transferencia bancaria',
          amountCents: 65000,
          createdAt: '2026-11-20',
          refundedAt: null,
        },
      ],
    );
  }

  async getReceipt(id: string): Promise<ReceiptDetailDTO | null> {
    return this.withFallback(
      () => this.api.get<ReceiptDetailDTO>(`/api/academia/v1/receipts/${encodeURIComponent(id)}`),
      () =>
        id === 'rcpt-demo-1'
          ? {
              id,
              number: 'CL-2026-0041',
              concept: 'Inteligencia Artificial aplicada a PyMEs',
              kind: 'curso',
              method: 'Transferencia bancaria',
              amountCents: 65000,
              createdAt: '2026-11-20',
              refundedAt: null,
              refundReason: '',
              buyerName: 'Ana Estudiante',
              buyerEmail: 'ana@example.com',
            }
          : null,
    );
  }

  async getPlans(): Promise<PlansResponseDTO> {
    return this.withFallback(
      () => this.api.get<PlansResponseDTO>('/api/academia/v1/plans'),
      () => ({
        current: null,
        plans: [
          {
            id: 'plan-esencial',
            name: 'Esencial',
            level: 1,
            priceCents: 49000,
            benefits: ['Acceso a cursos base de marketing', 'Materiales descargables', 'Constancias verificables QR'],
          },
          {
            id: 'plan-pro',
            name: 'Pro',
            level: 2,
            priceCents: 89000,
            benefits: ['Todos los cursos de marketing, diseño y ventas', 'Plantillas editables', 'Soporte por WhatsApp'],
          },
          {
            id: 'plan-premium',
            name: 'Premium',
            level: 3,
            priceCents: 139000,
            benefits: ['Acceso completo a todo el catálogo e IA', 'Revisión prioritaria de tareas', 'Nuevos lanzamientos incluidos'],
          },
        ],
      }),
    );
  }

  async listBlogPosts(): Promise<BlogPostDTO[]> {
    return this.withFallback(
      () => this.api.get<BlogPostDTO[]>('/api/academia/v1/blog'),
      () => [
        {
          id: 'post-1',
          slug: 'como-evitar-comision-fx-meta-ads',
          title: 'Cómo evitar el 3–5% de comisión bancaria al pagar Meta Ads en Honduras',
          excerpt: 'Configura tu cuenta publicitaria en Lempiras (HNL) paso a paso y ahorra desde tu primera campaña.',
          body: 'Cuando creas una cuenta publicitaria en dólares desde Honduras, la mayoría de los bancos aplican un cargo por conversión internacional.\n\nAl configurar la divisa en Lempiras (HNL) desde el inicio, tu presupuesto rinde más y tu facturación local es mucho más clara.',
          authorName: 'Valeria Soto',
          publishedAt: '2026-11-25',
          coverUrl: '',
        },
      ],
    );
  }

  async getBlogPost(slug: string): Promise<BlogPostDTO | null> {
    return this.withFallback(
      () => this.api.get<BlogPostDTO>(`/api/academia/v1/blog/${encodeURIComponent(slug)}`),
      async () => {
        const list = await this.listBlogPosts();
        return list.find((item) => item.slug === slug) ?? null;
      },
    );
  }

  async listChallenges(): Promise<ChallengeDTO[]> {
    return this.withFallback(
      () => this.api.get<ChallengeDTO[]>('/api/academia/v1/challenges'),
      () => [
        {
          id: 'ch-1',
          title: 'Completa 3 clases esta semana',
          description: 'Mantén tu racha de aprendizaje y gana experiencia adicional.',
          kind: 'curso',
          bonusXp: 100,
          endsAt: '2026-12-31',
          courseTitle: 'Meta Ads para negocios locales',
          claimed: false,
          value: 2,
          goal: 3,
          met: false,
        },
      ],
    );
  }

  async listProducts(): Promise<ProductDTO[]> {
    return this.withFallback(
      () => this.api.get<ProductDTO[]>('/api/academia/v1/products'),
      () => [
        {
          id: 'prod-1',
          title: 'Kit de plantillas Meta Ads + WhatsApp',
          description: 'Calculadora de presupuesto en Lempiras, guiones de cierre y checklist de campañas.',
          priceCents: 25000,
          creatorName: 'Cluster Academia',
          coverUrl: '',
        },
      ],
    );
  }

  async getProduct(id: string): Promise<ProductDTO | null> {
    return this.withFallback(
      () => this.api.get<ProductDTO>(`/api/academia/v1/products/${encodeURIComponent(id)}`),
      async () => (await this.listProducts()).find((item) => item.id === id) ?? null,
    );
  }

  async getTransfer(reference: string): Promise<TransferDTO> {
    return this.withFallback(
      () => this.api.get<TransferDTO>(`/api/academia/v1/transfers/${encodeURIComponent(reference)}`),
      () => ({
        reference,
        status: 'pendiente',
        description: 'Curso práctico en Cluster Academia',
        amountCents: 50000,
        expiresAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString().slice(0, 10),
        receiptUploaded: false,
        bankDetails: 'BAC Credomatic Honduras · Cuenta Cheques HNL\nTitular: Cluster Marketing S. de R.L.\nEnvía tu comprobante con la referencia en el concepto.',
      }),
    );
  }

  async checkoutPlan(planId: string, method: 'tarjeta' | 'transferencia' = 'tarjeta'): Promise<EnrollResultDTO> {
    return this.withFallback(
      () => this.api.post<EnrollResultDTO>('/api/academia/v1/plans/checkout', { planId, method, client: Platform.OS === 'web' ? 'web' : 'app' }),
      () =>
        method === 'transferencia'
          ? { status: 'transfer', reference: 'CL-PLAN2026' }
          : { status: 'enrolled' },
    );
  }

  async claimChallenge(id: string): Promise<{ ok: boolean; bonusXp?: number }> {
    return this.withFallback(
      () => this.api.post<{ ok: boolean; bonusXp?: number }>(`/api/academia/v1/challenges/${encodeURIComponent(id)}/claim`),
      () => ({ ok: true, bonusXp: 100 }),
    );
  }

  async uploadReceipt(reference: string, form: FormData): Promise<{ receiptUploaded: boolean }> {
    return this.api.upload(`/api/academia/v1/transfers/${encodeURIComponent(reference)}`, form);
  }

  async donate(input: { name: string; email: string; monthlyCents: number; months: number; method: 'tarjeta' | 'transferencia' }): Promise<EnrollResultDTO> {
    return this.api.post('/api/academia/v1/donations/checkout', { ...input, client: Platform.OS === 'web' ? 'web' : 'app' });
  }

  async subscribeNewsletter(email: string): Promise<{ status: string }> {
    return this.api.post('/api/academia/v1/newsletter', { email });
  }

  async submitApplication(input: { email: string; fullName: string; fields: Record<string, string> }): Promise<{ status: string }> {
    return this.api.post('/api/academia/v1/applications', input);
  }

  async cancelPlan(): Promise<{ status: string }> {
    return this.api.post('/api/academia/v1/plans/cancel');
  }

  async checkoutProduct(id: string, method: 'tarjeta' | 'transferencia' = 'tarjeta'): Promise<EnrollResultDTO> {
    return this.withFallback(
      () => this.api.post<EnrollResultDTO>(`/api/academia/v1/products/${encodeURIComponent(id)}/checkout`, { method, client: Platform.OS === 'web' ? 'web' : 'app' }),
      () =>
        method === 'transferencia'
          ? { status: 'transfer', reference: 'CL-PROD2026' }
          : { status: 'enrolled' },
    );
  }
}

export class TeacherService extends BaseService {
  private localCourses: TeacherCourseDTO[] = [
    {
      id: 'course-meta-ads-locales',
      slug: 'meta-ads-negocios-locales',
      title: 'Meta Ads para negocios locales',
      priceCents: 0,
      published: true,
      reviewRequestedAt: null,
      reviewFeedback: null,
      lessonCount: 6,
      students: [
        { name: 'Andrea Guillén', enrolledAt: '2026-11-22', done: 5, lessons: 6, xp: 240 },
        { name: 'Marco Rivera', enrolledAt: '2026-11-25', done: 2, lessons: 6, xp: 100 },
      ],
    },
    {
      id: 'course-borrador-1',
      slug: 'whatsapp-ventas-avanzado',
      title: 'Cierre de ventas por WhatsApp Business',
      priceCents: 55000,
      published: false,
      reviewRequestedAt: null,
      reviewFeedback: null,
      lessonCount: 4,
      students: [],
    },
  ];

  async getDashboard(): Promise<TeacherDashboardDTO> {
    return this.withFallback(
      () => this.api.get<TeacherDashboardDTO>('/api/academia/v1/teacher/dashboard'),
      () => ({
        stats: {
          totalCourses: this.localCourses.length,
          publishedCourses: this.localCourses.filter((c) => c.published).length,
          totalStudents: this.localCourses.reduce((sum, c) => sum + c.students.length, 0),
          earnedCents: 3845000,
        },
        courses: [...this.localCourses],
        sales: [
          {
            createdAt: '2026-11-29',
            courseTitle: 'Meta Ads para negocios locales',
            amountCents: 65000,
            sellerCents: 52000,
            refundedAt: null,
          },
          {
            createdAt: '2026-11-26',
            courseTitle: 'Diseño visual con Figma',
            amountCents: 50000,
            sellerCents: 40000,
            refundedAt: null,
          },
        ],
        payouts: [
          { periodYm: '2026-11', amountCents: 1850000, status: 'pendiente' },
          { periodYm: '2026-10', amountCents: 1995000, status: 'transferida' },
        ],
      }),
    );
  }

  async createCourse(input: { title: string; description?: string; priceHnl?: number }): Promise<{ id: string; slug: string }> {
    return this.withFallback(
      () => this.api.post<{ id: string; slug: string }>('/api/academia/v1/teacher/courses', input),
      () => {
        const id = `course-${Date.now()}`;
        const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        this.localCourses.unshift({
          id,
          slug,
          title: input.title,
          priceCents: Math.round((input.priceHnl || 0) * 100),
          published: false,
          reviewRequestedAt: null,
          reviewFeedback: null,
          lessonCount: 0,
          students: [],
        });
        return { id, slug };
      },
    );
  }

  private localEditors = new Map<string, EditorCourseDTO>();
  private localLessons = new Map<string, EditorLessonDetailDTO>();

  private demoCourse(id: string): EditorCourseDTO {
    const saved = this.localEditors.get(id);
    if (saved) return saved;
    const course = this.localCourses.find((item) => item.id === id);
    const draft: EditorCourseDTO = {
      id,
      slug: course?.slug || id,
      title: course?.title || 'Curso sin título',
      description: 'Borrador local para revisar el editor sin conexión.',
      priceCents: course?.priceCents || 0,
      published: Boolean(course?.published),
      coverUrl: '',
      learningOutcomes: '',
      audience: '',
      prerequisites: '',
      reviewRequestedAt: course?.reviewRequestedAt || null,
      reviewFeedback: course?.reviewFeedback || '',
      sections: [
        {
          id: `${id}-sec-1`,
          title: 'Módulo 1',
          sortOrder: 1,
          lessons: [],
        },
      ],
      looseLessons: [],
    };
    this.localEditors.set(id, draft);
    return draft;
  }

  async getCourseEditor(id: string): Promise<EditorCourseDTO> {
    return this.withFallback(
      () => this.api.get<EditorCourseDTO>(`/api/academia/v1/teacher/courses/${encodeURIComponent(id)}`),
      () => this.demoCourse(id),
    );
  }

  async saveCoursePresentation(
    id: string,
    input: { title: string; description: string; learningOutcomes: string; audience: string; prerequisites: string },
  ): Promise<EditorCourseDTO> {
    return this.withFallback(
      () => this.api.patch<EditorCourseDTO>(`/api/academia/v1/teacher/courses/${encodeURIComponent(id)}`, input),
      () => {
        const course = { ...this.demoCourse(id), ...input };
        this.localEditors.set(id, course);
        const listed = this.localCourses.find((item) => item.id === id);
        if (listed) listed.title = input.title;
        return course;
      },
    );
  }

  async addSection(id: string, title: string): Promise<EditorCourseDTO> {
    return this.withFallback(
      () => this.api.post<EditorCourseDTO>(`/api/academia/v1/teacher/courses/${encodeURIComponent(id)}/sections`, { title }),
      () => {
        const course = this.demoCourse(id);
        course.sections.push({ id: `${id}-sec-${Date.now()}`, title, sortOrder: course.sections.length + 1, lessons: [] });
        return course;
      },
    );
  }

  async renameSection(id: string, sectionId: string, title: string): Promise<EditorCourseDTO> {
    return this.withFallback(
      () =>
        this.api.patch<EditorCourseDTO>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(id)}/sections/${encodeURIComponent(sectionId)}`,
          { title },
        ),
      () => {
        const course = this.demoCourse(id);
        const section = course.sections.find((item) => item.id === sectionId);
        if (section) section.title = title;
        return course;
      },
    );
  }

  async removeSection(id: string, sectionId: string): Promise<EditorCourseDTO> {
    return this.withFallback(
      () =>
        this.api.delete<EditorCourseDTO>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(id)}/sections/${encodeURIComponent(sectionId)}`,
        ),
      () => {
        const course = this.demoCourse(id);
        course.sections = course.sections.filter((item) => item.id !== sectionId);
        return course;
      },
    );
  }

  async addLesson(id: string, sectionId: string, title: string): Promise<{ id: string; course: EditorCourseDTO }> {
    return this.withFallback(
      () =>
        this.api.post<{ id: string; course: EditorCourseDTO }>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(id)}/lessons`,
          { sectionId, title },
        ),
      () => {
        const course = this.demoCourse(id);
        const lessonId = `${id}-lesson-${Date.now()}`;
        const section = course.sections.find((item) => item.id === sectionId);
        section?.lessons.push({ id: lessonId, title, slug: lessonId, durationMin: null, previewPublic: false, hasMission: false });
        this.localLessons.set(lessonId, {
          id: lessonId,
          title,
          content: '',
          videoUrl: '',
          durationMin: null,
          mission: '',
          previewPublic: false,
          sectionId,
          locked: false,
        });
        return { id: lessonId, course };
      },
    );
  }

  async getLesson(courseId: string, lessonId: string): Promise<EditorLessonDetailDTO> {
    return this.withFallback(
      () =>
        this.api.get<EditorLessonDetailDTO>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
        ),
      () => {
        const saved = this.localLessons.get(lessonId);
        if (saved) return saved;
        const course = this.demoCourse(courseId);
        const lesson = course.sections.flatMap((section) => section.lessons).find((item) => item.id === lessonId);
        return {
          id: lessonId,
          title: lesson?.title || 'Clase',
          content: '',
          videoUrl: '',
          durationMin: lesson?.durationMin ?? null,
          mission: '',
          previewPublic: Boolean(lesson?.previewPublic),
          sectionId: course.sections.find((section) => section.lessons.some((item) => item.id === lessonId))?.id || '',
          locked: false,
        };
      },
    );
  }

  async saveLesson(
    courseId: string,
    lessonId: string,
    input: Omit<EditorLessonDetailDTO, 'id' | 'locked'>,
  ): Promise<EditorLessonDetailDTO> {
    return this.withFallback(
      () =>
        this.api.patch<EditorLessonDetailDTO>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
          input,
        ),
      () => {
        const saved: EditorLessonDetailDTO = { id: lessonId, locked: false, ...input };
        this.localLessons.set(lessonId, saved);
        const course = this.demoCourse(courseId);
        for (const section of course.sections) {
          const lesson = section.lessons.find((item) => item.id === lessonId);
          if (lesson) {
            lesson.title = input.title;
            lesson.durationMin = input.durationMin;
            lesson.previewPublic = input.previewPublic;
            lesson.hasMission = Boolean(input.mission.trim());
          }
        }
        return saved;
      },
    );
  }

  async removeLesson(courseId: string, lessonId: string): Promise<EditorCourseDTO> {
    return this.withFallback(
      () =>
        this.api.delete<EditorCourseDTO>(
          `/api/academia/v1/teacher/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
        ),
      () => {
        const course = this.demoCourse(courseId);
        for (const section of course.sections) {
          section.lessons = section.lessons.filter((item) => item.id !== lessonId);
        }
        this.localLessons.delete(lessonId);
        return course;
      },
    );
  }

  async requestReview(courseId: string): Promise<void> {
    await this.withFallback(
      () => this.api.post(`/api/academia/v1/teacher/courses/${encodeURIComponent(courseId)}/review`),
      () => {
        const course = this.localCourses.find((c) => c.id === courseId);
        if (course) course.reviewRequestedAt = new Date().toISOString();
      },
    );
  }
}
