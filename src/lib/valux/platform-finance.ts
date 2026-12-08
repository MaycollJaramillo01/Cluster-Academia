import { listCourses } from '@/lib/crm/lms';
import { confirmPayoutBatch, settlePayout } from '@/lib/valux/actions';
import { ensurePerson, computePayouts, grantAccess, revokeSales, type GrantKind } from '@/lib/valux/fulfill';
import { academyAnalytics } from '@/lib/valux/analytics';
import {
  getSettings,
  listApplications,
  listClients,
  listContracts,
  listDonations,
  listPayouts,
  listPlans,
  listProducts,
  listSales,
} from '@/lib/valux/data';
import { sendQueuedAcademiaMail } from '@/lib/valux/mail-queue';
import { periodYm, validPeriodYm } from '@/lib/valux/money';
import { paypalConfigured } from '@/lib/valux/paypal';
import { isPrivateAcademiaAsset, storedFile, storedPrivateAsset } from '@/lib/valux/upload';
import { allow, actor, OpsError } from '@/lib/valux/platform-ops';
import { crm } from '@/lib/crm/db';

function day(date: Date) {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Tegucigalpa' });
}

function validDay(value: string, fallback: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
}

export async function managedSales(personId: string, page: number) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const safePage = Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page : 1;
  const [rows, courses, products, plans] = await Promise.all([
    listSales(safePage),
    listCourses(),
    listProducts('publicado'),
    listPlans(true),
  ]);
  return {
    page: safePage,
    hasNext: rows.length > 200,
    sales: rows.slice(0, 200),
    courses: courses.map((course) => ({ id: String(course.id), title: String(course.title || '') })),
    products: products.map((product) => ({ id: product.id, title: product.title })),
    plans: plans.map((plan) => ({ id: plan.id, name: plan.name })),
  };
}

export async function recordManagedSale(personId: string, input: {
  name: string;
  email: string;
  kind: string;
  courseId?: string;
  productId?: string;
  planId?: string;
  months?: number;
}) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const kind = input.kind as GrantKind;
  if (!['curso', 'producto', 'suscripcion'].includes(kind)) throw new OpsError('Elige curso, producto o suscripción.', 400);
  const itemId = kind === 'producto' ? input.productId : kind === 'curso' ? input.courseId : input.planId;
  if (!itemId) throw new OpsError(kind === 'suscripcion' ? 'Para registrar una membresía elige el plan.' : 'Elige qué se vendió.', 400);
  try {
    await grantAccess({
      kind,
      itemId,
      name: input.name.trim(),
      email: input.email.trim(),
      months: Number(input.months) || 1,
    });
  } catch (error) {
    throw new OpsError(error instanceof Error ? error.message : 'No se pudo registrar la venta.', 400);
  }
  return { ok: true };
}

export async function refundManagedSale(personId: string, id: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  if (!id) throw new OpsError('Falta la venta.', 400);
  const sql = await crm();
  const rows = await sql`SELECT paypal_order_id FROM valux_sales WHERE id = ${id}`;
  if (!rows.length) throw new OpsError('No encontramos esa venta.', 404);
  const ref = String((rows[0] as { paypal_order_id?: string | null }).paypal_order_id || '');
  await revokeSales([id, ref].filter(Boolean), 'manual');
  return { ok: true };
}

export async function managedPayouts(personId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const [payouts, contracts, settings] = await Promise.all([listPayouts(), listContracts(), getSettings()]);
  return {
    paypal: paypalConfigured(),
    commissionPercent: settings.commission_percent,
    bankDetails: settings.bank_details,
    period: periodYm(),
    payouts,
    contracts,
  };
}

export async function buildManagedPayouts(personId: string, period: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const value = period.trim() || periodYm();
  if (!validPeriodYm(value)) throw new OpsError('El periodo tiene que ser año-mes, por ejemplo 2026-12.', 400);
  await computePayouts(value);
  return { ok: true };
}

