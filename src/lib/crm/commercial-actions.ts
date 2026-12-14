'use server';

import { crm } from './db';
import { requireDashboard } from './session';
import { commercialSettings } from './commercial-data';
import { parseItems, totals, type CommercialSettings } from './commercial';
import { validDay } from './sales';
import { dayKey } from './format';
import { emailConfigured, deliverEmail } from './deliver';
import { operationsEnabled } from './automations';

const conflict = { error: 'El registro cambió o ya no está disponible. Actualiza la página antes de continuar.' };
const value = (data: FormData, key: string) => String(data.get(key) ?? '').trim();
const integer = (data: FormData, key: string) => /^\d{1,9}$/.test(value(data,key)) ? Number(value(data,key)) : -1;

export async function saveCommercialSettings(data: FormData) {
  const viewer = await requireDashboard();
  const config: CommercialSettings = {
    company:value(data,'company'), signature:value(data,'signature'), terms:value(data,'terms'),
    validity:integer(data,'validity'), horizon:integer(data,'horizon'),
    rates:{ nuevo:integer(data,'nuevo'), calificado:integer(data,'calificado'), propuesta:integer(data,'propuesta') },
  };
  if (!config.company || config.company.length > 90 || config.signature.length > 300 || config.terms.length > 1500 ||
      config.validity < 1 || config.validity > 365 || config.horizon < 0 || config.horizon > 30 ||
      Object.values(config.rates).some(n => n < 0 || n > 100)) return { error: 'Revisa los valores de la configuración.' };
  const sql = await crm();
  const revision = integer(data,'revision');
  const rows = await sql`
    WITH saved AS (
      INSERT INTO sales_settings(id,config,revision)
      SELECT 1,${JSON.stringify(config)},1 WHERE ${revision}=0 OR EXISTS(SELECT 1 FROM sales_settings WHERE id=1)
      ON CONFLICT(id) DO UPDATE SET config=excluded.config,revision=sales_settings.revision+1
      WHERE sales_settings.revision=${revision} RETURNING id
    ) INSERT INTO sales_events(actor,kind,label) SELECT ${viewer.email},'ajustes',${config.company} FROM saved RETURNING id
  `;
  return rows.length ? { path:'/dashboard/embudo?vista=ajustes&listo=1' } : conflict;
}

export async function saveQuote(data: FormData) {
  const viewer = await requireDashboard('comercial');
  const sql = await crm();
  const id = value(data,'id');
  const revision = integer(data,'revision');
  const opportunity = value(data,'opportunity');
  const title = value(data,'title');
  const scope = value(data,'scope');
  const terms = value(data,'terms');
  const expires = value(data,'expires');
  const discount = integer(data,'discount');
  const items = parseItems(data);
  const issued = dayKey(new Date());
  if (!/^[a-f0-9-]{36}$/.test(id) || !title || title.length > 120 || scope.length > 2000 || terms.length > 1500 ||
    !items || discount < 0 || discount > 100 || totals(items,discount).total <= 0 || !validDay(expires) || expires < issued)
    return { error:'Comprueba el vencimiento y los conceptos. El total debe ser mayor que cero.' };
  const { config } = await commercialSettings();
  const content = JSON.stringify({ company:config.company, title, issued, expires, scope, terms, items, discount });
  if (/[^\u0020-\u007e\u00a0-\u00ffŒœŠšŸŽžƒ€…†‡‰‹›‘’“”•–—™]/u.test(content.normalize('NFC')))
    return { error:'El PDF admite texto latino. Retira emojis y caracteres especiales del contenido.' };
  const rows = await sql`
    WITH saved AS (
      INSERT INTO sales_quotes(id,opportunity_id,document)
      SELECT ${id},o.id,(${content}::jsonb || jsonb_build_object('customer',c.name,'email',c.email))::text
      FROM opportunities o JOIN contacts c ON o.contact_id=c.id
      WHERE o.id=${opportunity} AND (${viewer.role === 'superadmin'} OR o.owner_email=${viewer.email})
        AND (${revision}=-1 OR EXISTS(SELECT 1 FROM sales_quotes WHERE id=${id}))
      ON CONFLICT(id) DO UPDATE SET document=excluded.document,revision=sales_quotes.revision+1,updated_at=now()
      WHERE sales_quotes.revision=${revision} AND sales_quotes.state='borrador'
        AND sales_quotes.opportunity_id=excluded.opportunity_id RETURNING opportunity_id
    ) INSERT INTO sales_events(actor,kind,label,opportunity_id)
      SELECT ${viewer.email},'borrador',${title},opportunity_id FROM saved RETURNING id
  `;
  return rows.length ? { path:'/dashboard/embudo?vista=cotizaciones&ver=' + id } : conflict;
}

