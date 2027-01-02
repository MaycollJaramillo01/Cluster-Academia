import { crm } from '@/lib/crm/db';
import { paypalAccountFingerprint } from './paypal';
import { courseAccessPaused } from '@/lib/crm/course-access-requests';

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function text(value: unknown) {
  return value == null ? '' : String(value);
}

function bool(value: unknown) {
  return value === true || value === 't' || value === 'true';
}

export type ValuxPerson = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  paypal_email: string;
  is_active: boolean;
  bio: string;
  niche: string;
  instagram_url: string;
  portfolio_url: string;
  source: string;
  utm: string;
  stage: string;
  consent_email: boolean;
  consent_whatsapp: boolean;
  reminders_off: boolean;
  photo_url: string;
};

export type ValuxSettings = { commission_percent: number; subscription_cents: number; bank_details: string };

const ERASED_DOMAIN = '@cuenta-eliminada.invalid';

export function erasedAddress(id: string) {
  return `deleted+${id}${ERASED_DOMAIN}`;
}

export function erasedAccount(email: string) {
  return email.trim().toLowerCase().endsWith(ERASED_DOMAIN);
}

function mapPerson(row: Record<string, unknown>): ValuxPerson {
  return {
    id: text(row.id),
    name: text(row.name),
    email: text(row.email),
    phone: text(row.phone),
    role: text(row.role),
    paypal_email: text(row.paypal_email),
    is_active: bool(row.is_active),
    bio: text(row.bio),
    niche: text(row.niche),
    instagram_url: text(row.instagram_url),
    portfolio_url: text(row.portfolio_url),
    source: text(row.source),
    utm: text(row.utm),
    stage: text(row.stage) || 'nuevo',
    consent_email: bool(row.consent_email),
    consent_whatsapp: bool(row.consent_whatsapp),
    reminders_off: bool(row.reminders_off),
    photo_url: text(row.photo_url),
  };
}

export async function getSettings(): Promise<ValuxSettings> {
  const sql = await crm();
  const rows = await sql`SELECT commission_percent, subscription_cents, bank_details FROM valux_settings WHERE id = 'valux'`;
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    commission_percent: num(row?.commission_percent) || 30,
    subscription_cents: num(row?.subscription_cents) || 2000,
    bank_details: text(row?.bank_details),
  };
}

export async function listPeople() {
  const sql = await crm();
  const rows = await sql`
    SELECT id, name, email, role, paypal_email, is_active, bio, niche, instagram_url, portfolio_url,
      source, utm, stage, consent_email, consent_whatsapp, reminders_off
    FROM valux_people
    ORDER BY name
  `;
  return rows.map((row) => mapPerson(row as Record<string, unknown>));
}

export async function getPerson(id: string) {
  if (!id) return null;
  const sql = await crm();
  const rows = await sql`
    SELECT id, name, email, phone, role, paypal_email, is_active, bio, niche, instagram_url, portfolio_url,
      source, utm, stage, consent_email, consent_whatsapp, reminders_off,
      COALESCE(NULLIF(photo_url, ''), (
        SELECT a.photo_url FROM valux_applications a
        WHERE lower(a.email) = lower(valux_people.email) AND a.photo_url <> ''
        ORDER BY a.created_at DESC LIMIT 1
      ), '') AS photo_url
    FROM valux_people WHERE id = ${id}
  `;
  return rows[0] ? mapPerson(rows[0] as Record<string, unknown>) : null;
}

export async function getPersonByEmail(email: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT id, name, email, phone, role, paypal_email, is_active, bio, niche, instagram_url, portfolio_url,
      source, utm, stage, consent_email, consent_whatsapp, reminders_off,
      COALESCE(NULLIF(photo_url, ''), (
        SELECT a.photo_url FROM valux_applications a
        WHERE lower(a.email) = lower(valux_people.email) AND a.photo_url <> ''
        ORDER BY a.created_at DESC LIMIT 1
      ), '') AS photo_url
    FROM valux_people WHERE email = ${email.trim().toLowerCase()}
  `;
  return rows[0] ? mapPerson(rows[0] as Record<string, unknown>) : null;
}

export async function listProducts(status?: string) {
  const sql = await crm();
  const filter = status?.trim() || '';
  const rows = await sql`
    SELECT p.id, p.title, p.description, p.price_cents, p.cover_url, p.download_url,
      p.review_status, p.rejection_reason, p.creator_id, v.name AS creator_name, p.created_at
    FROM valux_products p
    LEFT JOIN valux_people v ON v.id = p.creator_id
    WHERE ${filter} = '' OR p.review_status = ${filter}
    ORDER BY p.created_at DESC
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      title: text(entry.title),
      description: text(entry.description),
      price_cents: num(entry.price_cents),
      cover_url: text(entry.cover_url),
      download_url: text(entry.download_url),
      review_status: text(entry.review_status),
      rejection_reason: text(entry.rejection_reason),
      creator_id: text(entry.creator_id),
      creator_name: text(entry.creator_name),
      created_at: text(entry.created_at),
    };
  });
}

