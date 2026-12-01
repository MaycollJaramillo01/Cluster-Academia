'use server';

import { registrationPhone } from './registration-phone';
import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { crm } from '@/lib/crm/db';
import { requireDashboard } from '@/lib/crm/session';
import { site } from '@/lib/site';
import { getPersonByEmail, getPerson, getPlan, ownsCourse, personSubscription, publishedCourse, getProduct, canReadCourse } from './data';
import { gradeMission } from './mission';
import { lessonContext } from './lesson-progress';
import { courseAccessPaused } from '@/lib/crm/course-access-requests';
import { challengeProgress, getChallenge } from './challenges';
import { applyCoupon, cleanCode } from './coupons';
import { computePayouts, ensurePerson, grantAccess, revokeSales, subscriptionCanceled, type GrantKind } from './fulfill';
import { periodYm, slugify, USD_HNL_RATE, validPeriodYm } from './money';
import { cancelPaypalSubscription, paypalAccountFingerprint, paypalConfigured, readPaypalPayout, readPaypalSubscription, sendPaypalPayout } from './paypal';
import { bankDetails, createTransfer } from './transfers';
import { academiaPersonId, clearAcademiaPerson, setAcademiaPerson } from './session';
import { startLogin, verifyLoginCode, verifyLoginLink } from './login';
import { courseLoginQuery, loginCourse } from './login-course';
import { cancelStripeSubscription, createStripeCheckout, stripeConfigured } from './stripe';
import { sendAcademiaMail } from './mail';
import { sendQueuedAcademiaMail } from './mail-queue';
import { advanceStage, trackEvent, type Lead } from './events';
import { isPrivateAcademiaAsset, storedFile, storedPrivateAsset } from './upload';

function field(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function cents(raw: string) {
  const value = Number(raw.replace(',', '.'));
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100);
}

function refresh() {
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/academia', 'layout');
}

async function origin() {
  const incoming = await headers();
  const host = incoming.get('x-forwarded-host') || incoming.get('host') || 'localhost:3000';
  const proto = incoming.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  return `${proto}://${host}`;
}

async function checkout(input: {
  kind: GrantKind;
  itemId?: string | null;
  name: string;
  email: string;
  amountCents: number;
  months?: number;
  monthlyCents?: number;
  description: string;
  failPath: string;
  inlineErrors?: boolean;
  method?: string;
  // Order bump: otro curso en el mismo pago, con precio calculado aquí, nunca desde el navegador.
  bump?: { itemId: string; cents: number; title: string } | null;
  // Cupón ya validado: amountCents trae el precio con descuento.
  couponCode?: string | null;
}) {
  const fail = (code: string) => {
    if (input.inlineErrors) return code;
    redirect(`${input.failPath}?error=${code}`);
  };
  const bump = input.bump && input.bump.cents > 0 ? input.bump : null;
  const total = input.amountCents + (bump?.cents || 0);
  if (total <= 0) {
    // Una inscripción gratuita tampoco demuestra que el correo del formulario sea propio.
    const person = await getPerson(await academiaPersonId());
    if (!person?.is_active) redirect('/academia/entrar?modo=registro');
    input = { ...input, email: person.email, name: person.name || person.email };
  }
  if (!input.email.includes('@') || !input.name) return fail('datos');
  await trackEvent('checkout_started', { email: input.email, data: { kind: input.kind, item: input.itemId || null, cents: total, method: input.method || 'tarjeta' } });
  if (bump) await trackEvent('bump_accepted', { email: input.email, data: { item: bump.itemId, cents: bump.cents } });
  await advanceStage({ email: input.email }, 'checkout');
  if (total <= 0) {
    const result = await grantAccess(input);
    refresh();
    redirect(result.path);
  }
  if (input.method === 'transferencia') {
    if (!(await bankDetails())) return fail('pasarela');
    let reference = '';
    try {
      reference = await createTransfer({ ...input, amountCents: total, bump });
    } catch (error) {
      console.error('[academia] transferencia:', error);
      return fail('pago');
    }
    redirect(`/academia/transferencia/${reference}`);
  }
  if (!stripeConfigured()) return fail('pasarela');
  try {
    const base = await origin();
    const sql = await crm();
    const recurring = input.kind === 'suscripcion';
    const session = await createStripeCheckout({
      amountCents: input.amountCents,
      extra: bump ? { description: bump.title, amountCents: bump.cents } : undefined,
      description: input.description,
      email: input.email,
      successUrl: `${base}/academia/stripe/retorno?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${base}/academia/paypal/cancelado`,
      recurring,
      metadata: {
        kind: input.kind,
        item_id: input.itemId || '',
        buyer_name: input.name,
        buyer_email: input.email.toLowerCase(),
        months: String(input.months || 1),
        monthly_cents: String(input.monthlyCents || 0),
      },
    });
    await sql`
      INSERT INTO valux_intents (
        id, paypal_order_id, kind, item_id, buyer_name, buyer_email, amount_cents, months, bump_item_id, bump_cents, coupon_code
      ) VALUES (
        ${crypto.randomUUID()}, ${session.id}, ${input.kind}, ${input.itemId || null},
        ${input.name}, ${input.email.toLowerCase()}, ${total}, ${input.months || 1},
        ${bump?.itemId || null}, ${bump?.cents || 0}, ${input.couponCode || null}
      )
    `;
    redirect(session.url);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    return fail('pago');
  }
}

