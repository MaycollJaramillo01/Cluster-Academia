'use server';

import { processCampaignSends, queueCampaign } from './campaigns';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { operationsEnabled, queueAutomations, startAutomations } from './automations';
import { crm } from './db';
import { requireDashboard } from './session';
import { deliverEmail, deliverSms, deliverWhatsapp } from './deliver';
import { domainHasAuth, domainHasMail } from './dns';
import type { SiteBlock } from './types';
import { saveFollowUp, validFollowUp } from './pipeline';
import { createPaypalOrder, paypalConfigured } from '@/lib/valux/paypal';
import { createStripeCheckout, paymentReady, stripeConfigured } from '@/lib/valux/stripe';

function field(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function cents(formData: FormData, key: string) {
  const value = Number(field(formData, key).replace(',', '.'));
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100);
}

function refresh() {
  revalidatePath('/dashboard', 'layout');
}

function unique(error: unknown) {
  return /duplicate|unique/i.test(String(error));
}

function slugify(value: string) {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return slug || 'circulo';
}

function parseCsv(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const cells: string[] = [];
      let current = '';
      let quoted = false;
      for (const char of line) {
        if (char === '"') quoted = !quoted;
        else if (char === ',' && !quoted) {
          cells.push(current.trim());
          current = '';
        } else current += char;
      }
      cells.push(current.trim());
      return cells;
    });
}

async function tagIdFor(name: string) {
  const sql = await crm();
  const rows = await sql`
    INSERT INTO tags (id, name)
    VALUES (${crypto.randomUUID()}, ${name})
    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `;
  return String((rows[0] as { id: string }).id);
}

export async function createContact(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  const email = field(formData, 'email').toLowerCase();
  if (!name || !email.includes('@')) return { error: 'Indica el nombre y un correo válido.' };
  const sql = await crm();
  const id = crypto.randomUUID();
  try {
    await sql`
      INSERT INTO contacts (id, name, email, phone, country, membership, source)
      VALUES (
        ${id}, ${name}, ${email}, ${field(formData, 'phone') || null}, ${field(formData, 'country') || null},
        ${field(formData, 'membership') || null}, 'manual'
      )
    `;
  } catch (error) {
    if (unique(error)) return { error: 'Ese correo ya pertenece a otro contacto.' };
    throw error;
  }
  const tag = field(formData, 'tag');
  if (tag) {
    const idTag = await tagIdFor(tag);
    await sql`INSERT INTO contact_tags (contact_id, tag_id) VALUES (${id}, ${idTag}) ON CONFLICT DO NOTHING`;
  }
  await startAutomations(id);
  return { path: `/dashboard/contactos/${encodeURIComponent(id)}` };
}

export async function updateContact(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const name = field(formData, 'name');
  const email = field(formData, 'email').toLowerCase();
  if (!id || !name || !email.includes('@')) return { error: 'Completa los campos obligatorios.' };
  const sql = await crm();
  try {
    await sql`
      UPDATE contacts SET
        name = ${name},
        email = ${email},
        phone = ${field(formData, 'phone') || null},
        country = ${field(formData, 'country') || null},
        address = ${field(formData, 'address') || null},
        city = ${field(formData, 'city') || null},
        state = ${field(formData, 'state') || null},
        postal_code = ${field(formData, 'postal_code') || null},
        membership = ${field(formData, 'membership') || null},
        sales_experience = ${field(formData, 'sales_experience') || null}
      WHERE id = ${id}
    `;
  } catch (error) {
    if (unique(error)) return { error: 'Ese correo ya pertenece a otro contacto.' };
    throw error;
  }
  return { path: '' };
}

export async function deleteContact(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return { error: 'Completa los campos obligatorios.' };
  const sql = await crm();
  await sql`DELETE FROM contacts WHERE id = ${id}`;
  return { path: '/dashboard/contactos' };
}

export async function addNote(formData: FormData) {
  await requireDashboard();
  const contactId = field(formData, 'contact_id');
  const body = field(formData, 'body');
  if (!contactId || !body) return { error: 'Completa los campos obligatorios.' };
  const sql = await crm();
  await sql`INSERT INTO notes (id, contact_id, body) VALUES (${crypto.randomUUID()}, ${contactId}, ${body})`;
  return { path: '' };
}

export async function deleteNote(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return { error: 'Completa los campos obligatorios.' };
  const sql = await crm();
  await sql`DELETE FROM notes WHERE id = ${id}`;
  return { path: '' };
}