export async function getProduct(id: string) {
  const products = await listProducts();
  return products.find((item) => item.id === id) || null;
}

export async function listPosts(status?: string) {
  const sql = await crm();
  const filter = status?.trim() || '';
  const rows = await sql`
    SELECT p.id, p.slug, p.title, p.excerpt, p.body, p.cover_url, p.status, p.rejection_reason,
      p.author_id, v.name AS author_name, p.published_at, p.created_at
    FROM valux_posts p
    LEFT JOIN valux_people v ON v.id = p.author_id
    WHERE ${filter} = '' OR p.status = ${filter}
    ORDER BY p.created_at DESC
  `;
  return rows.map(mapPost);
}

export async function getPost(id: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT p.id, p.slug, p.title, p.excerpt, p.body, p.cover_url, p.status, p.rejection_reason,
      p.author_id, v.name AS author_name, p.published_at, p.created_at
    FROM valux_posts p
    LEFT JOIN valux_people v ON v.id = p.author_id
    WHERE p.id = ${id}
  `;
  return rows[0] ? mapPost(rows[0] as Record<string, unknown>) : null;
}

export async function getPostBySlug(slug: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT p.id, p.slug, p.title, p.excerpt, p.body, p.cover_url, p.status, p.rejection_reason,
      p.author_id, v.name AS author_name, p.published_at, p.created_at
    FROM valux_posts p
    LEFT JOIN valux_people v ON v.id = p.author_id
    WHERE p.slug = ${slug} AND p.status = 'publicado'
  `;
  return rows[0] ? mapPost(rows[0] as Record<string, unknown>) : null;
}

function mapPost(row: Record<string, unknown>) {
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    excerpt: text(row.excerpt),
    body: text(row.body),
    cover_url: text(row.cover_url),
    status: text(row.status),
    rejection_reason: text(row.rejection_reason),
    author_id: text(row.author_id),
    author_name: text(row.author_name),
    published_at: text(row.published_at),
    created_at: text(row.created_at),
  };
}

export async function listSales(page = 1) {
  const sql = await crm();
  const rows = await sql`
    SELECT s.id, s.kind, s.amount_cents, s.fee_cents, s.seller_cents, s.period_ym, s.created_at, s.refunded_at, s.refund_reason,
      b.name AS buyer_name, v.name AS seller_name, c.title AS course_title, p.title AS product_title
    FROM valux_sales s
    LEFT JOIN valux_people b ON b.id = s.buyer_id
    LEFT JOIN valux_people v ON v.id = s.seller_id
    LEFT JOIN lms_courses c ON c.id = s.course_id
    LEFT JOIN valux_products p ON p.id = s.product_id
    ORDER BY s.created_at DESC, s.id DESC
    LIMIT 201 OFFSET ${(Math.max(1, Math.trunc(page)) - 1) * 200}
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      kind: text(entry.kind),
      amount_cents: num(entry.amount_cents),
      fee_cents: num(entry.fee_cents),
      seller_cents: num(entry.seller_cents),
      period_ym: text(entry.period_ym),
      created_at: text(entry.created_at),
      buyer_name: text(entry.buyer_name),
      seller_name: text(entry.seller_name),
      item_title: text(entry.course_title) || text(entry.product_title) || 'Suscripción',
      refunded_at: text(entry.refunded_at),
      refund_reason: text(entry.refund_reason),
    };
  });
}

export async function listClients() {
  const sql = await crm();
  const rows = await sql`
    SELECT b.id, b.name, b.email, count(s.id) AS purchases, COALESCE(sum(s.amount_cents), 0) AS spent
    FROM valux_sales s
    JOIN valux_people b ON b.id = s.buyer_id
    GROUP BY b.id, b.name, b.email
    ORDER BY spent DESC
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      name: text(entry.name),
      email: text(entry.email),
      purchases: num(entry.purchases),
      spent: num(entry.spent),
    };
  });
}