async function coursePurchase(formData: FormData, inlineErrors: boolean) {
  const course = await publishedCourse(field(formData, 'slug'));
  if (!course) return 'curso';
  const path = `/academia/${course.slug}`;
  const person = await getPerson(await academiaPersonId());
  if (person && !person.is_active) {
    if (inlineErrors) return 'suspendido';
    redirect(`${path}?error=suspendido`);
  }
  if (person && await courseAccessPaused(person.id, course.id)) {
    if (inlineErrors) return 'curso-pausado';
    redirect(path);
  }
  if (person && (course.price_cents > 0 ? await canReadCourse(person.id, course) : await ownsCourse(person.id, course.id))) redirect(path);
  // El descuento se calcula aquí con el precio de la base; el navegador solo manda el código.
  let price = course.price_cents;
  let couponCode: string | null = null;
  if (field(formData, 'cupon')) {
    const coupon = await applyCoupon(field(formData, 'cupon'), course.id, course.price_cents);
    if (!coupon.ok) {
      const error = `cupon-${coupon.reason}`;
      if (inlineErrors) return error;
      redirect(`/academia/${course.slug}?error=${error}`);
    }
    price = coupon.cents;
    couponCode = coupon.code;
  }
  const bump = field(formData, 'bump') === '1' && course.bump
    ? { itemId: course.bump.id, cents: course.bump.cents, title: course.bump.title }
    : null;
  return checkout({
    kind: 'curso',
    itemId: course.id,
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    amountCents: price,
    couponCode,
    description: course.title,
    method: field(formData, 'metodo'),
    failPath: `/academia/${course.slug}`,
    inlineErrors,
    // La casilla llega sin marcar; solo cuenta si la persona la marcó.
    bump,
  });
}

export async function buyCourse(formData: FormData) {
  await coursePurchase(formData, false);
}

export async function buyCourseWithFeedback(previous: { attempt: number }, formData: FormData) {
  return {
    error: await coursePurchase(formData, true),
    attempt: previous.attempt + 1,
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    coupon: field(formData, 'cupon'),
    method: field(formData, 'metodo'),
    bump: field(formData, 'bump') === '1',
  };
}

// Oferta después de pagar: pago nuevo, con casilla de autorización explícita. No reutiliza la tarjeta.
export async function buyUpsell(formData: FormData) {
  const course = await publishedCourse(field(formData, 'slug'));
  const personId = await academiaPersonId();
  if (!course?.upsell || !personId) redirect('/academia');
  const back = `/academia/${course.slug}`;
  if (!(await ownsCourse(personId, course.id))) redirect(back);
  if (field(formData, 'acepto') !== '1') redirect(`${back}?ok=1&error=acepto`);
  const person = await getPerson(personId);
  if (!person) redirect('/academia/entrar');
  await checkout({
    kind: 'curso',
    itemId: course.upsell.id,
    name: person.name,
    email: person.email,
    amountCents: course.upsell.cents,
    description: `${course.upsell.title} (oferta)`,
    method: field(formData, 'metodo'),
    failPath: back,
  });
}

export async function buyProduct(previous: { attempt: number }, formData: FormData) {
  const product = await getProduct(field(formData, 'id'));
  const error = !product || product.review_status !== 'publicado' ? 'producto' : await checkout({
    kind: 'producto',
    itemId: product.id,
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    amountCents: product.price_cents,
    description: product.title,
    method: field(formData, 'metodo'),
    failPath: `/academia/marketplace/${product.id}`,
    inlineErrors: true,
  });
  return payFeedback(formData, previous.attempt + 1, error);
}

// Los formularios de compra (recurso, membresía, donación) muestran el error en la misma página y conservan lo escrito.
function payFeedback(formData: FormData, attempt: number, error?: string) {
  return {
    error,
    attempt,
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    method: field(formData, 'metodo'),
    plan: field(formData, 'plan'),
    monthly: field(formData, 'monthly'),
    months: field(formData, 'months'),
  };
}

export async function buySubscription(previous: { attempt: number }, formData: FormData) {
  const plan = await getPlan(field(formData, 'plan'));
  // Cobro mensual recurrente; sin precio, un mes sin cobro.
  const error = !plan?.active ? 'plan' : await checkout({
    kind: 'suscripcion',
    itemId: plan.id,
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    amountCents: plan.price_cents,
    months: 1,
    description: `Membresía ${plan.name} (mensual)`,
    method: field(formData, 'metodo'),
    failPath: '/academia/suscripcion',
    inlineErrors: true,
  });
  return payFeedback(formData, previous.attempt + 1, error);
}

async function stopRenewal(gatewayId: string, immediately: boolean) {
  if (!gatewayId) return;
  if (gatewayId.startsWith('I-')) {
    if (!paypalConfigured()) throw new Error('PayPal no está configurado');
    const subscription = await readPaypalSubscription(gatewayId);
    if (!['CANCELLED', 'EXPIRED'].includes(subscription.status)) await cancelPaypalSubscription(gatewayId);
  } else if (gatewayId.startsWith('sub_')) {
    if (!stripeConfigured()) throw new Error('Stripe no está configurado');
    await cancelStripeSubscription(gatewayId, !immediately);
  } else {
    throw new Error('Pasarela de suscripción desconocida');
  }
}