export async function quoteStatus(data: FormData) {
  const viewer = await requireDashboard('comercial');
  const id = value(data,'id');
  const next = value(data,'state');
  if (!['emitida','anulada'].includes(next) || !data.has('confirm')) return { error:'Confirma la acción.' };
  const sql = await crm();
  const rows = await sql`
    WITH changed AS (
      UPDATE sales_quotes q SET state=${next},revision=q.revision+1,updated_at=now(),
        document=CASE WHEN ${next}='emitida' THEN
          jsonb_set(q.document::jsonb,'{issued}',to_jsonb((now() AT TIME ZONE 'America/Tegucigalpa')::date::text))::text
          ELSE q.document END
      FROM opportunities o WHERE o.id=q.opportunity_id AND q.id=${id} AND q.revision=${integer(data,'revision')}
        AND (${viewer.role === 'superadmin'} OR o.owner_email=${viewer.email})
        AND ((${next}='anulada' AND q.state<>'anulada') OR
          (${next}='emitida' AND q.state='borrador' AND (q.document::jsonb->>'expires')::date >= (now() AT TIME ZONE 'America/Tegucigalpa')::date))
      RETURNING q.opportunity_id,q.document
    ) INSERT INTO sales_events(actor,kind,label,opportunity_id)
      SELECT ${viewer.email},${next},document::jsonb->>'title',opportunity_id FROM changed RETURNING id
  `;
  return rows.length ? { path:'' } : conflict;
}

export async function markItem(data: FormData) {
  const viewer = await requireDashboard('comercial');
  const marker = value(data,'marker');
  if (!/^(alert|duplicate):[a-f0-9]{64}$/.test(marker) || (marker.startsWith('duplicate:') && viewer.role !== 'superadmin')) return conflict;
  const sql = await crm();
  if (data.has('undo')) await sql`DELETE FROM sales_marks WHERE actor=${viewer.email} AND marker=${marker}`;
  else await sql`INSERT INTO sales_marks(actor,marker) VALUES(${viewer.email},${marker}) ON CONFLICT DO NOTHING`;
  return { path:'' };
}

export async function toggleThread(data: FormData) {
  const viewer = await requireDashboard();
  const sql = await crm();
  const resolved = data.has('resolve');
  const rows = await sql`
    WITH changed AS (
      UPDATE messages SET resolved=${resolved} WHERE id=${value(data,'message')} AND resolved<>${resolved}
      AND id=(SELECT id FROM messages WHERE contact_id=${value(data,'contact')} ORDER BY created_at DESC,id DESC LIMIT 1)
      RETURNING contact_id
    ) INSERT INTO sales_events(actor,kind,label)
      SELECT ${viewer.email},${resolved ? 'resuelta' : 'abierta'},c.name FROM changed JOIN contacts c ON c.id=changed.contact_id RETURNING id
  `;
  return rows.length ? { path:'' } : conflict;
}

export async function reply(data: FormData) {
  const viewer = await requireDashboard();
  const contact = value(data,'contact');
  const body = value(data,'body');
  const subject = value(data,'subject');
  const sql = await crm();
  if (!subject || !body || body.length > 12000 || subject.length > 200 || /[\r\n]/.test(subject))
    return { error:'Completa el asunto y el mensaje.' };
  if (!data.has('send')) {
    await sql`INSERT INTO sales_replies(actor,contact_id,body,subject)
      VALUES (${viewer.email},${contact},${body},${subject})
      ON CONFLICT(actor,contact_id) DO UPDATE SET body=excluded.body,subject=excluded.subject`;
    return { path:'/dashboard/mensajes/bandeja?contacto='+encodeURIComponent(contact)+'&guardado=1' };
  }
  if (!operationsEnabled() || !emailConfigured() || !data.has('confirm')) return { error:'El envío por correo requiere un canal habilitado y confirmación.' };
  const id = value(data,'id');
  if (!/^[a-f0-9-]{36}$/.test(id)) return conflict;
  const [person] = await sql`
    WITH reserved AS (
      INSERT INTO messages(id,contact_id,channel,direction,body,subject)
      SELECT ${id},id,'email','out',${body},${subject} FROM contacts
      WHERE id=${contact} AND email=${value(data,'recipient')} AND email NOT ILIKE '%.invalid'
      ON CONFLICT DO NOTHING RETURNING contact_id
    ) SELECT c.name,c.email FROM contacts c JOIN reserved r ON c.id=r.contact_id
  `;
  if (!person) return conflict;
  const delivered = await deliverEmail(String(person.email),subject,body);
  await sql`
    WITH saved AS (UPDATE messages SET delivered=${delivered} WHERE id=${id} RETURNING contact_id),
    cleared AS (DELETE FROM sales_replies WHERE actor=${viewer.email} AND contact_id=${contact} AND ${delivered}
      AND body=${body} AND subject=${subject})
    INSERT INTO sales_events(actor,kind,label) SELECT ${viewer.email},'correo',
      ${String(person.name) + (delivered ? ' · aceptado' : ' · sin confirmar')} FROM saved
  `;
  return { path:'/dashboard/mensajes/bandeja?contacto='+encodeURIComponent(contact)+(delivered ? '&enviado=1' : '&error=envio') };
}