export async function listApplications() {
  const sql = await crm();
  const rows = await sql`SELECT * FROM valux_applications ORDER BY created_at DESC`;
  return rows.map((row) => row as Record<string, unknown>);
}

export async function listSubscriptions() {
  const sql = await crm();
  const rows = await sql`
    SELECT s.id, s.status, s.current_period_end, s.created_at, p.name, p.email, pl.name AS plan_name, pl.price_cents
    FROM valux_subscriptions s
    JOIN valux_people p ON p.id = s.person_id
    LEFT JOIN valux_plans pl ON pl.id = s.plan_id
    ORDER BY s.created_at DESC
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      status: text(entry.status),
      current_period_end: text(entry.current_period_end),
      created_at: text(entry.created_at),
      name: text(entry.name),
      email: text(entry.email),
      plan_name: text(entry.plan_name),
      price_cents: num(entry.price_cents),
    };
  });
}

export async function listDonations() {
  const sql = await crm();
  const rows = await sql`
    SELECT id, monthly_cents, months, total_cents, status, payer_email, payer_name, paid_at, created_at
    FROM valux_donations
    ORDER BY created_at DESC
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      monthly_cents: num(entry.monthly_cents),
      months: num(entry.months),
      total_cents: num(entry.total_cents),
      status: text(entry.status),
      payer_email: text(entry.payer_email),
      payer_name: text(entry.payer_name),
      paid_at: text(entry.paid_at),
      created_at: text(entry.created_at),
    };
  });
}

export async function listPayouts() {
  const sql = await crm();
  const rows = await sql`
    SELECT y.id, y.period_ym, y.amount_cents, y.status, y.due_at, y.transferred_at, y.notes, y.detail, p.name,
      COALESCE(y.paypal_receiver, p.paypal_email) AS paypal_email,
      y.paypal_batch_id, (y.paypal_receiver IS NOT NULL AND y.paypal_usd_cents > 0 AND y.paypal_mode = ${process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox'}
        AND y.paypal_account_fingerprint = ${paypalAccountFingerprint()}
        AND (y.paypal_batch_id IS NOT NULL OR y.paypal_started_at > now() - interval '29 days')) AS paypal_recoverable
    FROM valux_payouts y
    JOIN valux_people p ON p.id = y.seller_id
    ORDER BY y.period_ym DESC, p.name
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      period_ym: text(entry.period_ym),
      amount_cents: num(entry.amount_cents),
      status: text(entry.status),
      due_at: text(entry.due_at),
      transferred_at: text(entry.transferred_at),
      notes: text(entry.notes),
      detail: text(entry.detail),
      name: text(entry.name),
      paypal_email: text(entry.paypal_email),
      paypal_batch_id: text(entry.paypal_batch_id),
      paypal_recoverable: bool(entry.paypal_recoverable),
    };
  });
}

export type ValuxContract = {
  id: string;
  name: string;
  email: string;
  kind: 'general' | 'porcentaje' | 'honorario';
  percent: number | null;
  fee_cents: number;
  refund: 'descontar' | 'academia';
  terms: string;
};

// Profesores y creadores con su contrato vigente.
export async function listContracts(): Promise<ValuxContract[]> {
  const sql = await crm();
  const rows = await sql`
    SELECT id, name, email, contract_kind, contract_percent, contract_fee_cents, contract_refund, contract_terms
    FROM valux_people
    WHERE role IN ('profesor', 'asociado') OR contract_kind <> 'general'
    ORDER BY name
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    const kind = text(entry.contract_kind);
    return {
      id: text(entry.id),
      name: text(entry.name),
      email: text(entry.email),
      kind: kind === 'porcentaje' || kind === 'honorario' ? kind : 'general',
      percent: entry.contract_percent == null ? null : num(entry.contract_percent),
      fee_cents: num(entry.contract_fee_cents),
      refund: text(entry.contract_refund) === 'academia' ? 'academia' : 'descontar',
      terms: text(entry.contract_terms),
    };
  });
}