export async function cancelMySubscription() {
  const personId = await academiaPersonId();
  if (!personId) redirect('/academia/entrar');
  const current = await personSubscription(personId);
  if (!current || current.status !== 'activa') redirect('/academia/suscripcion');
  try {
    await stopRenewal(current.gateway_id, false);
  } catch {
    redirect('/academia/suscripcion?error=cancelar');
  }
  const sql = await crm();
  // El equipo o la pasarela pudieron cerrarla mientras se cancelaba: no se vuelve a abrir.
  const changed = await sql`UPDATE valux_subscriptions SET status = 'no_renueva' WHERE id = ${current.id} AND status = 'activa' RETURNING id`;
  if (changed.length) await subscriptionCanceled(current.id, personId, 'alumno');
  refresh();
  redirect('/academia/suscripcion?cancelada=1');
}

export async function donate(previous: { attempt: number }, formData: FormData) {
  const months = Math.max(1, Math.min(24, Number(field(formData, 'months')) || 1));
  const monthly = cents(field(formData, 'monthly'));
  // Un aporte en cero no es una donación: no se registra.
  const error = monthly < 100 ? 'monto' : await checkout({
    kind: 'donacion',
    name: field(formData, 'name'),
    email: field(formData, 'email'),
    amountCents: monthly * months,
    monthlyCents: monthly,
    months,
    description: 'Donación a la academia',
    method: field(formData, 'metodo'),
    failPath: '/academia/apoyar',
    inlineErrors: true,
  });
  return payFeedback(formData, previous.attempt + 1, error);
}

// Registro y entrada usan lo mismo: un código o enlace por correo, de un solo uso.
export async function enterAcademia(formData: FormData) {
  const register = field(formData, 'modo') === 'registro';
  const course = loginCourse(field(formData, 'curso'));
  const context = courseLoginQuery(course);
  const mode = register ? '&modo=registro' : '';
  const email = field(formData, 'email');
  const name = field(formData, 'name');
  const phone = registrationPhone(field(formData, 'phone'), field(formData, 'phone_country'));
  if (!email.includes('@') || (register && (!name || !phone))) redirect(`/academia/entrar?error=datos${mode}${context}`);
  // El enlace del correo sale del dominio fijo: un Host falso no puede desviarlo.
  const base = process.env.NODE_ENV === 'production' ? site.url : await origin();
  // Consentimientos: casillas sin marcar por defecto; solo cuentan si la persona las marcó.
  let lead: Lead | undefined;
  if (register) {
    let first: { source?: string; utm?: string } = {};
    try {
      first = JSON.parse((await cookies()).get('cluster_lead')?.value || '{}');
    } catch {
      first = {};
    }
    lead = {
      source: String(first.source || 'directo').slice(0, 80),
      utm: String(first.utm || '').slice(0, 400),
      consentEmail: field(formData, 'consent_email') === '1',
      consentWhatsapp: field(formData, 'consent_whatsapp') === '1',
    };
  }
  let id = '';
  try {
    id = await startLogin({ email, name, phone, register, base, lead, course });
  } catch {
    redirect(`/academia/entrar?error=correo${mode}${context}`);
  }
  redirect(`/academia/entrar/codigo?l=${id}${mode}${context}`);
}

async function finishAcademiaLogin(personId: string, course: string) {
  await setAcademiaPerson(personId);
  redirect(course && await publishedCourse(course) ? `/academia/${course}` : '/academia/mis-cursos');
}

export async function confirmLoginCode(formData: FormData) {
  const id = field(formData, 'l');
  const course = loginCourse(field(formData, 'curso'));
  const mode = field(formData, 'modo') === 'registro' ? '&modo=registro' : '';
  const personId = await verifyLoginCode(id, field(formData, 'code').replace(/\s/g, ''));
  if (!personId) redirect(`/academia/entrar/codigo?l=${encodeURIComponent(id)}&error=1${mode}${courseLoginQuery(course)}`);
  await finishAcademiaLogin(personId, course);
}

// El enlace se gasta con un clic en un botón: los escáneres de correo solo hacen GET.
export async function confirmLoginLink(formData: FormData) {
  const course = loginCourse(field(formData, 'curso'));
  const personId = await verifyLoginLink(field(formData, 't'));
  if (!personId) redirect(`/academia/entrar?error=enlace${courseLoginQuery(course)}`);
  await finishAcademiaLogin(personId, course);
}

export async function leaveAcademia() {
  await clearAcademiaPerson();
  redirect('/academia');
}

export async function updateProfile(formData: FormData) {
  // El id sale de la sesión, nunca del formulario.
  const id = await academiaPersonId();
  if (!id) redirect('/academia/entrar');
  const sql = await crm();
  await sql`
    UPDATE valux_people
    SET name = ${field(formData, 'name')},
      bio = ${field(formData, 'bio')},
      niche = ${field(formData, 'niche')},
      instagram_url = ${field(formData, 'instagram_url') || null},
      portfolio_url = ${field(formData, 'portfolio_url') || null},
      paypal_email = ${field(formData, 'paypal_email') || null},
      consent_at = CASE WHEN consent_email IS DISTINCT FROM ${field(formData, 'consent_email') === '1'} THEN now() ELSE consent_at END,
      consent_email = ${field(formData, 'consent_email') === '1'},
      reminders_off = ${field(formData, 'reminders') !== '1'}
    WHERE id = ${id}
  `;
  refresh();
  redirect('/academia/perfil?guardado=1#guardar-perfil');
}

export async function subscribeNewsletter(_previous: { status: string }, formData: FormData) {
  const email = field(formData, 'email').toLowerCase();
  if (!email.includes('@')) return { status: 'error', email };
  const sql = await crm();
  await sql`
    INSERT INTO valux_newsletter (id, email)
    VALUES (${crypto.randomUUID()}, ${email})
    ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL
  `;
  refresh();
  return { status: 'ok', email };
}

