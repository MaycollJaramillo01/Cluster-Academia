import { createHmac, timingSafeEqual } from 'crypto';
import { site } from '@/lib/site';
import { crm } from './db';
import { deliverEmail, deliverSms, deliverWhatsapp, emailConfigured, smsConfigured, whatsappConfigured } from './deliver';
import { signingSecret } from './session';

// Enlace de baja firmado: el correo va en el token, así no hace falta guardar nada aparte.
function unsubscribeSignature(email: string) {
  return createHmac('sha256', signingSecret()).update(`baja:${email}`).digest('base64url');
}

export function unsubscribeToken(email: string) {
  const clean = email.trim().toLowerCase();
  return `${Buffer.from(clean).toString('base64url')}.${unsubscribeSignature(clean)}`;
}

export function readUnsubscribeToken(token: string) {
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return '';
  const email = Buffer.from(encoded, 'base64url').toString('utf8');
  const expected = Buffer.from(unsubscribeSignature(email));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? email : '';
}

function publicBase() {
  return process.env.NODE_ENV === 'production' ? site.url : process.env.LOCAL_SITE_URL || 'http://localhost:3000';
}

export function unsubscribeUrl(email: string) {
  return `${publicBase()}/api/crm/baja?t=${unsubscribeToken(email)}`;
}

// Encola a toda la audiencia. El envío lo hacen processCampaignSends y la tarea programada.
export async function queueCampaign(campaignId: string, channel: string, draft: { name: string; kind: string; subject: string; body: string | null }) {
  const sql = await crm();
  if (channel === 'email' ? !emailConfigured() : !whatsappConfigured() && !smsConfigured()) {
    return { ready: false, queued: 0, reason: channel === 'email' ? 'correo' : 'canal' };
  }
  // Una campaña conserva contenido y canal desde su primera puesta en cola.
  const [snapshot] = await sql`
    UPDATE campaigns SET
      name = CASE WHEN dispatch_started_at IS NULL THEN ${draft.name} ELSE name END,
      channel = CASE WHEN dispatch_started_at IS NULL THEN ${channel} ELSE channel END,
      kind = CASE WHEN dispatch_started_at IS NULL THEN ${draft.kind} ELSE kind END,
      subject = CASE WHEN dispatch_started_at IS NULL THEN ${draft.subject} ELSE subject END,
      body = CASE WHEN dispatch_started_at IS NULL THEN ${draft.body} ELSE body END,
      dispatch_channel = CASE WHEN dispatch_started_at IS NULL THEN ${channel} ELSE dispatch_channel END,
      dispatch_name = CASE WHEN dispatch_started_at IS NULL THEN ${draft.name} ELSE dispatch_name END,
      dispatch_kind = CASE WHEN dispatch_started_at IS NULL THEN ${draft.kind} ELSE dispatch_kind END,
      dispatch_subject = CASE WHEN dispatch_started_at IS NULL THEN ${draft.subject} ELSE dispatch_subject END,
      dispatch_body = CASE WHEN dispatch_started_at IS NULL THEN ${draft.body} ELSE dispatch_body END,
      dispatch_started_at = COALESCE(dispatch_started_at, now())
    WHERE id = ${campaignId} RETURNING dispatch_channel, dispatch_name, dispatch_kind, dispatch_subject, dispatch_body
  `;
  if (!snapshot) return { ready: false, queued: 0, reason: 'campana' };
  if (snapshot.dispatch_channel !== channel || snapshot.dispatch_name !== draft.name || snapshot.dispatch_kind !== draft.kind ||
      snapshot.dispatch_subject !== draft.subject || snapshot.dispatch_body !== draft.body) {
    return { ready: false, queued: 0, reason: 'bloqueada' };
  }
  const selected = String(snapshot.dispatch_channel || '');
  if (selected === 'email') {
    if (!emailConfigured()) return { ready: false, queued: 0, reason: 'correo' };
    await sql`
      INSERT INTO campaign_sends (id, campaign_id, channel, recipient, name)
      SELECT gen_random_uuid()::text, ${campaignId}, 'email', lower(s.email), s.name
      FROM subscribers s JOIN campaigns c ON c.id = ${campaignId}
      WHERE s.status = 'subscribed' AND s.created_at <= c.dispatch_started_at
      ON CONFLICT (campaign_id, recipient) DO NOTHING
    `;
  } else if (selected === 'mensaje') {
    const via = whatsappConfigured() ? 'whatsapp' : smsConfigured() ? 'sms' : '';
    if (!via) return { ready: false, queued: 0, reason: 'canal' };
    await sql`
      INSERT INTO campaign_sends (id, campaign_id, channel, recipient, name)
      SELECT gen_random_uuid()::text, ${campaignId}, ${via}, regexp_replace(p.phone, '[^0-9]', '', 'g'), p.name
      FROM contacts p JOIN campaigns c ON c.id = ${campaignId}
      WHERE p.phone IS NOT NULL AND length(regexp_replace(p.phone, '[^0-9]', '', 'g')) >= 8
        AND p.created_at <= c.dispatch_started_at
      ON CONFLICT (campaign_id, recipient) DO NOTHING
    `;
  } else {
    return { ready: false, queued: 0, reason: 'canal' };
  }
  const rows = await sql`SELECT count(*)::int AS total FROM campaign_sends WHERE campaign_id = ${campaignId}`;
  return { ready: true, queued: Number((rows[0] as { total?: number } | undefined)?.total) || 0, reason: '' };
}