export async function publishedCourses() {
  const sql = await crm();
  const rows = await sql`
    SELECT c.id, c.slug, c.title, c.description, c.price_cents, c.cover_url, c.teacher_id, v.name AS teacher_name,
      (SELECT count(*) FROM lms_lessons l WHERE l.course_id = c.id) AS lessons,
      (SELECT COALESCE(sum(duration_min), 0) FROM lms_lessons l WHERE l.course_id = c.id) AS minutes,
      (SELECT count(*) FROM lms_enrollments e WHERE e.course_id = c.id) AS students
    FROM lms_courses c
    LEFT JOIN valux_people v ON v.id = c.teacher_id
    WHERE c.published AND c.revision_of IS NULL
    ORDER BY c.created_at DESC
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    return {
      id: text(entry.id),
      slug: text(entry.slug),
      title: text(entry.title),
      description: text(entry.description),
      price_cents: num(entry.price_cents),
      cover_url: text(entry.cover_url),
      teacher_id: text(entry.teacher_id),
      teacher_name: text(entry.teacher_name),
      lessons: num(entry.lessons),
      minutes: num(entry.minutes),
      students: num(entry.students),
    };
  });
}

export async function publishedCourse(slug: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT c.id, c.slug, c.title, c.description, c.price_cents, c.cover_url, c.teacher_id, c.published, v.name AS teacher_name,
      (SELECT count(*) FROM lms_enrollments e WHERE e.course_id = c.id) AS students,
      c.learning_outcomes, c.audience, c.prerequisites, c.plan_level,
      c.bump_cents, b.id AS bump_id, b.title AS bump_title,
      c.upsell_cents, u.id AS upsell_id, u.slug AS upsell_slug, u.title AS upsell_title
    FROM lms_courses c
    LEFT JOIN valux_people v ON v.id = c.teacher_id
    LEFT JOIN lms_courses b ON b.id = c.bump_course_id AND b.published AND b.id <> c.id
    LEFT JOIN lms_courses u ON u.id = c.upsell_course_id AND u.published AND u.id <> c.id
    WHERE c.slug = ${slug} AND c.revision_of IS NULL
  `;
  const entry = rows[0] as Record<string, unknown> | undefined;
  if (!entry || !bool(entry.published)) return null;
  const courseId = text(entry.id);
  const sections = await sql`
    SELECT id, title, sort_order FROM lms_sections WHERE course_id = ${courseId} ORDER BY sort_order, title, id
  `;
  const lessons = await sql`
    SELECT l.id, l.slug, l.title, l.section_id, l.duration_min, l.sort_order, l.preview_public,
      NULLIF(btrim(l.video_url), '') IS NOT NULL AS has_video,
      NULLIF(btrim(l.mission), '') IS NOT NULL AS has_activity,
      (SELECT count(*) FROM lms_resources r WHERE r.lesson_id = l.id) AS resource_count
    FROM lms_lessons l WHERE l.course_id = ${courseId} ORDER BY l.sort_order, l.title, l.id
  `;
  return {
    id: courseId,
    slug: text(entry.slug),
    title: text(entry.title),
    description: text(entry.description),
    price_cents: num(entry.price_cents),
    cover_url: text(entry.cover_url),
    teacher_id: text(entry.teacher_id),
    teacher_name: text(entry.teacher_name),
    students: num(entry.students),
    learning_outcomes: text(entry.learning_outcomes).split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    audience: text(entry.audience),
    prerequisites: text(entry.prerequisites),
    plan_level: num(entry.plan_level),
    // Solo se ofrecen si el curso destino está publicado y tiene precio de oferta.
    bump: text(entry.bump_id) && num(entry.bump_cents) > 0
      ? { id: text(entry.bump_id), title: text(entry.bump_title), cents: num(entry.bump_cents) }
      : null,
    upsell: text(entry.upsell_id) && num(entry.upsell_cents) > 0
      ? { id: text(entry.upsell_id), slug: text(entry.upsell_slug), title: text(entry.upsell_title), cents: num(entry.upsell_cents) }
      : null,
    sections: sections.map((row) => {
      const section = row as Record<string, unknown>;
      return { id: text(section.id), title: text(section.title) };
    }),
    lessons: lessons.map((row) => {
      const lesson = row as Record<string, unknown>;
      return {
        id: text(lesson.id),
        slug: text(lesson.slug),
        title: text(lesson.title),
        section_id: text(lesson.section_id),
        duration_min: lesson.duration_min == null ? null : num(lesson.duration_min),
        preview_public: bool(lesson.preview_public),
        has_video: bool(lesson.has_video),
        has_activity: bool(lesson.has_activity),
        resource_count: num(lesson.resource_count),
      };
    }),
  };
}