export async function saveSettings(formData: FormData) {
  await requireDashboard('finanzas');
  const percent = Math.max(0, Math.min(100, Math.round(Number(field(formData, 'commission')) || 0)));
  const sql = await crm();
  await sql`UPDATE valux_settings SET commission_percent = ${percent} WHERE id = 'valux'`;
  // El formulario de suscripción no trae los datos bancarios: solo se tocan si vienen.
  if (formData.has('bank')) {
    await sql`UPDATE valux_settings SET bank_details = ${field(formData, 'bank') || null} WHERE id = 'valux'`;
  }
  refresh();
}

export async function createPerson(formData: FormData) {
  await requireDashboard('contenido');
  const name = field(formData, 'name');
  const email = field(formData, 'email');
  const role = field(formData, 'role') || 'usuario';
  const allowed = ['usuario', 'suscriptor', 'asociado', 'profesor', 'junta'];
  if (!name || !email.includes('@')) return;
  await ensurePerson(email, name, allowed.includes(role) ? role : 'usuario');
  const sql = await crm();
  await sql`
    UPDATE valux_people
    SET role = ${allowed.includes(role) ? role : 'usuario'},
      paypal_email = COALESCE(${field(formData, 'paypal_email') || null}, paypal_email),
      bio = COALESCE(${field(formData, 'bio') || null}, bio),
      niche = COALESCE(${field(formData, 'niche') || null}, niche)
    WHERE email = ${email.toLowerCase()}
  `;
  refresh();
}

export async function updatePerson(formData: FormData) {
  await requireDashboard('contenido');
  const id = field(formData, 'id');
  const role = field(formData, 'role');
  const allowed = ['usuario', 'suscriptor', 'asociado', 'profesor', 'junta'];
  if (!id || !allowed.includes(role)) return;
  const sql = await crm();
  const active = field(formData, 'is_active') === 'no' ? 'no' : 'si';
  await sql`
    UPDATE valux_people
    SET role = ${role},
      paypal_email = ${field(formData, 'paypal_email') || null},
      is_active = CASE WHEN ${active} = 'si' THEN true ELSE false END
    WHERE id = ${id}
  `;
  refresh();
}

export async function createProduct(formData: FormData) {
  await requireDashboard('contenido');
  const title = field(formData, 'title');
  if (!title) return;
  const direct = field(formData, 'published') === 'on' ? 'publicado' : 'pendiente';
  const price = cents(field(formData, 'price'));
  const sql = await crm();
  const download = await storedPrivateAsset(formData, 'file', 'download_url').catch(() => {
    redirect('/dashboard/cursos/marketplace?error=archivo');
  });
  if (price > 0 && (!download || !isPrivateAcademiaAsset(download))) redirect('/dashboard/cursos/marketplace?error=archivo-privado');
  const cover = await storedFile(formData, 'cover', 'cover_url');
  await sql`
    INSERT INTO valux_products (id, creator_id, title, description, price_cents, cover_url, download_url, review_status)
    VALUES (
      ${crypto.randomUUID()}, ${field(formData, 'creator_id') || null}, ${title}, ${field(formData, 'description')},
      ${price}, ${cover}, ${download || ''}, ${direct}
    )
  `;
  refresh();
}

export async function reviewProduct(formData: FormData) {
  await requireDashboard('contenido');
  const id = field(formData, 'id');
  const status = field(formData, 'status');
  if (!id || !['publicado', 'rechazado', 'pendiente'].includes(status)) return;
  const sql = await crm();
  if (status === 'publicado') {
    const [product] = await sql`SELECT price_cents, download_url FROM valux_products WHERE id = ${id}`;
    if (product && Number(product.price_cents) > 0 && !isPrivateAcademiaAsset(String(product.download_url || ''))) {
      redirect('/dashboard/cursos/marketplace?error=archivo-privado');
    }
  }
  await sql`
    UPDATE valux_products
    SET review_status = ${status}, rejection_reason = ${field(formData, 'reason') || null}
    WHERE id = ${id}
  `;
  refresh();
}

async function uniqueSlug(title: string) {
  const sql = await crm();
  const base = slugify(title);
  let slug = base;
  let n = 1;
  while ((await sql`SELECT id FROM valux_posts WHERE slug = ${slug}`).length) {
    n += 1;
    slug = `${base.slice(0, 66)}-${n}`;
  }
  return slug;
}

async function notifyReaders(title: string, slug: string) {
  const sql = await crm();
  const rows = await sql`SELECT email FROM valux_newsletter WHERE unsubscribed_at IS NULL`;
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || '';
  const proto = h.get('x-forwarded-proto') || 'https';
  const link = host ? `${proto}://${host}/academia/blog/${slug}` : `/academia/blog/${slug}`;
  for (const row of rows) {
    const email = String((row as { email?: string }).email || '');
    await sendAcademiaMail(email, `Nueva nota: ${title}`, `Publicamos una nota en la academia:\n\n${title}\n${link}\n`);
  }
}

