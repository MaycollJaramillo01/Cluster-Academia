import { cache } from 'react';
import { crm } from './db';
import { readMarks } from './commercial-data';
import { addDays, defaults } from './commercial';
import { marker } from './review';
import type { DashboardSession } from './session';

// La cabecera y la vista comparten una consulta por petición. No cargar cuerpos de mensajes ni documentos.
const loadAlerts = cache(async (email:string, admin:boolean, today:string) => {
  const sql = await crm();
  const [rows,marks] = await Promise.all([
    sql`
      WITH prefs AS (
        SELECT coalesce((SELECT (config::jsonb->>'horizon')::integer FROM sales_settings WHERE id=1),${defaults.horizon}) AS horizon
      ), visible AS (
        SELECT id,title,revision,stage,follow_up,next_step FROM opportunities WHERE ${admin} OR owner_email=${email}
      ), latest AS (
        SELECT DISTINCT ON (m.contact_id) m.contact_id,m.id,m.created_at,m.direction,m.delivered,m.resolved
        FROM messages m WHERE ${admin} ORDER BY m.contact_id,m.created_at DESC,m.id DESC
      ), alerts AS (
        SELECT 'op' AS kind,id,revision,follow_up AS due,'Seguimiento · '||title AS title,
          coalesce(next_step,'Ver oportunidad') AS detail,id AS link FROM visible
        WHERE stage NOT IN ('ganado','perdido') AND follow_up IS NOT NULL
        UNION ALL
        SELECT 'task',t.id,t.revision,t.due_date,'Tarea · '||t.title,o.title,o.id FROM sales_tasks t
        JOIN visible o ON t.opportunity_id=o.id WHERE t.completed_at IS NULL
        UNION ALL
        SELECT 'message',m.id,0,(m.created_at AT TIME ZONE 'America/Tegucigalpa')::date,
          CASE WHEN m.direction='in' THEN 'Respuesta pendiente' ELSE 'Envío sin confirmar' END,c.name,c.id
        FROM latest m JOIN contacts c ON c.id=m.contact_id
        WHERE NOT m.resolved AND (m.direction='in' OR m.delivered IS NOT TRUE)
        UNION ALL
        SELECT 'quote',q.id,q.revision,(q.document::jsonb->>'expires')::date,
          'Vencimiento · COT-'||lpad(q.number::text,greatest(5,length(q.number::text)),'0'),q.document::jsonb->>'title',q.id
        FROM sales_quotes q JOIN visible o ON o.id=q.opportunity_id WHERE q.state='emitida'
      )
      SELECT p.horizon,a.kind,a.id,a.revision,a.due::text AS due,a.title,a.detail,a.link
      FROM prefs p LEFT JOIN alerts a ON a.due <= ${today}::date + p.horizon ORDER BY a.due,a.kind,a.id
    `,readMarks(email),
  ]);
  const links:Record<string,string> = {
    op:'/dashboard/embudo?ver=',task:'/dashboard/embudo?vista=tareas&oportunidad=',
    message:'/dashboard/mensajes/bandeja?contacto=',quote:'/dashboard/embudo?vista=cotizaciones&ver=',
  };
  const alerts = rows.filter(row => row.id).map(row => {
    const date = String(row.due);
    const phase = date < today ? 'late' : date === today ? 'today' : 'next';
    const key = marker('alert',[row.kind+row.id,Number(row.revision),date,phase]);
    return { key,date,read:marks.has(key),title:String(row.title),detail:String(row.detail),
      href:links[row.kind]+encodeURIComponent(row.link) };
  });
  return { alerts,remaining:alerts.filter(a => !a.read).length,until:addDays(today,Number(rows[0].horizon)) };
});

export function salesAlerts(viewer: DashboardSession, today:string) {
  if (viewer.role !== 'superadmin' && viewer.role !== 'comercial')
    return Promise.resolve({ alerts:[],remaining:0,until:today });
  return loadAlerts(viewer.email,viewer.role === 'superadmin',today);
}