export async function completedLessonIds(personId: string, courseId: string) {
  if (!personId) return [] as string[];
  const sql = await crm();
  const rows = await sql`
    SELECT p.lesson_id
    FROM lms_progress p
    JOIN lms_lessons l ON l.id = p.lesson_id
    WHERE p.person_id = ${personId} AND l.course_id = ${courseId} AND p.completed_at IS NOT NULL
  `;
  return rows.map((row) => text((row as { lesson_id?: unknown }).lesson_id));
}

export async function publishedLesson(courseSlug: string, lessonSlug: string) {
  const course = await publishedCourse(courseSlug);
  if (!course) return null;
  const sql = await crm();
  const rows = await sql`
    SELECT id, slug, title, content, video_url, points, duration_min, mission, preview_public
    FROM lms_lessons
    WHERE course_id = ${course.id} AND slug = ${lessonSlug}
  `;
  const entry = rows[0] as Record<string, unknown> | undefined;
  if (!entry) return null;
  const resources = await sql`
    SELECT id, kind, title, url, content FROM lms_resources WHERE lesson_id = ${text(entry.id)} ORDER BY sort_order, title
  `;
  return {
    course,
    lesson: {
      id: text(entry.id),
      slug: text(entry.slug),
      title: text(entry.title),
      content: text(entry.content),
      video_url: text(entry.video_url),
      points: num(entry.points),
      duration_min: entry.duration_min == null ? null : num(entry.duration_min),
      mission: text(entry.mission),
      preview_public: bool(entry.preview_public),
      resources: resources.map((row) => {
        const resource = row as Record<string, unknown>;
        return {
          id: text(resource.id),
          kind: text(resource.kind),
          title: text(resource.title),
          url: text(resource.url),
          content: text(resource.content),
        };
      }),
    },
  };
}

// Nivel de membresía vigente: 0 sin plan. Suscripciones viejas sin plan conservan todo (99).
async function planLevel(personId: string, role: string) {
  if (role === 'junta' || role === 'suscriptor') return 99;
  const sql = await crm();
  const rows = await sql`
    SELECT s.status, s.current_period_end, CASE WHEN s.plan_id IS NULL THEN 99 ELSE COALESCE(p.level, 0) END AS level
    FROM valux_subscriptions s LEFT JOIN valux_plans p ON p.id = s.plan_id
    WHERE s.person_id = ${personId}
  `;
  if (role === 'asociado' && rows.length === 0) return 99;
  const now = Date.now();
  return rows.reduce((best: number, row) => {
    const entry = row as Record<string, unknown>;
    const live = ['activa', 'no_renueva'].includes(text(entry.status)) && new Date(text(entry.current_period_end)).getTime() > now;
    return live ? Math.max(best, num(entry.level)) : best;
  }, 0);
}

export async function ownsCourse(personId: string, courseId: string) {
  if (!personId || !courseId) return false;
  const sql = await crm();
  // NULL es una compra anterior a la vigencia de 12 meses: no se corta hasta una migración aprobada.
  const rows = await sql`
    SELECT id FROM lms_enrollments
    WHERE course_id = ${courseId} AND person_id = ${personId}
      AND (manual_access OR access_until IS NULL OR access_until > now())
  `;
  return rows.length > 0;
}

// La compra individual vence a los 12 meses. La membresía abre los cursos de su nivel mientras esté vigente.
export async function canReadCourse(personId: string, course: { id: string; price_cents: number; teacher_id: string; plan_level?: number }) {
  if (!personId) return false;
  if (await courseAccessPaused(personId, course.id)) return false;
  const recorded = course.price_cents <= 0 ? await getPerson(personId) : null;
  if (recorded && erasedAccount(recorded.email)) return false;
  if (course.price_cents <= 0) return true;
  const person = recorded || (await getPerson(personId));
  if (!person || !person.is_active) return false;
  if (person.role === 'junta') return true;
  if (person.role === 'profesor' && person.id === course.teacher_id) return true;
  if (await ownsCourse(person.id, course.id)) return true;
  let needed = course.plan_level;
  if (needed === undefined) {
    const sql = await crm();
    const [record] = await sql`SELECT plan_level FROM lms_courses WHERE id = ${course.id}`;
    needed = num(record?.plan_level);
  }
  return needed > 0 && (await planLevel(person.id, person.role)) >= needed;
}