export async function createPost(formData: FormData) {
  await requireDashboard('contenido');
  const title = field(formData, 'title');
  if (!title) return;
  const status = field(formData, 'published') === 'on' ? 'publicado' : 'pendiente';
  const sql = await crm();
  const slug = await uniqueSlug(title);
  const cover = await storedFile(formData, 'cover', 'cover_url');
  await sql`
    INSERT INTO valux_posts (id, slug, author_id, title, excerpt, body, cover_url, status, published_at)
    VALUES (
      ${crypto.randomUUID()}, ${slug}, ${field(formData, 'author_id') || null}, ${title},
      ${field(formData, 'excerpt')}, ${field(formData, 'body')}, ${cover}, ${status},
      CASE WHEN ${status} = 'publicado' THEN now() ELSE NULL END
    )
  `;
  if (status === 'publicado') await notifyReaders(title, slug);
  refresh();
}

export async function updatePost(formData: FormData) {
  await requireDashboard('contenido');
  const id = field(formData, 'id');
  const title = field(formData, 'title');
  if (!id || !title) return;
  const sql = await crm();
  const cover = await storedFile(formData, 'cover', 'cover_url');
  await sql`
    UPDATE valux_posts
    SET title = ${title}, excerpt = ${field(formData, 'excerpt')}, body = ${field(formData, 'body')},
      cover_url = ${cover}
    WHERE id = ${id}
  `;
  refresh();
  redirect('/dashboard/cursos/blog');
}

export async function reviewPost(formData: FormData) {
  await requireDashboard('contenido');
  const id = field(formData, 'id');
  const status = field(formData, 'status');
  if (!id || !['publicado', 'rechazado', 'pendiente', 'borrador'].includes(status)) return;
  const sql = await crm();
  // La fila bloqueada hace que solo una publicación simultánea envíe el aviso.
  const [post] = await sql`
    WITH before AS (
      SELECT id, status FROM valux_posts WHERE id = ${id} FOR UPDATE
    )
    UPDATE valux_posts p
    SET status = ${status},
      rejection_reason = ${field(formData, 'reason') || null},
      published_at = CASE WHEN ${status} = 'publicado' THEN COALESCE(p.published_at, now()) ELSE p.published_at END
    FROM before WHERE p.id = before.id
    RETURNING p.title, p.slug, before.status AS previous
  `;
  if (status === 'publicado' && post?.slug && post.previous !== 'publicado') {
    await notifyReaders(String(post.title || 'Nueva nota'), String(post.slug));
  }
  refresh();
}

const APPLICATION_FIELDS = [
  'photo_url', 'birth_date', 'birth_place', 'nationality', 'identity_number', 'gender', 'marital_status',
  'address', 'phone', 'blood_type', 'height_weight', 'alt_contact', 'favorite_colors', 'favorite_food',
  'favorite_dessert', 'hobby', 'occupation', 'workplace', 'education_level', 'profession', 'org_value',
  'skills', 'social_media', 'medical_condition', 'allergies', 'signature', 'declaration_date',
] as const;

export async function submitApplication(formData: FormData) {
  const email = field(formData, 'email').toLowerCase();
  const fullName = field(formData, 'full_name');
  if (!email.includes('@') || !fullName) redirect('/academia/ficha?error=datos');
  const sql = await crm();
  const values = APPLICATION_FIELDS.map((key) => field(formData, key));
  await sql`
    INSERT INTO valux_applications (
      id, email, full_name, photo_url, birth_date, birth_place, nationality, identity_number, gender,
      marital_status, address, phone, blood_type, height_weight, alt_contact, favorite_colors, favorite_food,
      favorite_dessert, hobby, occupation, workplace, education_level, profession, org_value, skills,
      social_media, medical_condition, allergies, signature, declaration_date
    ) VALUES (
      ${crypto.randomUUID()}, ${email}, ${fullName},
      ${values[0]}, ${values[1]}, ${values[2]}, ${values[3]}, ${values[4]}, ${values[5]}, ${values[6]},
      ${values[7]}, ${values[8]}, ${values[9]}, ${values[10]}, ${values[11]}, ${values[12]}, ${values[13]},
      ${values[14]}, ${values[15]}, ${values[16]}, ${values[17]}, ${values[18]}, ${values[19]}, ${values[20]},
      ${values[21]}, ${values[22]}, ${values[23]}, ${values[24]}, ${values[25]}, ${values[26]}
    )
  `;
  refresh();
  redirect('/academia/ficha?ok=1');
}

export async function setApplicationStatus(formData: FormData) {
  await requireDashboard('contenido');
  const id = field(formData, 'id');
  const status = field(formData, 'status');
  if (!id || !['nueva', 'revision', 'aceptada', 'rechazada'].includes(status)) return;
  const sql = await crm();
  if (status === 'aceptada') {
    // Va antes de guardar el estado: si falla, se puede repetir.
    const [entry] = await sql`SELECT email, full_name FROM valux_applications WHERE id = ${id} AND status <> 'aceptada'`;
    if (entry?.email && entry.full_name) await ensurePerson(String(entry.email), String(entry.full_name), 'asociado');
  }
  const queued = await sql`
    WITH before AS (
      SELECT id, status FROM valux_applications WHERE id = ${id} FOR UPDATE
    ), updated AS (
      UPDATE valux_applications a SET status = ${status}, notes = ${field(formData, 'notes') || null}
      FROM before WHERE a.id = before.id
      RETURNING a.email, a.full_name, a.status, before.status AS previous
    )
    INSERT INTO academia_mail_queue (id, email, subject, body)
    SELECT gen_random_uuid()::text, email, 'Tu ficha fue aceptada',
      'Hola ' || full_name || ',\n\nLa junta aceptó tu ficha. Ya estás como asociado en la academia.\n'
    FROM updated WHERE status = 'aceptada' AND previous <> 'aceptada' AND email <> '' AND full_name <> ''
    RETURNING id
  `;
  for (const row of queued) await sendQueuedAcademiaMail(String(row.id));
  refresh();
}

