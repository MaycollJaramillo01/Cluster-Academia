import { crm } from './db';
import { defaults, type CommercialSettings, type Quote } from './commercial';
import type { DashboardSession } from './session';

export async function commercialSettings() {
  const sql = await crm();
  const [row] = await sql`SELECT revision,config FROM sales_settings WHERE id=1`;
  return { config: row ? JSON.parse(String(row.config)) as CommercialSettings : defaults, revision: Number(row?.revision || 0) };
}

export async function quotesFor(viewer: DashboardSession): Promise<Quote[]> {
  if (!['superadmin','comercial'].includes(viewer.role)) return [];
  const sql = await crm();
  const rows = await sql`
    SELECT q.* FROM sales_quotes q JOIN opportunities o ON q.opportunity_id=o.id
    WHERE ${viewer.role === 'superadmin'} OR o.owner_email=${viewer.email}
    ORDER BY q.updated_at DESC, q.id
  `;
  return rows.map(row => ({
    id:String(row.id), number:'COT-'+String(row.number).padStart(5,'0'), opportunity:String(row.opportunity_id),
    state:String(row.state), revision:Number(row.revision), document:JSON.parse(String(row.document)),
  }));
}

export async function history(actor: string, kind: string, before: string) {
  const sql = await crm();
  const [people,rows] = await Promise.all([
    sql`SELECT DISTINCT actor FROM sales_events ORDER BY actor`,
    sql`SELECT id,actor,kind,label,created_at FROM sales_events
      WHERE (${actor}='' OR actor=${actor}) AND (${kind}='' OR kind=${kind})
      AND id < ${/^\d{1,18}$/.test(before) ? before : '9223372036854775807'}::bigint ORDER BY id DESC LIMIT 51`,
  ]);
  return { people:people.map(p => String(p.actor)), rows:rows.map(row => ({
    id:String(row.id), actor:String(row.actor), kind:String(row.kind), label:String(row.label),
    date:new Date(row.created_at).toISOString(),
  })) };
}

export async function readMarks(email: string) {
  const sql = await crm();
  const rows = await sql`SELECT marker FROM sales_marks WHERE actor=${email}`;
  return new Set(rows.map(row => String(row.marker)));
}

export async function inboxDraft(email: string, contact: string) {
  const sql = await crm();
  const [row] = await sql`SELECT body,subject FROM sales_replies WHERE actor=${email} AND contact_id=${contact}`;
  return row ? { body:String(row.body), subject:String(row.subject) } : null;
}