export async function canReadProduct(personId: string, product: { id: string; price_cents: number; creator_id: string }) {
  if (product.price_cents <= 0) {
    if (!personId) return true;
    const owner = await getPerson(personId);
    return !owner || !erasedAccount(owner.email);
  }
  const person = await getPerson(personId);
  if (!person || !person.is_active) return false;
  if (person.role === 'junta' || person.id === product.creator_id) return true;
  if ((await planLevel(person.id, person.role)) > 0) return true;
  const sql = await crm();
  const rows = await sql`
    SELECT id FROM valux_sales WHERE buyer_id = ${person.id} AND product_id = ${product.id} AND refunded_at IS NULL
  `;
  return rows.length > 0;
}

export type ValuxPlan = { id: string; name: string; level: number; price_cents: number; benefits: string[]; active: boolean };

function mapPlan(row: Record<string, unknown>): ValuxPlan {
  return {
    id: text(row.id),
    name: text(row.name),
    level: num(row.level),
    price_cents: num(row.price_cents),
    benefits: text(row.benefits).split('\n').map((line) => line.trim()).filter(Boolean),
    active: bool(row.active),
  };
}

export async function listPlans(onlyActive = false) {
  const sql = await crm();
  const rows = await sql`SELECT id, name, level, price_cents, benefits, active FROM valux_plans ORDER BY level`;
  const plans = rows.map((row) => mapPlan(row as Record<string, unknown>));
  return onlyActive ? plans.filter((plan) => plan.active) : plans;
}

export async function getPlan(id: string) {
  if (!id) return null;
  const sql = await crm();
  const rows = await sql`SELECT id, name, level, price_cents, benefits, active FROM valux_plans WHERE id = ${id}`;
  return rows[0] ? mapPlan(rows[0] as Record<string, unknown>) : null;
}

export async function myCourses(personId: string) {
  if (!personId) return [];
  const person = await getPerson(personId);
  if (!person) return [];
  const level = person.is_active ? await planLevel(personId, person.role) : 0;
  const sql = await crm();
  const rows = await sql`
    SELECT c.slug, c.title, c.cover_url, c.published, c.price_cents, c.plan_level, c.teacher_id, v.name AS teacher_name, access.paused,
      e.id IS NOT NULL AND (c.price_cents <= 0 OR e.manual_access OR e.access_until IS NULL OR e.access_until > now()) AS enrolled,
      study.lessons, study.done, study.activity, study.next_slug, study.next_title
    FROM lms_courses c
    LEFT JOIN lms_enrollments e ON e.course_id = c.id AND e.person_id = ${personId}
    LEFT JOIN lms_course_access_requests access ON access.course_id = c.id AND access.person_id = ${personId}
    LEFT JOIN valux_people v ON v.id = c.teacher_id
    CROSS JOIN LATERAL (
      SELECT count(*) AS lessons, count(p.completed_at) AS done,
        max(GREATEST(p.completed_at, started.created_at)) AS activity,
        (array_agg(l.slug ORDER BY s.sort_order NULLS LAST, s.title, s.id, l.sort_order, l.title, l.id)
          FILTER (WHERE p.completed_at IS NULL))[1] AS next_slug,
        (array_agg(l.title ORDER BY s.sort_order NULLS LAST, s.title, s.id, l.sort_order, l.title, l.id)
          FILTER (WHERE p.completed_at IS NULL))[1] AS next_title
      FROM lms_lessons l
      LEFT JOIN lms_sections s ON s.id = l.section_id AND s.course_id = c.id
      LEFT JOIN lms_progress p ON p.lesson_id = l.id AND p.person_id = ${personId}
      LEFT JOIN academia_events started ON started.id = 'lesson_started:' || ${personId} || ':' || l.id
      WHERE l.course_id = c.id
    ) study
    WHERE e.id IS NOT NULL OR (c.published AND c.price_cents > 0 AND c.plan_level BETWEEN 1 AND ${level})
    ORDER BY study.activity DESC NULLS LAST, e.created_at DESC NULLS LAST, c.created_at DESC, c.id
  `;
  return rows.map((row) => {
    const entry = row as Record<string, unknown>;
    const plan = num(entry.plan_level);
    // Mismas fuentes de acceso que canReadCourse.
    const open = bool(entry.enrolled) || (plan > 0 && plan <= level) || person.role === 'junta'
      || (person.role === 'profesor' && text(entry.teacher_id) === person.id);
    const availability = !bool(entry.published) ? 'Curso no disponible'
      : bool(entry.paused) ? 'Acceso al curso pausado'
      : num(entry.price_cents) <= 0 ? ''
      : !person.is_active ? 'Acceso suspendido'
      : open ? '' : 'Acceso vencido';
    return {
      slug: text(entry.slug),
      title: text(entry.title),
      cover_url: text(entry.cover_url),
      teacher_name: text(entry.teacher_name),
      enrolled: bool(entry.enrolled),
      available: !availability,
      availability,
      lessons: num(entry.lessons),
      done: num(entry.done),
      started: Boolean(entry.activity),
      nextLesson: entry.next_slug ? { slug: text(entry.next_slug), title: text(entry.next_title) } : null,
    };
  });
}

