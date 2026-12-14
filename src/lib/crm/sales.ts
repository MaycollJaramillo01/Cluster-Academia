import { crm } from './db';
import { validFollowUp } from './pipeline';
import type { DashboardSession } from './session';
import { dayKey } from './format';
import type { Opportunity } from './types';

export function validDay(date: string) {
  return !!date && validFollowUp({ stage: 'nuevo', owner: '', step: '', date });
}

export async function salesTasks(viewer: DashboardSession) {
  if (viewer.role !== 'superadmin' && viewer.role !== 'comercial') return [];
  const sql = await crm();
  const rows = await sql`
    SELECT t.id, t.opportunity_id, t.title, t.due_date::text AS due, t.completed_at IS NOT NULL AS done, t.revision
    FROM sales_tasks t JOIN opportunities o ON o.id = t.opportunity_id
    WHERE ${viewer.role === 'superadmin'} OR o.owner_email = ${viewer.email}
    ORDER BY t.due_date, t.id
  `;
  return rows.map(t => ({
    id: String(t.id), opportunity: String(t.opportunity_id), title: String(t.title),
    due: String(t.due), done: Boolean(t.done), revision: Number(t.revision),
  }));
}

export type TaskChange = { id: string; revision: number; operation: string; opportunity: string; title: string; date: string };

export async function changeTask(viewer: DashboardSession, change: TaskChange) {
  const { id, revision, operation, opportunity, title, date } = change;
  const admin = viewer.role === 'superadmin';
  if ((!admin && viewer.role !== 'comercial') || !id || id.length > 80 || !Number.isSafeInteger(revision) || revision < 0) return false;
  const sql = await crm();
  if (operation === 'create') {
    if (!title.trim() || title.length > 240 || !validDay(date)) return false;
    const rows = await sql`
      WITH changed AS (INSERT INTO sales_tasks(id, opportunity_id, title, due_date)
      SELECT ${id}, o.id, ${title.trim()}, ${date}::date FROM opportunities o
      WHERE o.id = ${opportunity} AND (${admin} OR o.owner_email = ${viewer.email})
      ON CONFLICT DO NOTHING RETURNING opportunity_id,title)
      INSERT INTO sales_events(actor,kind,label,opportunity_id)
      SELECT ${viewer.email},'tarea',title,opportunity_id FROM changed RETURNING id
    `;
    return rows.length === 1;
  }
  if (!['finish', 'reopen', 'move'].includes(operation) || (operation === 'move' && !validDay(date))) return false;
  const rows = await sql`
    WITH changed AS (UPDATE sales_tasks t SET revision = t.revision + 1,
      completed_at = CASE WHEN ${operation} = 'finish' THEN now() ELSE NULL END,
      due_date = COALESCE(${operation === 'move' ? date : null}::date, t.due_date)
    FROM opportunities o WHERE t.opportunity_id = o.id AND t.id = ${id} AND t.revision = ${revision}
      AND (${admin} OR o.owner_email = ${viewer.email})
      AND (t.completed_at IS NOT NULL) = ${operation === 'reopen'}
    RETURNING t.opportunity_id,t.title)
    INSERT INTO sales_events(actor,kind,label,opportunity_id)
    SELECT ${viewer.email},${operation},title,opportunity_id FROM changed RETURNING id
  `;
  return rows.length === 1;
}

export function performanceReport(items: Opportunity[], team: { email: string; name: string }[], today: string, from: string) {
  function empty(email: string, name: string) {
    return { email, name, won: 0, lost: 0, open: 0, overdue: 0, revenue: 0, pipeline: 0 };
  }
  const rows = new Map(team.map(person => [person.email, empty(person.email, person.name || person.email)]));
  for (const item of items) {
    if (from && dayKey(item.created_at) < from) continue;
    const email = item.owner_email || '';
    const row = rows.get(email) || empty(email, email || 'Sin asignar');
    if (item.stage === 'ganado') {
      row.won++;
      row.revenue += item.value_cents;
    } else if (item.stage === 'perdido') row.lost++;
    else {
      row.open++;
      row.pipeline += item.value_cents;
      if (item.follow_up && item.follow_up < today) row.overdue++;
    }
    rows.set(email, row);
  }
  return [...rows.values()].sort((a,b) => b.revenue - a.revenue || b.pipeline - a.pipeline);
}