export async function settleManagedPayout(personId: string, id: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  if (!id) throw new OpsError('Falta la liquidación.', 400);
  await settlePayout(id);
  return { ok: true };
}

export async function confirmManagedPayout(personId: string, id: string, batchId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  await confirmPayoutBatch(id, batchId.trim());
  return { ok: true };
}

export async function saveManagedContract(personId: string, input: {
  id: string;
  kind?: string;
  percent?: number | null;
  feeCents?: number;
  refund?: string;
  terms?: string;
}) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const kind = input.kind === 'porcentaje' || input.kind === 'honorario' ? input.kind : 'general';
  if (!input.id) throw new OpsError('Falta la persona.', 400);
  const percent = kind === 'porcentaje' && Number.isFinite(Number(input.percent))
    ? Math.max(0, Math.min(100, Math.round(Number(input.percent))))
    : null;
  const fee = kind === 'honorario' ? Math.max(0, Math.round(Number(input.feeCents) || 0)) : 0;
  const refund = input.refund === 'academia' ? 'academia' : 'descontar';
  const sql = await crm();
  await sql`
    UPDATE valux_people
    SET contract_kind = ${kind}, contract_percent = ${percent}, contract_fee_cents = ${fee},
      contract_refund = ${refund}, contract_terms = ${input.terms || ''}
    WHERE id = ${input.id}
  `;
  return { ok: true };
}

export async function saveManagedSettings(personId: string, input: { commission?: number; bank?: string }) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const percent = Math.max(0, Math.min(100, Math.round(Number(input.commission) || 0)));
  const sql = await crm();
  await sql`UPDATE valux_settings SET commission_percent = ${percent} WHERE id = 'valux'`;
  if (input.bank !== undefined) {
    await sql`UPDATE valux_settings SET bank_details = ${input.bank.trim() || null} WHERE id = 'valux'`;
  }
  return { ok: true, commissionPercent: percent };
}

export async function managedAnalytics(personId: string, query: { from?: string; to?: string; courseId?: string }) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  const today = day(new Date());
  const filter = {
    from: validDay(query.from || '', day(new Date(Date.now() - 29 * 86400000))),
    to: validDay(query.to || '', today),
    courseId: query.courseId || '',
  };
  const [data, courses] = await Promise.all([academyAnalytics(filter), listCourses()]);
  return {
    filter,
    courses: courses.map((course) => ({ id: String(course.id), title: String(course.title || '') })),
    ...data,
  };
}

export async function managedClients(personId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  return listClients();
}

export async function managedDonations(personId: string) {
  const who = await actor(personId);
  allow(who, 'finanzas');
  return listDonations();
}