export async function personSubscription(personId: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT s.id, s.status, s.current_period_end, s.gateway_id, p.name AS plan_name
    FROM valux_subscriptions s LEFT JOIN valux_plans p ON p.id = s.plan_id
    WHERE s.person_id = ${personId} AND s.status IN ('activa', 'no_renueva') AND s.current_period_end > now()
    ORDER BY s.current_period_end DESC LIMIT 1
  `;
  const entry = rows[0] as Record<string, unknown> | undefined;
  if (!entry) return null;
  return {
    id: text(entry.id),
    status: text(entry.status),
    current_period_end: text(entry.current_period_end),
    gateway_id: text(entry.gateway_id),
    plan_name: text(entry.plan_name),
  };
}

export async function getIntent(orderId: string) {
  const sql = await crm();
  const rows = await sql`
    SELECT kind, item_id, buyer_name, buyer_email, amount_cents, months, bump_item_id, bump_cents, coupon_code
    FROM valux_intents WHERE paypal_order_id = ${orderId}
  `;
  const entry = rows[0] as Record<string, unknown> | undefined;
  if (!entry) return null;
  return {
    kind: text(entry.kind) as 'curso' | 'producto' | 'suscripcion' | 'donacion',
    itemId: text(entry.item_id),
    name: text(entry.buyer_name),
    email: text(entry.buyer_email),
    amountCents: num(entry.amount_cents),
    months: num(entry.months) || 1,
    bumpItemId: text(entry.bump_item_id),
    bumpCents: num(entry.bump_cents),
    couponCode: text(entry.coupon_code),
  };
}

// Orden del temario: secciones en su orden y al final las clases sueltas. Es el orden de desbloqueo.
export function lessonOrder<T extends { id: string; section_id: string }>(sections: { id: string }[], lessons: T[]) {
  const known = new Set(sections.map((section) => section.id));
  return [
    ...sections.flatMap((section) => lessons.filter((lesson) => lesson.section_id === section.id)),
    ...lessons.filter((lesson) => !lesson.section_id || !known.has(lesson.section_id)),
  ];
}

// Una clase se abre cuando la anterior está completada. La junta y el profesor del curso ven todo.
export async function lessonAccess<L extends { id: string; section_id: string }>(
  personId: string,
  course: { id: string; teacher_id: string; sections: { id: string }[]; lessons: L[] },
) {
  const order = lessonOrder(course.sections, course.lessons);
  const [ids, person] = await Promise.all([completedLessonIds(personId, course.id), getPerson(personId)]);
  const done = new Set(ids);
  const free = person?.is_active && (person.role === 'junta' || (person.role === 'profesor' && person.id === course.teacher_id));
  const pending = order.find((lesson) => !done.has(lesson.id));
  const unlocked = new Set(order.filter((lesson, index) => free || done.has(lesson.id) || index === 0 || done.has(order[index - 1].id)).map((lesson) => lesson.id));
  return { order, done, unlocked, pending, person };
}

export async function personXp(personId: string) {
  if (!personId) return 0;
  const sql = await crm();
  // XP de misiones más los bonos de retos reclamados.
  const rows = await sql`
    SELECT (SELECT COALESCE(sum(xp), 0) FROM lms_xp WHERE person_id = ${personId})
      + (SELECT COALESCE(sum(xp), 0) FROM lms_challenge_claims WHERE person_id = ${personId}) AS xp
  `;
  return num((rows[0] as { xp?: unknown } | undefined)?.xp);
}
