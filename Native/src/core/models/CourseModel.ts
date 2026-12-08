import { DurationFormatter, MoneyFormatter } from './MoneyFormatter';
import type { AppRole } from './RolePolicy';

export type CourseTopicId = 'marketing' | 'diseno' | 'ventas' | 'tecnologia';

export interface LessonQuestionDTO {
  id: string;
  authorName: string;
  body: string;
  answer: string;
  createdAt: string;
}

export type PublicMissionDTO =
  | { kind: 'quiz'; questions: { prompt: string; options: string[] }[] }
  | { kind: 'checklist'; items: string[] }
  | { kind: 'assignment'; instructions: string };

export interface AssignmentSubmissionDTO {
  response: string;
  status: string;
  feedback: string;
  submittedAt: string;
  attempt: number;
}

export interface LessonDTO {
  id: string;
  slug: string;
  sectionId: string;
  sectionTitle: string;
  title: string;
  durationMin: number;
  videoUrl: string;
  videoType?: 'embed' | 'direct' | 'none';
  content: string;
  previewPublic: boolean;
  completed: boolean;
  locked: boolean;
  resources: { id: string; title: string; url: string; downloadPath?: string }[];
  mission?: PublicMissionDTO | null;
  submission?: AssignmentSubmissionDTO | null;
  note?: string;
  noteVersion?: string;
  questions?: LessonQuestionDTO[];
}

export interface CourseDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  teacherName: string;
  topicId: CourseTopicId;
  topicLabel: string;
  priceCents: number;
  minutes: number;
  lessonCount: number;
  ratingAverage: number;
  ratingCount: number;
  coverUrl: string;
  enrolled: boolean;
  completedLessons: number;
  featured?: boolean;
  outcomes: string[];
  audience?: string;
  prerequisites?: string;
  bump?: { title: string; priceCents: number } | null;
  upsell?: { slug: string; title: string; priceCents: number } | null;
  reviews?: { rating: number; body: string }[];
  ownReview?: { rating: number; body: string; status: string } | null;
  canReview?: boolean;
  lessons?: LessonDTO[];
}

export interface EnrollResultDTO {
  status: 'enrolled' | 'checkout' | 'transfer';
  slug?: string;
  checkoutUrl?: string;
  reference?: string;
  transferUrl?: string;
}

export interface PersonDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  bio: string;
  niche: string;
  instagramUrl: string;
  portfolioUrl: string;
  paypalEmail?: string;
  consentEmail: boolean;
  consentWhatsapp: boolean;
  reminders?: boolean;
  photoUrl?: string;
  xp: number;
  role?: AppRole;
}

export interface CertificateDTO {
  id: string;
  courseTitle: string;
  studentName: string;
  completedAt: string;
  issuedAt: string;
  lessonCount: number;
  shared: boolean;
  shareCode: string | null;
  verificationUrl?: string | null;
}

export interface TransferDTO {
  reference: string;
  status: string;
  description: string;
  amountCents: number;
  expiresAt: string;
  receiptUploaded: boolean;
  bankDetails: string;
}

export interface TeacherStudentDTO {
  name: string;
  enrolledAt: string;
  done: number;
  lessons: number;
  xp: number;
}

export interface TeacherCourseDTO {
  id: string;
  slug: string;
  title: string;
  priceCents: number;
  published: boolean;
  reviewRequestedAt: string | null;
  reviewFeedback: string | null;
  lessonCount: number;
  students: TeacherStudentDTO[];
}

export interface TeacherSaleDTO {
  createdAt: string;
  courseTitle: string;
  amountCents: number;
  sellerCents: number;
  refundedAt: string | null;
}

export interface TeacherPayoutDTO {
  periodYm: string;
  amountCents: number;
  status: string;
}

export interface TeacherDashboardDTO {
  stats: {
    totalCourses: number;
    publishedCourses: number;
    totalStudents: number;
    earnedCents: number;
  };
  courses: TeacherCourseDTO[];
  sales: TeacherSaleDTO[];
  payouts: TeacherPayoutDTO[];
}

export interface ReceiptDTO {
  id: string;
  number: string;
  concept: string;
  method: string;
  amountCents: number;
  createdAt: string;
  refundedAt: string | null;
}

export interface ReceiptDetailDTO extends ReceiptDTO {
  kind: string;
  refundReason: string;
  buyerName: string;
  buyerEmail: string;
}

export interface PlanDTO {
  id: string;
  name: string;
  level: number;
  priceCents: number;
  benefits: string[];
}

export interface PlansResponseDTO {
  plans: PlanDTO[];
  current: { planName: string; status: string; currentPeriodEnd: string } | null;
}

export interface BlogPostDTO {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body?: string;
  authorName: string;
  publishedAt: string;
  coverUrl: string;
}

export interface ChallengeDTO {
  id: string;
  title: string;
  description: string;
  kind: 'xp' | 'misiones' | 'curso';
  bonusXp: number;
  endsAt: string | null;
  courseTitle: string;
  claimed: boolean;
  value: number;
  goal: number;
  met: boolean;
}

export interface ProductDTO {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  creatorName: string;
  coverUrl: string;
  owned?: boolean;
  downloadPath?: string;
}

export interface EditorLessonDTO {
  id: string;
  title: string;
  slug: string;
  durationMin: number | null;
  previewPublic: boolean;
  hasMission: boolean;
}

export interface EditorSectionDTO {
  id: string;
  title: string;
  sortOrder: number;
  lessons: EditorLessonDTO[];
}

export interface EditorCourseDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  priceCents: number;
  published: boolean;
  coverUrl: string;
  learningOutcomes: string;
  audience: string;
  prerequisites: string;
  reviewRequestedAt: string | null;
  reviewFeedback: string;
  sections: EditorSectionDTO[];
  looseLessons: { id: string; title: string }[];
}

export interface EditorLessonDetailDTO {
  id: string;
  title: string;
  content: string;
  videoUrl: string;
  durationMin: number | null;
  mission: string;
  previewPublic: boolean;
  sectionId: string;
  locked: boolean;
}

export class CourseModel {
  readonly data: CourseDTO;
  private readonly money = new MoneyFormatter('HNL');

  constructor(data: CourseDTO) {
    this.data = data;
  }

  get id(): string {
    return this.data.id;
  }

  get slug(): string {
    return this.data.slug;
  }

  get title(): string {
    return this.data.title;
  }

  get isFree(): boolean {
    return this.data.priceCents <= 0;
  }

  get priceLabel(): string {
    return this.money.formatCents(this.data.priceCents);
  }

  get durationLabel(): string {
    return DurationFormatter.formatMinutes(this.data.minutes);
  }

  get progressPercent(): number {
    if (!this.data.lessonCount) return 0;
    return Math.min(100, Math.round((this.data.completedLessons / this.data.lessonCount) * 100));
  }

  get isCompleted(): boolean {
    return this.data.enrolled && this.data.lessonCount > 0 && this.data.completedLessons >= this.data.lessonCount;
  }

  get teacherInitials(): string {
    const name = this.data.teacherName.trim() || 'Cluster Academia';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] || '')
      .join('')
      .toUpperCase();
  }
}

export class LessonModel {
  readonly data: LessonDTO;

  constructor(data: LessonDTO) {
    this.data = data;
  }

  get durationLabel(): string {
    return DurationFormatter.formatMinutes(this.data.durationMin);
  }

  get canAccess(): boolean {
    return !this.data.locked || this.data.previewPublic;
  }
}