export async function managedApplications(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const rows = await listApplications();
  const skip = new Set(['id', 'created_at', 'status', 'notes', 'full_name', 'email']);
  return rows.map((row) => {
    const details = Object.entries(row)
      .filter(([key, value]) => !skip.has(key) && value != null && String(value).trim())
      .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value instanceof Date ? value.toISOString() : String(value)}`)
      .join('\n');
    return {
      id: String(row.id || ''),
      name: String(row.full_name || ''),
      email: String(row.email || ''),
      phone: String(row.phone || ''),
      status: String(row.status || ''),
      notes: String(row.notes || ''),
      createdAt: row.created_at ? String(row.created_at) : '',
      details,
    };
  });
}

export async function reviewManagedApplication(personId: string, input: { id: string; status: string; notes?: string }) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const status = input.status;
  if (!input.id || !['nueva', 'revision', 'aceptada', 'rechazada'].includes(status)) {
    throw new OpsError('El estado de la ficha no es válido.', 400);
  }
  const sql = await crm();
  if (status === 'aceptada') {
    const [entry] = await sql`SELECT email, full_name FROM valux_applications WHERE id = ${input.id} AND status <> 'aceptada'`;
    if (entry?.email && entry.full_name) await ensurePerson(String(entry.email), String(entry.full_name), 'asociado');
  }
  const queued = await sql`
    WITH before AS (
      SELECT id, status FROM valux_applications WHERE id = ${input.id} FOR UPDATE
    ), updated AS (
      UPDATE valux_applications a SET status = ${status}, notes = ${input.notes || null}
      FROM before WHERE a.id = before.id
      RETURNING a.email, a.full_name, a.status, before.status AS previous
    )
    INSERT INTO academia_mail_queue (id, email, subject, body)
    SELECT gen_random_uuid()::text, email, 'Tu ficha fue aceptada',
      'Hola ' || full_name || ',\n\nLa junta aceptó tu ficha. Ya estás como asociado en la academia.\n'
    FROM updated WHERE status = 'aceptada' AND previous <> 'aceptada' AND email <> '' AND full_name <> ''
    RETURNING id
  `;
  for (const row of queued) await sendQueuedAcademiaMail(String((row as { id: string }).id));
  return { ok: true };
}

export async function managedProducts(personId: string) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const products = await listProducts();
  return products.map((product) => ({
    id: product.id,
    title: product.title,
    priceCents: product.price_cents,
    status: product.review_status,
    reason: product.rejection_reason,
    creator: product.creator_name,
    hasFile: isPrivateAcademiaAsset(product.download_url),
  }));
}

export async function reviewManagedProduct(personId: string, input: { id: string; status: string; reason?: string }) {
  const who = await actor(personId);
  allow(who, 'contenido');
  if (!input.id || !['publicado', 'rechazado', 'pendiente'].includes(input.status)) {
    throw new OpsError('El estado del recurso no es válido.', 400);
  }
  const sql = await crm();
  if (input.status === 'publicado') {
    const [product] = await sql`SELECT price_cents, download_url FROM valux_products WHERE id = ${input.id}`;
    if (product && Number(product.price_cents) > 0 && !isPrivateAcademiaAsset(String(product.download_url || ''))) {
      throw new OpsError('Un recurso de pago necesita un archivo privado.', 400);
    }
  }
  const rows = await sql`
    UPDATE valux_products
    SET review_status = ${input.status}, rejection_reason = ${input.reason || null}
    WHERE id = ${input.id}
    RETURNING id
  `;
  if (!rows.length) throw new OpsError('No encontramos ese recurso.', 404);
  return { ok: true };
}

export async function createManagedProduct(personId: string, form: FormData) {
  const who = await actor(personId);
  allow(who, 'contenido');
  const title = String(form.get('title') || '').trim();
  if (title.length < 2) throw new OpsError('El recurso necesita un título.', 400);
  const price = Math.max(0, Math.round((Number(form.get('price')) || 0) * 100));
  let download = '';
  try {
    download = (await storedPrivateAsset(form, 'file', 'download_url')) || '';
  } catch (error) {
    throw new OpsError(error instanceof Error ? error.message : 'No se pudo guardar el archivo.', 400);
  }
  if (price > 0 && !isPrivateAcademiaAsset(download)) throw new OpsError('Un recurso de pago necesita un archivo privado.', 400);
  const cover = await storedFile(form, 'cover', 'cover_url');
  const status = String(form.get('published') || '') === '1' ? 'publicado' : 'pendiente';
  if (status === 'publicado' && price > 0 && !isPrivateAcademiaAsset(download)) {
    throw new OpsError('Un recurso de pago necesita un archivo privado.', 400);
  }
  const sql = await crm();
  const id = crypto.randomUUID();
  await sql`
    INSERT INTO valux_products (id, creator_id, title, description, price_cents, cover_url, download_url, review_status)
    VALUES (${id}, ${who.personId}, ${title}, ${String(form.get('description') || '')}, ${price}, ${cover}, ${download}, ${status})
  `;
  return { ok: true, id };
}