export async function setSubscriptionStatus(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  const status = field(formData, 'status');
  if (!id || !['activa', 'cancelada', 'vencida'].includes(status)) return;
  const sql = await crm();
  if (status === 'cancelada') {
    // Cancelar en el panel corta el acceso y el cobro en la pasarela.
    const rows = await sql`SELECT gateway_id FROM valux_subscriptions WHERE id = ${id}`;
    const gatewayId = (rows[0] as { gateway_id?: string } | undefined)?.gateway_id || '';
    try {
      await stopRenewal(gatewayId, true);
    } catch (error) {
      console.error('[academia] cancelar suscripción:', error);
      redirect('/dashboard/cursos/suscripcion?error=cancelar');
    }
  }
  const changed = await sql`UPDATE valux_subscriptions SET status = ${status} WHERE id = ${id} RETURNING person_id`;
  if (status !== 'activa' && changed.length) {
    await subscriptionCanceled(id, String((changed[0] as { person_id?: string }).person_id || ''), 'panel');
  }
  refresh();
}

export async function buildPayouts(formData: FormData) {
  await requireDashboard('finanzas');
  const period = field(formData, 'period') || periodYm();
  if (!validPeriodYm(period)) return;
  await computePayouts(period);
  refresh();
}

export async function saveCoupon(formData: FormData) {
  await requireDashboard('finanzas');
  const code = cleanCode(field(formData, 'code'));
  const percent = Math.max(0, Math.min(100, Math.round(Number(field(formData, 'percent')) || 0)));
  const amount = cents(field(formData, 'amount'));
  if (!code || (!percent && !amount)) redirect('/dashboard/cursos/cupones?error=datos');
  const maxRaw = Math.round(Number(field(formData, 'max_uses')));
  const maxUses = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : null;
  const endsRaw = field(formData, 'expires_at');
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(endsRaw) ? new Date(`${endsRaw}T23:59:59-06:00`).toISOString() : null;
  const active = field(formData, 'editing') ? field(formData, 'active') === '1' : true;
  const sql = await crm();
  await sql`
    INSERT INTO valux_coupons (code, percent, amount_cents, course_id, max_uses, expires_at, active)
    VALUES (${code}, ${percent}, ${percent ? 0 : amount}, ${field(formData, 'course_id') || null}, ${maxUses}, ${expires}, ${active})
    ON CONFLICT (code) DO UPDATE SET
      percent = EXCLUDED.percent, amount_cents = EXCLUDED.amount_cents, course_id = EXCLUDED.course_id,
      max_uses = EXCLUDED.max_uses, expires_at = EXCLUDED.expires_at, active = EXCLUDED.active
  `;
  refresh();
  redirect('/dashboard/cursos/cupones');
}

export async function saveContract(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  const raw = field(formData, 'kind');
  const kind = raw === 'porcentaje' || raw === 'honorario' ? raw : 'general';
  if (!id) return;
  const percentRaw = Number(field(formData, 'percent'));
  const percent = kind === 'porcentaje' && Number.isFinite(percentRaw) ? Math.max(0, Math.min(100, Math.round(percentRaw))) : null;
  const fee = kind === 'honorario' ? cents(field(formData, 'fee')) : 0;
  const refund = field(formData, 'refund') === 'academia' ? 'academia' : 'descontar';
  const sql = await crm();
  await sql`
    UPDATE valux_people
    SET contract_kind = ${kind}, contract_percent = ${percent}, contract_fee_cents = ${fee},
      contract_refund = ${refund}, contract_terms = ${field(formData, 'terms')}
    WHERE id = ${id}
  `;
  refresh();
}

export async function markPayout(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  if (!paypalConfigured()) {
    await sql`
      UPDATE valux_payouts SET status = 'transferida', transferred_at = now(), notes = ${field(formData, 'notes') || null}
      WHERE id = ${id} AND status = 'pendiente' AND amount_cents > 0
    `;
    refresh();
    return;
  }

  // Reservar la fila también impide que un recálculo cambie el importe durante el envío.
  const token = crypto.randomUUID();
  const mode = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
  const rows = await sql`
    UPDATE valux_payouts y SET status = 'en revisión',
      paypal_receiver = TRIM(p.paypal_email), paypal_usd_cents = ROUND(y.amount_cents::numeric / ${USD_HNL_RATE})::integer,
      paypal_mode = ${mode}, paypal_account_fingerprint = ${paypalAccountFingerprint()}, paypal_started_at = now(),
      paypal_lock_token = ${token}, paypal_lock_until = now() + interval '5 minutes',
      notes = 'Envío iniciado. Comprueba el resultado en PayPal antes de volver a pagar.'
    FROM valux_people p
    WHERE y.id = ${id} AND y.seller_id = p.id AND y.status = 'pendiente'
      AND y.paypal_started_at IS NULL AND y.paypal_batch_id IS NULL
      AND y.amount_cents > 0 AND ROUND(y.amount_cents::numeric / ${USD_HNL_RATE}) > 0
      AND NULLIF(TRIM(p.paypal_email), '') IS NOT NULL
    RETURNING y.paypal_receiver, y.paypal_usd_cents, y.paypal_batch_id
  `;
  const entry = rows[0] as { paypal_receiver: string; paypal_usd_cents: number; paypal_batch_id: string | null } | undefined;
  if (!entry) {
    await sql`UPDATE valux_payouts y SET notes = 'Falta el correo de PayPal del vendedor.' FROM valux_people p
      WHERE y.id = ${id} AND y.seller_id = p.id AND y.status = 'pendiente'
        AND NULLIF(TRIM(p.paypal_email), '') IS NULL`;
    refresh();
    return;
  }
  await resolvePaypalPayout(id, token, entry);
  refresh();
}