export async function tagContacts(formData: FormData) {
  await requireDashboard();
  const ids = field(formData, 'ids').split(',').map((item) => item.trim()).filter(Boolean);
  const tag = field(formData, 'tag');
  if (!ids.length || !tag) return { error: 'Completa los campos obligatorios.' };
  const sql = await crm();
  const idTag = await tagIdFor(tag);
  for (const contactId of ids) {
    await sql`INSERT INTO contact_tags (contact_id, tag_id) VALUES (${contactId}, ${idTag}) ON CONFLICT DO NOTHING`;
  }
  return { path: '' };
}

export async function importContacts(formData: FormData) {
  await requireDashboard();
  const rows = parseCsv(await csvText(formData));
  if (!rows.length) return { error: 'El archivo no contiene contactos.' };
  const named = columnMap(rows[0]);
  const start = named ? 1 : 0;
  const pending = rows.slice(start);
  const limited = pending.slice(0, 5000);
  const sql = await crm();
  let imported = 0;
  for (const cells of limited) {
    const name = cellAt(cells, named ? named.name : 0);
    const email = cellAt(cells, named ? named.email : 1).toLowerCase();
    if (!name || !email.includes('@')) continue;
    const phone = cellAt(cells, named ? named.phone : 2);
    const country = cellAt(cells, named ? named.country : 3);
    const tag = cellAt(cells, named ? named.tag : 4);
    const inserted = await sql`
      INSERT INTO contacts (id, name, email, phone, country, source)
      VALUES (${crypto.randomUUID()}, ${name}, ${email}, ${phone || null}, ${country || null}, 'importacion')
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;
    if (!inserted.length) continue;
    imported += 1;
    if (tag) {
      const idTag = await tagIdFor(tag);
      await sql`
        INSERT INTO contact_tags (contact_id, tag_id)
        VALUES (${String((inserted[0] as { id: string }).id)}, ${idTag})
        ON CONFLICT DO NOTHING
      `;
    }
    if (operationsEnabled()) await queueAutomations(String((inserted[0] as { id: string }).id));
  }
  const tope = pending.length > limited.length ? '&tope=1' : '';
  return { path: `/dashboard/contactos?importados=${imported}${tope}` };
}

async function csvText(formData: FormData) {
  const file = formData.get('file');
  if (file instanceof File && file.size > 0 && file.size <= 2_000_000) {
    return (await file.text()).replace(/^\uFEFF/, '');
  }
  return field(formData, 'csv');
}

function columnMap(header: string[]) {
  const cells = header.map(normalizeHeader);
  const name = cells.findIndex((cell) => cell === 'nombre' || cell === 'name');
  const email = cells.findIndex((cell) => cell === 'email' || cell === 'correo' || cell === 'e-mail');
  if (name < 0 || email < 0) return null;
  return {
    name,
    email,
    phone: cells.findIndex((cell) => cell === 'telefono' || cell === 'phone'),
    country: cells.findIndex((cell) => cell === 'pais' || cell === 'country'),
    tag: cells.findIndex((cell) => cell === 'etiqueta' || cell === 'tag' || cell === 'tags'),
  };
}

function normalizeHeader(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function cellAt(cells: string[], index: number) {
  if (index < 0) return '';
  return cells[index]?.trim() || '';
}

export async function createProperty(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  const format = field(formData, 'format') || 'Texto';
  if (!name) return;
  const sql = await crm();
  await sql`
    INSERT INTO property_defs (id, name, format, built_in)
    VALUES (${crypto.randomUUID()}, ${name}, ${format}, false)
    ON CONFLICT (name) DO NOTHING
  `;
  refresh();
}

export async function createMembership(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const sql = await crm();
  await sql`INSERT INTO memberships (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`;
  refresh();
}

export async function createTag(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  await tagIdFor(name);
  refresh();
}

export async function createEvent(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const duration = Number(field(formData, 'duration'));
  const sql = await crm();
  await sql`
    INSERT INTO booking_events (id, name, duration_min, description)
    VALUES (${crypto.randomUUID()}, ${name}, ${Number.isFinite(duration) && duration > 0 ? duration : null}, ${field(formData, 'description') || null})
  `;
  refresh();
}

export async function deleteEvent(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM booking_events WHERE id = ${id}`;
  refresh();
}

export async function createOperator(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const sql = await crm();
  await sql`INSERT INTO operators (id, name, email) VALUES (${crypto.randomUUID()}, ${name}, ${field(formData, 'email') || null})`;
  refresh();
}

export async function deleteOperator(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM operators WHERE id = ${id}`;
  refresh();
}

export async function createService(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const duration = Number(field(formData, 'duration')) || 30;
  const sql = await crm();
  await sql`
    INSERT INTO services (id, name, duration_min, price_cents)
    VALUES (${crypto.randomUUID()}, ${name}, ${duration}, ${cents(formData, 'price')})
  `;
  refresh();
}

export async function deleteService(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM services WHERE id = ${id}`;
  refresh();
}

export async function createBooking(formData: FormData) {
  await requireDashboard();
  const title = field(formData, 'title');
  const date = field(formData, 'date');
  const time = field(formData, 'time') || '09:00';
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
  const start = new Date(`${date}T${time}:00-06:00`);
  if (Number.isNaN(start.getTime())) return;
  if (new Date(start.getTime() - 6 * 60 * 60 * 1000).toISOString().slice(0, 16) !== `${date}T${time}`) return;
  const sql = await crm();
  const contactId = field(formData, 'contact_id') || null;
  const eventId = field(formData, 'event_id') || null;
  const serviceId = field(formData, 'service_id') || null;
  const operatorId = field(formData, 'operator_id') || null;
  const [durations] = await sql`SELECT
    (SELECT duration_min FROM booking_events WHERE id = ${eventId}) AS event_duration,
    (SELECT duration_min FROM services WHERE id = ${serviceId}) AS service_duration,
    EXISTS (SELECT 1 FROM booking_events WHERE id = ${eventId}) AS event_exists,
    EXISTS (SELECT 1 FROM services WHERE id = ${serviceId}) AS service_exists`;
  if ((eventId && !durations.event_exists) || (serviceId && !durations.service_exists)) {
    redirect(`/dashboard/citas/agenda?month=${date.slice(0, 7)}&day=${date}&error=opcion`);
  }
  const duration = Number(durations.service_duration ?? durations.event_duration ?? 60);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 1440) {
    redirect(`/dashboard/citas/agenda?month=${date.slice(0, 7)}&day=${date}&error=duracion`);
  }
  const end = new Date(start.getTime() + duration * 60 * 1000);
  const bookingId = crypto.randomUUID();
  const [, inserted] = await sql.transaction((tx) => [
    tx`SELECT pg_advisory_xact_lock(hashtextextended('crm:booking:' || ${operatorId}::text, 0)) WHERE ${operatorId}::text IS NOT NULL`,
    tx`INSERT INTO bookings (id, event_id, service_id, operator_id, contact_id, title, starts_at, ends_at, status, notification_status)
      SELECT ${bookingId}, ${eventId}, ${serviceId}, ${operatorId}, ${contactId}, ${title}, ${start.toISOString()}, ${end.toISOString()}, 'confirmada',
        CASE WHEN EXISTS (SELECT 1 FROM contacts WHERE id = ${contactId} AND NULLIF(email, '') IS NOT NULL) THEN 'enviando' ELSE NULL END
      WHERE ${operatorId}::text IS NULL OR NOT EXISTS (
        SELECT 1 FROM bookings WHERE operator_id = ${operatorId} AND status = 'confirmada'
          AND starts_at < ${end.toISOString()}::timestamptz AND ends_at > ${start.toISOString()}::timestamptz
      ) RETURNING id`,
  ]);
  if (!inserted.length) redirect(`/dashboard/citas/agenda?month=${date.slice(0, 7)}&day=${date}&error=solapada`);
  if (contactId) {
    const people = await sql`SELECT name, email FROM contacts WHERE id = ${contactId}`;
    const person = people[0] as { name?: string; email?: string } | undefined;
    if (person?.email) {
      const notified = await deliverEmail(
        person.email,
        `Cita: ${title}`,
        `Hola ${person.name || ''},\n\nQuedó confirmada: ${title}.\n${date} a las ${time} (hora de Honduras).\n`,
        { filename: 'cita.ics', content: calendarFile(bookingId, title, start, end) },
      );
      await sql`UPDATE bookings SET notification_status = ${notified ? 'aceptada' : 'revision'} WHERE id = ${bookingId}`;
    }
  }
  refresh();
}

export async function cancelBooking(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`UPDATE bookings SET status = 'cancelada' WHERE id = ${id}`;
  refresh();
}

export async function createCampaign(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name') || 'Campaña sin nombre';
  const channel = field(formData, 'channel') === 'mensaje' ? 'mensaje' : 'email';
  const kind = field(formData, 'kind') === 'ab' ? 'ab' : 'regular';
  const id = crypto.randomUUID();
  const sql = await crm();
  await sql`
    INSERT INTO campaigns (id, name, channel, kind, status)
    VALUES (${id}, ${name}, ${channel}, ${kind}, 'borrador')
  `;
  refresh();
  redirect(`/dashboard/mensajes/campanas/${id}`);
}

export async function saveCampaign(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const name = field(formData, 'name');
  if (!id || !name) return;
  const status = field(formData, 'status') === 'enviada' ? 'enviada' : 'borrador';
  const channel = field(formData, 'channel') === 'mensaje' ? 'mensaje' : 'email';
  const kind = field(formData, 'kind') === 'ab' ? 'ab' : 'regular';
  const sql = await crm();
  const previous = await sql`SELECT sent_at, dispatch_started_at, dispatch_name, dispatch_channel, dispatch_kind, dispatch_subject, dispatch_body FROM campaigns WHERE id = ${id}`;
  const saved = previous[0] as { sent_at?: unknown; dispatch_started_at?: unknown; dispatch_name?: string; dispatch_channel?: string;
    dispatch_kind?: string; dispatch_subject?: string | null; dispatch_body?: string | null } | undefined;
  if (!saved) return;
  const alreadySent = Boolean(saved.sent_at);
  if (saved.dispatch_started_at && (saved.dispatch_name !== name || saved.dispatch_channel !== channel || saved.dispatch_kind !== kind ||
      saved.dispatch_subject !== (field(formData, 'subject') || null) || saved.dispatch_body !== (field(formData, 'body') || null))) {
    redirect(`/dashboard/mensajes/campanas/${id}?error=bloqueada`);
  }
  let sent = 0;
  if (status === 'enviada' && !alreadySent) {
    const queued = await queueCampaign(id, channel, { name, kind, subject: field(formData, 'subject') || name, body: field(formData, 'body') || null });
    if (!queued.ready) redirect(`/dashboard/mensajes/campanas/${id}?error=${queued.reason}`);
    const first = await processCampaignSends(40, id);
    if (queued.queued > 0 && first.sent === 0) {
      const active = await sql`SELECT 1 FROM campaign_sends WHERE campaign_id = ${id}
        AND status IN ('pendiente', 'enviando', 'enviado') LIMIT 1`;
      if (!active.length) redirect(`/dashboard/mensajes/campanas/${id}?error=envio`);
    }
    sent = queued.queued;
  }
  await sql`
    UPDATE campaigns SET
      name = CASE WHEN dispatch_started_at IS NULL THEN ${name} ELSE dispatch_name END,
      channel = CASE WHEN dispatch_started_at IS NULL THEN ${channel} ELSE dispatch_channel END,
      kind = CASE WHEN dispatch_started_at IS NULL THEN ${kind} ELSE dispatch_kind END,
      subject = CASE WHEN dispatch_started_at IS NULL THEN ${field(formData, 'subject') || null} ELSE dispatch_subject END,
      body = CASE WHEN dispatch_started_at IS NULL THEN ${field(formData, 'body') || null} ELSE dispatch_body END,
      status = CASE WHEN dispatch_started_at IS NULL THEN ${status} ELSE 'enviada' END,
      audience = CASE WHEN ${status} = 'enviada' AND sent_at IS NULL THEN ${sent} ELSE audience END,
      sent_at = CASE WHEN ${status} = 'enviada' AND sent_at IS NULL THEN now() ELSE sent_at END
    WHERE id = ${id}
  `;
  refresh();
}

export async function resolveDeliveryReview(formData: FormData) {
  const session = await requireDashboard('crm');
  const kind = field(formData, 'kind');
  const id = field(formData, 'id');
  const decision = field(formData, 'decision');
  if (!id || field(formData, 'checked') !== 'on' || !['confirmar', 'reintentar'].includes(decision)) return;
  const sql = await crm();
  const auditId = crypto.randomUUID();
  if (kind === 'campana') {
    await sql`
      WITH changed AS (
        UPDATE campaign_sends SET status = ${decision === 'confirmar' ? 'enviado' : 'pendiente'}, sent_at = now()
        WHERE id = ${id} AND status = 'revision' RETURNING id
      ) INSERT INTO crm_delivery_reviews (id, kind, record_id, decision, actor)
      SELECT ${auditId}, ${kind}, id, ${decision}, ${session.email} FROM changed
    `;
  } else if (kind === 'postulacion') {
    await sql`
      WITH changed AS (
        UPDATE careers_notification_jobs SET status = ${decision === 'confirmar' ? 'enviado' : 'pendiente'},
          claim_token = NULL, locked_until = NULL, updated_at = now()
        WHERE application_id = ${id} AND status = 'revision' RETURNING application_id
      ) INSERT INTO crm_delivery_reviews (id, kind, record_id, decision, actor)
      SELECT ${auditId}, ${kind}, application_id, ${decision}, ${session.email} FROM changed
    `;
  } else if (kind === 'automatizacion') {
    await sql`
      WITH changed AS (
        UPDATE automation_jobs j SET delivery_state = 'pendiente', claim_token = NULL, locked_until = NULL,
          run_at = now(), last_error = NULL,
          step_index = CASE WHEN ${decision} = 'confirmar' THEN step_index + 1 ELSE step_index END
        WHERE id = ${id} AND delivery_state = 'revision' AND EXISTS (
          SELECT 1 FROM automation_deliveries d WHERE d.job_id = j.id AND d.step_index = j.step_index AND d.status = 'revision'
        ) RETURNING id, CASE WHEN ${decision} = 'confirmar' THEN step_index - 1 ELSE step_index END AS reviewed_step
      ), updated AS (
        UPDATE automation_deliveries d SET status = ${decision === 'confirmar' ? 'confirmado' : 'retry'}, updated_at = now()
        FROM changed c WHERE d.job_id = c.id AND d.step_index = c.reviewed_step RETURNING d.job_id, d.step_index
      ) INSERT INTO crm_delivery_reviews (id, kind, record_id, step_index, decision, actor)
      SELECT ${auditId}, ${kind}, job_id, step_index, ${decision}, ${session.email} FROM updated
    `;
  }
  refresh();
}

export async function confirmDeliveryReview(formData: FormData) {
  formData.set('decision', 'confirmar');
  await resolveDeliveryReview(formData);
}

export async function retryDeliveryReview(formData: FormData) {
  formData.set('decision', 'reintentar');
  await resolveDeliveryReview(formData);
}

export async function deleteCampaign(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM campaigns WHERE id = ${id}`;
  refresh();
  redirect('/dashboard/mensajes/campanas');
}

export async function createAutomation(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const id = crypto.randomUUID();
  const sql = await crm();
  await sql`INSERT INTO automations (id, name, status, goal) VALUES (${id}, ${name}, 'borrador', ${field(formData, 'goal') || null})`;
  refresh();
  redirect(`/dashboard/mensajes/automatizaciones/${id}`);
}

export async function addAutomationStep(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const detail = field(formData, 'detail');
  const kind = field(formData, 'kind');
  const allowed = ['email', 'espera', 'etiqueta', 'whatsapp'] as const;
  if (!id || !detail || !allowed.includes(kind as (typeof allowed)[number])) return;
  const step = { id: crypto.randomUUID(), kind: kind as (typeof allowed)[number], detail };
  const sql = await crm();
  await sql`UPDATE automations SET steps = (steps::jsonb || ${JSON.stringify([step])}::jsonb)::text, status = 'activa' WHERE id = ${id}`;
  refresh();
}

export async function deleteAutomationStep(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const stepId = field(formData, 'step_id');
  if (!id || !stepId) return;
  const sql = await crm();
  await sql`UPDATE automations SET steps = COALESCE((
    SELECT jsonb_agg(item.value ORDER BY item.ord) FROM jsonb_array_elements(automations.steps::jsonb)
      WITH ORDINALITY AS item(value, ord) WHERE item.value->>'id' IS DISTINCT FROM ${stepId}
  ), '[]'::jsonb)::text WHERE id = ${id}`;
  refresh();
}

export async function deleteAutomation(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM automations WHERE id = ${id}`;
  refresh();
  redirect('/dashboard/mensajes/automatizaciones');
}

export async function createSubscriber(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  const email = field(formData, 'email').toLowerCase();
  if (!name || !email.includes('@')) return;
  const sql = await crm();
  await sql`
    INSERT INTO subscribers (id, name, email)
    VALUES (${crypto.randomUUID()}, ${name}, ${email})
    ON CONFLICT (email) DO NOTHING
  `;
  refresh();
}

export async function unsubscribe(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`UPDATE subscribers SET status = 'unsubscribed' WHERE id = ${id}`;
  refresh();
}

export async function createTemplate(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const sql = await crm();
  await sql`
    INSERT INTO email_templates (id, name, subject, preview, kind)
    VALUES (${crypto.randomUUID()}, ${name}, ${field(formData, 'subject') || null}, ${field(formData, 'preview') || null}, 'mine')
  `;
  refresh();
}

export async function deleteTemplate(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM email_templates WHERE id = ${id} AND kind = 'mine'`;
  refresh();
}

export async function toggleSystemEmail(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`UPDATE system_emails SET enabled = NOT enabled WHERE id = ${id}`;
  refresh();
}

export async function addDomain(formData: FormData) {
  await requireDashboard();
  const domain = field(formData, 'domain').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!domain.includes('.')) return;
  const sql = await crm();
  await sql`
    INSERT INTO sending_domains (id, domain)
    VALUES (${crypto.randomUUID()}, ${domain})
    ON CONFLICT (domain) DO NOTHING
  `;
  refresh();
}

export async function verifyDomain(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const which = field(formData, 'which');
  if (!id) return;
  const sql = await crm();
  const rows = await sql`SELECT domain FROM sending_domains WHERE id = ${id}`;
  const domain = String((rows[0] as { domain?: string } | undefined)?.domain || '');
  if (!domain) return;
  const ok = which === 'auth' ? await domainHasAuth(domain) : await domainHasMail(domain);
  if (!ok) redirect(`/dashboard/mensajes/ajustes?dns=${which === 'auth' ? 'auth' : 'correo'}`);
  if (which === 'auth') await sql`UPDATE sending_domains SET auth_verified = true WHERE id = ${id}`;
  else await sql`UPDATE sending_domains SET email_verified = true WHERE id = ${id}`;
  refresh();
}

export async function saveBrand(formData: FormData) {
  await requireDashboard();
  const company = field(formData, 'company_name');
  const address = field(formData, 'address');
  const sender = field(formData, 'sender_name');
  if (!company || !address || !sender) return;
  const sql = await crm();
  await sql`
    INSERT INTO brand (id, company_name, address, sender_name, reply_to)
    VALUES (1, ${company}, ${address}, ${sender}, ${field(formData, 'reply_to') || null})
    ON CONFLICT (id) DO UPDATE SET
      company_name = EXCLUDED.company_name,
      address = EXCLUDED.address,
      sender_name = EXCLUDED.sender_name,
      reply_to = EXCLUDED.reply_to
  `;
  refresh();
}

export async function sendMessage(formData: FormData) {
  await requireDashboard();
  const contactId = field(formData, 'contact_id');
  const body = field(formData, 'body');
  const channel = field(formData, 'channel');
  const allowed = ['whatsapp', 'email', 'sms'];
  if (!contactId || !body) return;
  const sql = await crm();
  const channelName = allowed.includes(channel) ? channel : 'whatsapp';
  const people = await sql`SELECT email, phone FROM contacts WHERE id = ${contactId}`;
  const person = people[0] as { email?: string; phone?: string | null } | undefined;
  let delivered = false;
  if (channelName === 'email') delivered = await deliverEmail(person?.email || '', 'Mensaje de Cluster', body);
  if (channelName === 'sms') delivered = await deliverSms(person?.phone || '', body);
  if (channelName === 'whatsapp') delivered = await deliverWhatsapp(person?.phone || '', body);
  const flag = delivered ? 'si' : 'no';
  await sql`
    INSERT INTO messages (id, contact_id, channel, direction, body, delivered)
    VALUES (
      ${crypto.randomUUID()}, ${contactId}, ${channelName}, 'out', ${body},
      CASE WHEN ${flag} = 'si' THEN true ELSE false END
    )
  `;
  refresh();
  if (!delivered) redirect(`/dashboard/mensajes/bandeja?contacto=${contactId}&error=envio`);
}

export async function createCircle(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const sql = await crm();
  const slug = slugify(field(formData, 'slug') || name);
  try {
    await sql`
      INSERT INTO circles (id, name, slug, description, price_cents)
      VALUES (${crypto.randomUUID()}, ${name}, ${slug}, ${field(formData, 'description') || null}, ${cents(formData, 'price')})
    `;
  } catch (error) {
    if (!unique(error)) throw error;
    await sql`
      INSERT INTO circles (id, name, slug, description, price_cents)
      VALUES (
        ${crypto.randomUUID()}, ${name}, ${`${slug}-${crypto.randomUUID().slice(0, 4)}`},
        ${field(formData, 'description') || null}, ${cents(formData, 'price')}
      )
    `;
  }
  refresh();
}

export async function addCircleMember(formData: FormData) {
  await requireDashboard();
  const circleId = field(formData, 'circle_id');
  const contactId = field(formData, 'contact_id');
  if (!circleId || !contactId) return;
  const sql = await crm();
  await sql`
    INSERT INTO circle_members (id, circle_id, contact_id, status, paid)
    VALUES (${crypto.randomUUID()}, ${circleId}, ${contactId}, 'activo', ${field(formData, 'paid') === 'on'})
    ON CONFLICT (circle_id, contact_id) DO NOTHING
  `;
  refresh();
}

export async function createPost(formData: FormData) {
  await requireDashboard();
  const author = field(formData, 'author');
  const body = field(formData, 'body');
  const kind = field(formData, 'kind') || 'muro';
  const allowed = ['muro', 'blog', 'resena', 'video', 'widget'];
  if (!author || !body) return;
  const sql = await crm();
  await sql`
    INSERT INTO community_posts (id, circle_id, author, kind, body, status)
    VALUES (
      ${crypto.randomUUID()}, ${field(formData, 'circle_id') || null}, ${author},
      ${allowed.includes(kind) ? kind : 'muro'}, ${body}, 'pendiente'
    )
  `;
  refresh();
}

export async function moderatePost(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const status = field(formData, 'status');
  if (!id || !['publicado', 'rechazado', 'pendiente'].includes(status)) return;
  const sql = await crm();
  await sql`UPDATE community_posts SET status = ${status} WHERE id = ${id}`;
  refresh();
}

export async function saveCommunitySettings(formData: FormData) {
  await requireDashboard();
  const slug = slugify(field(formData, 'url_slug') || 'community');
  const sql = await crm();
  await sql`
    INSERT INTO community_settings (id, url_slug) VALUES (1, ${slug})
    ON CONFLICT (id) DO UPDATE SET url_slug = EXCLUDED.url_slug
  `;
  refresh();
}

export async function createSite(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const kind = field(formData, 'kind') === 'embudo' ? 'embudo' : 'sitio';
  const id = crypto.randomUUID();
  const sql = await crm();
  await sql`
    INSERT INTO sites (id, name, kind, status, url, blocks)
    VALUES (${id}, ${name}, ${kind}, 'borrador', ${field(formData, 'url') || null}, '[]')
  `;
  refresh();
  redirect(`/dashboard/editor?id=${id}`);
}

export async function deleteSite(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  if (!id) return;
  const sql = await crm();
  await sql`DELETE FROM sites WHERE id = ${id}`;
  refresh();
}

export async function addBlock(formData: FormData) {
  await requireDashboard();
  const siteId = field(formData, 'site_id');
  const type = field(formData, 'type');
  const text = field(formData, 'text');
  const allowed = ['nav', 'heading', 'text', 'button'] as const;
  if (!siteId || !text || !allowed.includes(type as (typeof allowed)[number])) return;
  const blocks: SiteBlock[] = [
    {
      id: crypto.randomUUID(),
      type: type as SiteBlock['type'],
      text,
      href: field(formData, 'href') || undefined,
    },
  ];
  const sql = await crm();
  await sql`UPDATE sites SET blocks = (blocks::jsonb || ${JSON.stringify(blocks)}::jsonb)::text, updated_at = now() WHERE id = ${siteId}`;
  refresh();
}

export async function moveBlock(formData: FormData) {
  await requireDashboard();
  const siteId = field(formData, 'site_id');
  const blockId = field(formData, 'block_id');
  const sql = await crm();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const [row] = await sql`SELECT blocks FROM sites WHERE id = ${siteId}`;
    if (!row) return;
    const original = String(row.blocks);
    const blocks = JSON.parse(original) as SiteBlock[];
    if (!Array.isArray(blocks)) throw new Error('Los bloques del sitio no son válidos');
    const index = blocks.findIndex((block) => block.id === blockId);
    const next = index + (field(formData, 'direction') === 'up' ? -1 : 1);
    if (index < 0 || next < 0 || next >= blocks.length) return;
    const [item] = blocks.splice(index, 1);
    blocks.splice(next, 0, item);
    const updated = await sql`UPDATE sites SET blocks = ${JSON.stringify(blocks)}, updated_at = now()
      WHERE id = ${siteId} AND blocks = ${original} RETURNING id`;
    if (updated.length) { refresh(); return; }
  }
  throw new Error('El sitio cambió simultáneamente; vuelve a intentarlo');
}

export async function deleteBlock(formData: FormData) {
  await requireDashboard();
  const siteId = field(formData, 'site_id');
  const blockId = field(formData, 'block_id');
  if (!siteId || !blockId) return;
  const sql = await crm();
  await sql`UPDATE sites SET blocks = COALESCE((
    SELECT jsonb_agg(item.value ORDER BY item.ord) FROM jsonb_array_elements(sites.blocks::jsonb)
      WITH ORDINALITY AS item(value, ord) WHERE item.value->>'id' IS DISTINCT FROM ${blockId}
  ), '[]'::jsonb)::text, updated_at = now() WHERE id = ${siteId}`;
  refresh();
}

export async function publishSite(formData: FormData) {
  await requireDashboard();
  const id = field(formData, 'id');
  const status = field(formData, 'status') === 'publicado' ? 'publicado' : 'borrador';
  if (!id) return;
  const sql = await crm();
  const publicPath = `/p/${id}`;
  await sql`
    UPDATE sites
    SET status = ${status},
      url = CASE WHEN ${status} = 'publicado' THEN COALESCE(NULLIF(url, ''), ${publicPath}) ELSE url END,
      updated_at = now()
    WHERE id = ${id}
  `;
  revalidatePath(`/p/${id}`);
  refresh();
}

export async function createProduct(formData: FormData) {
  await requireDashboard();
  const name = field(formData, 'name');
  if (!name) return;
  const sql = await crm();
  await sql`INSERT INTO products (id, name, price_cents) VALUES (${crypto.randomUUID()}, ${name}, ${cents(formData, 'price')})`;
  refresh();
}

export async function createOrder(formData: FormData) {
  await requireDashboard();
  const productId = field(formData, 'product_id');
  if (!productId) return;
  const sql = await crm();
  const amount = field(formData, 'amount') ? cents(formData, 'amount') : null;
  const priceRows = await sql`SELECT name, price_cents FROM products WHERE id = ${productId}`;
  const product = priceRows[0] as { name?: string; price_cents?: unknown } | undefined;
  const price = Number(product?.price_cents ?? 0);
  const total = amount ?? price;
  const contactId = field(formData, 'contact_id') || null;
  const received = field(formData, 'received') === 'on';
  const orderId = crypto.randomUUID();
  if (total <= 0 || received) {
    await sql`
      INSERT INTO orders (id, product_id, contact_id, amount_cents, status)
      VALUES (${orderId}, ${productId}, ${contactId}, ${total}, 'pagado')
    `;
    refresh();
    return;
  }
  const people = contactId ? await sql`SELECT name, email FROM contacts WHERE id = ${contactId}` : [];
  const person = people[0] as { name?: string; email?: string } | undefined;
  const email = person?.email || '';
  if (!paymentReady() || !email.includes('@')) {
    await sql`
      INSERT INTO orders (id, product_id, contact_id, amount_cents, status)
      VALUES (${orderId}, ${productId}, ${contactId}, ${total}, 'pendiente')
    `;
    refresh();
    redirect(`/dashboard/tienda?error=${email.includes('@') ? 'pasarela' : 'datos'}`);
  }
  const base = await origin();
  try {
    let gatewayId = '';
    let approve = '';
    if (paypalConfigured()) {
      const order = await createPaypalOrder({
        amountCents: total,
        currency: 'USD',
        description: product?.name || 'Pedido',
        returnUrl: `${base}/dashboard/tienda/retorno`,
        cancelUrl: `${base}/dashboard/tienda?error=pago`,
      });
      gatewayId = order.id;
      approve = order.approveUrl;
    } else if (stripeConfigured()) {
      const session = await createStripeCheckout({
        currency: 'usd',
        amountCents: total,
        description: product?.name || 'Pedido',
        email,
        successUrl: `${base}/dashboard/tienda/retorno?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${base}/dashboard/tienda?error=pago`,
        metadata: { order_id: orderId },
      });
      gatewayId = session.id;
      approve = session.url;
    }
    await sql`
      INSERT INTO orders (id, product_id, contact_id, amount_cents, status, gateway_id)
      VALUES (${orderId}, ${productId}, ${contactId}, ${total}, 'pendiente', ${gatewayId})
    `;
    refresh();
    redirect(approve);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    await sql`
      INSERT INTO orders (id, product_id, contact_id, amount_cents, status)
      VALUES (${orderId}, ${productId}, ${contactId}, ${total}, 'pendiente')
    `;
    refresh();
    redirect('/dashboard/tienda?error=pago');
  }
}

function followUp(data: FormData) {
  return { stage: field(data, 'stage'), owner: field(data, 'owner').toLowerCase(),
    date: field(data, 'follow_up'), step: field(data, 'next_step') };
}

export async function createOpportunity(formData: FormData) {
  await requireDashboard();
  const contactId = field(formData, 'contact_id');
  const title = field(formData, 'title');
  const id = field(formData, 'opportunity_id');
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) return 'datos' as const;
  const changes = followUp(formData);
  const value = cents(formData, 'value');
  if (!contactId || !title || !validFollowUp(changes) || value > 2147483647) return 'datos' as const;
  const sql = await crm();
  const rows = await sql`
    INSERT INTO opportunities (id, contact_id, title, stage, value_cents, source, owner_email, follow_up, next_step)
    SELECT ${id}, id, ${title}, ${changes.stage}, ${value}, 'Manual',
      ${changes.owner || null}, ${changes.date || null}::date, ${changes.step || null}
    FROM contacts WHERE id = ${contactId}
      AND (${changes.owner} = '' OR EXISTS (SELECT 1 FROM crm_staff WHERE role = 'comercial' AND email = ${changes.owner}))
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `;
  if (!rows.length && !(await sql`SELECT id FROM opportunities WHERE id = ${id} AND contact_id = ${contactId}`).length) {
    return 'datos' as const;
  }
  return 'guardado' as const;
}

export async function moveOpportunity(formData: FormData) {
  const viewer = await requireDashboard('comercial');
  const revision = field(formData, 'revision');
  const saved = revision && await saveFollowUp(viewer, field(formData, 'id'), Number(revision), followUp(formData));
  return saved ? 'guardado' as const : 'revision' as const;
}

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto') || 'http';
  return `${proto}://${host}`;
}

function calendarFile(id: string, title: string, start: Date, end: Date) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const summary = title.replace(/[\r\n]/g, ' ');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cluster//CRM//ES',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${id}@cluster.marketing`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${summary}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