// ponytail: lote secuencial; si las listas crecen a decenas de miles, pasar a la API batch de Resend.
export async function processCampaignSends(limit = 80, campaignId?: string) {
  const sql = await crm();
  // El proveedor puede haber aceptado un envío aunque la respuesta se pierda.
  await sql`UPDATE campaign_sends SET status = 'revision' WHERE status = 'enviando' AND sent_at < now() - interval '15 minutes'`;
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (let index = 0; index < limit; index += 1) {
    // Solo se reserva el envío que se va a procesar ahora, no todo el lote.
    const claimed = await sql`
      UPDATE campaign_sends SET status = 'enviando', sent_at = now()
      WHERE id = (
        SELECT id FROM campaign_sends WHERE status = 'pendiente'
          AND (${campaignId || ''} = '' OR campaign_id = ${campaignId || ''})
        ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
      ) RETURNING id, campaign_id, channel, recipient, name
    `;
    if (!claimed.length) break;
    const item = claimed[0] as { id: string; campaign_id: string; channel: string; recipient: string; name?: string };
    if (item.channel === 'email') {
      const [subscriber] = await sql`SELECT status FROM subscribers WHERE lower(email) = ${item.recipient} LIMIT 1`;
      if (!subscriber || subscriber.status !== 'subscribed') {
        await sql`UPDATE campaign_sends SET status = 'omitido', sent_at = now() WHERE id = ${item.id} AND status = 'enviando'`;
        skipped += 1;
        continue;
      }
    }
    const rows = await sql`SELECT
      CASE WHEN dispatch_started_at IS NULL THEN name ELSE dispatch_name END AS name,
      CASE WHEN dispatch_started_at IS NULL THEN subject ELSE dispatch_subject END AS subject,
      CASE WHEN dispatch_started_at IS NULL THEN body ELSE dispatch_body END AS body
      FROM campaigns WHERE id = ${item.campaign_id}`;
    const campaign = rows[0] as { name?: string; subject?: string; body?: string } | undefined;
    const body = String(campaign?.body || '');
    let ok = false;
    if (campaign && body) {
      if (item.channel === 'email') {
        const link = unsubscribeUrl(item.recipient);
        ok = await deliverEmail(
          item.recipient,
          String(campaign.subject || campaign.name || 'Cluster'),
          `Hola ${item.name || ''},\n\n${body}\n\n—\nSi no querés recibir más correos: ${link}\n`,
          undefined,
          { 'List-Unsubscribe': `<${link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        );
      } else if (item.channel === 'whatsapp') {
        ok = await deliverWhatsapp(item.recipient, body);
      } else if (item.channel === 'sms') {
        ok = await deliverSms(item.recipient, body);
      }
    }
    const state = ok ? 'enviado' : campaign && body ? 'revision' : 'fallido';
    await sql`UPDATE campaign_sends SET status = ${state}, sent_at = now() WHERE id = ${item.id} AND status = 'enviando'`;
    if (ok) sent += 1;
    else failed += 1;
  }
  return { sent, failed, skipped };
}