async function resolvePaypalPayout(id: string, token: string, entry: { paypal_receiver: string; paypal_usd_cents: number; paypal_batch_id: string | null }) {
  const sql = await crm();
  const batchId = entry.paypal_batch_id || (await sendPaypalPayout({ payoutId: id, email: entry.paypal_receiver, usdCents: Number(entry.paypal_usd_cents) })).batchId;
  let status = '';
  if (batchId) {
    try { status = await readPaypalPayout(batchId, id); } catch { /* El lote puede no estar disponible todavía. */ }
  }
  const note = status === 'SUCCESS' ? `PayPal confirmó el pago. Lote ${batchId}.`
    : batchId ? `Lote ${batchId}; estado PayPal: ${status || 'sin confirmar'}. Comprueba el pago antes de volver a pagar.`
      : `Resultado incierto para ${entry.paypal_receiver}. Comprueba la referencia ${id} en PayPal antes de volver a pagar.`;
  await sql`
    UPDATE valux_payouts SET paypal_batch_id = COALESCE(NULLIF(${batchId}, ''), paypal_batch_id),
      status = CASE WHEN ${status} = 'SUCCESS' THEN 'transferida' ELSE status END,
      transferred_at = CASE WHEN ${status} = 'SUCCESS' THEN now() ELSE transferred_at END,
      notes = ${note}, paypal_lock_token = NULL, paypal_lock_until = NULL
    WHERE id = ${id} AND status = 'en revisión' AND paypal_lock_token = ${token}
  `;
}

export async function recoverPaypalPayout(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  if (!id || !paypalConfigured()) return;
  const token = crypto.randomUUID();
  const mode = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
  const sql = await crm();
  const rows = await sql`
    UPDATE valux_payouts SET paypal_lock_token = ${token}, paypal_lock_until = now() + interval '5 minutes'
    WHERE id = ${id} AND status = 'en revisión' AND paypal_receiver IS NOT NULL AND paypal_usd_cents > 0
      AND paypal_mode = ${mode} AND paypal_account_fingerprint = ${paypalAccountFingerprint()}
      AND (paypal_lock_until IS NULL OR paypal_lock_until < now())
      AND (paypal_batch_id IS NOT NULL OR paypal_started_at > now() - interval '29 days')
    RETURNING paypal_receiver, paypal_usd_cents, paypal_batch_id
  `;
  const entry = rows[0] as { paypal_receiver: string; paypal_usd_cents: number; paypal_batch_id: string | null } | undefined;
  if (entry) await resolvePaypalPayout(id, token, entry);
  refresh();
}

export async function reconcilePayout(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  const batchId = field(formData, 'batch_id');
  if (!id || !/^[A-Za-z0-9-]{1,100}$/.test(batchId) || !paypalConfigured()) return;
  const sql = await crm();
  try {
    const status = await readPaypalPayout(batchId, id);
    if (status === 'SUCCESS') {
      await sql`UPDATE valux_payouts SET status = 'transferida', transferred_at = now(), paypal_batch_id = ${batchId},
        notes = ${`PayPal confirmó el pago. Lote ${batchId}.`} WHERE id = ${id} AND status = 'en revisión'`;
    } else {
      await sql`UPDATE valux_payouts SET paypal_batch_id = ${batchId}, notes = ${`Estado PayPal: ${status}. Lote ${batchId}; revisa el resultado antes de volver a pagar.`}
        WHERE id = ${id} AND status = 'en revisión'`;
    }
  } catch {
    await sql`UPDATE valux_payouts SET notes = 'No se pudo verificar el lote de PayPal o no corresponde a esta liquidación.'
      WHERE id = ${id} AND status = 'en revisión'`;
  }
  refresh();
}

async function markComplete(personId: string, lessonId: string, course: { courseId: string; free: boolean }, missionPoints: number | null = null) {
  const sql = await crm();
  await sql`
    WITH enrollment AS (
      INSERT INTO lms_enrollments (id, course_id, person_id)
      SELECT ${crypto.randomUUID()}, ${course.courseId}, ${personId} WHERE ${course.free}::boolean
      ON CONFLICT (course_id, person_id) WHERE person_id IS NOT NULL DO NOTHING
    ), award AS (
      INSERT INTO lms_xp (person_id, lesson_id, xp)
      SELECT ${personId}, ${lessonId}, ${missionPoints}::integer WHERE ${missionPoints}::integer IS NOT NULL
      ON CONFLICT (person_id, lesson_id) DO NOTHING
    )
    INSERT INTO lms_progress (id, person_id, lesson_id, completed_at)
    VALUES (${crypto.randomUUID()}, ${personId}, ${lessonId}, now())
    ON CONFLICT (person_id, lesson_id) WHERE person_id IS NOT NULL DO UPDATE SET
      completed_at = COALESCE(lms_progress.completed_at, EXCLUDED.completed_at)
  `;
  await trackEvent('lesson_completed', { id: `lesson_completed:${personId}:${lessonId}`, personId, data: { lesson: lessonId } });
}

export async function completeLesson(formData: FormData) {
  const personId = await academiaPersonId();
  const lessonId = field(formData, 'lesson_id');
  if (!personId || !lessonId) redirect('/academia/entrar');
  const lesson = await lessonContext(lessonId, personId);
  if (!lesson) redirect('/academia');
  if (!lesson.allowed || !lesson.active) redirect(lesson.url);
  // Con misión, solo aprobarla completa la clase.
  if (lesson.mission && !lesson.done) redirect(`${lesson.url}?mision=pendiente#mision`);
  await markComplete(personId, lessonId, lesson);
  refresh();
  redirect(lesson.nextUrl);
}

export async function submitMission(formData: FormData) {
  const personId = await academiaPersonId();
  const lessonId = field(formData, 'lesson_id');
  if (!personId || !lessonId) redirect('/academia/entrar');
  const lesson = await lessonContext(lessonId, personId);
  if (!lesson?.mission) redirect(lesson?.url || '/academia');
  if (!lesson.allowed || !lesson.active) redirect(lesson.url);
  if (lesson.mission.kind === 'assignment') redirect(`${lesson.url}#mision`);
  const result = gradeMission(lesson.mission, (key) => field(formData, key));
  await trackEvent('mission_submitted', { personId, data: { lesson: lessonId, kind: lesson.mission.kind, correct: result.correct, total: result.total } });
  if (!result.passed) {
    // Lo que marcó vuelve a la página para no hacerle responder todo de nuevo.
    const mission = lesson.mission;
    const picks = mission.kind === 'quiz'
      ? mission.questions.map((_, index) => field(formData, `q${index}`)).join('.')
      : mission.items.map((_, index) => (field(formData, `item${index}`) === '1' ? '1' : '0')).join('.');
    redirect(`${lesson.url}?mision=${result.correct}-${result.total}&r=${encodeURIComponent(picks)}#mision`);
  }
  await markComplete(personId, lessonId, lesson, lesson.points);
  await trackEvent('mission_validated', { id: `mission_validated:${personId}:${lessonId}`, personId, data: { lesson: lessonId, xp: lesson.points } });
  refresh();
  redirect(`${lesson.url}?mision=ok#mision`);
}

// El reto se verifica en el servidor y el bono entra una sola vez (llave reto + persona).
export async function claimChallenge(formData: FormData) {
  const personId = await academiaPersonId();
  if (!personId) redirect('/academia/entrar');
  const challenge = await getChallenge(field(formData, 'id'));
  const open = challenge && challenge.active && (!challenge.ends_at || new Date(challenge.ends_at).getTime() > Date.now());
  if (!challenge || !open) redirect('/academia/retos?error=cerrado');
  const progress = await challengeProgress(personId, challenge);
  if (!progress.met) redirect('/academia/retos?error=falta');
  const sql = await crm();
  const claimed = await sql`
    INSERT INTO lms_challenge_claims (challenge_id, person_id, xp)
    VALUES (${challenge.id}, ${personId}, ${challenge.bonus_xp})
    ON CONFLICT (challenge_id, person_id) DO NOTHING
    RETURNING xp
  `;
  if (claimed.length) {
    await trackEvent('reward_unlocked', { id: `reward_unlocked:${challenge.id}:${personId}`, personId, data: { challenge: challenge.id, xp: challenge.bonus_xp } });
  }
  refresh();
  redirect('/academia/retos?ok=1');
}

export async function recordSale(formData: FormData) {
  await requireDashboard('finanzas');
  const person = await getPersonByEmail(field(formData, 'email'));
  const name = person?.name || field(formData, 'name');
  const email = person?.email || field(formData, 'email');
  const kind = field(formData, 'kind') as GrantKind;
  if (!['curso', 'producto', 'suscripcion'].includes(kind)) return;
  // Una membresía manual siempre lleva plan: sin plan el nivel de acceso no estaría definido.
  const plan = kind === 'suscripcion' ? await getPlan(field(formData, 'plan_id')) : null;
  if (kind === 'suscripcion' && !plan) redirect('/dashboard/cursos/ventas?error=plan');
  const itemId = kind === 'producto' ? field(formData, 'product_id') : kind === 'curso' ? field(formData, 'course_id') : plan?.id;
  await grantAccess({
    kind,
    itemId: itemId || null,
    name,
    email,
    months: Number(field(formData, 'months')) || 1,
  });
  refresh();
  if (kind === 'suscripcion') redirect('/dashboard/cursos/suscripcion');
  redirect('/dashboard/cursos/ventas');
}

export async function savePlan(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  const name = field(formData, 'name');
  if (!id || !name) return;
  const sql = await crm();
  await sql`
    UPDATE valux_plans SET
      name = ${name},
      price_cents = ${cents(field(formData, 'price'))},
      benefits = ${field(formData, 'benefits')},
      active = ${field(formData, 'active') === '1'}
    WHERE id = ${id}
  `;
  refresh();
}

// Reembolso hecho fuera de Stripe (transferencia) o decidido a mano: quita el acceso de esa venta.
export async function refundSale(formData: FormData) {
  await requireDashboard('finanzas');
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  const rows = await sql`SELECT paypal_order_id FROM valux_sales WHERE id = ${id}`;
  const ref = (rows[0] as { paypal_order_id?: string | null } | undefined)?.paypal_order_id || '';
  await revokeSales([id, ref], 'manual');
  refresh();
  redirect('/dashboard/cursos/ventas');
}
