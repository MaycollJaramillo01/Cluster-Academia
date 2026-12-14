import { crm } from './db';

export async function salesPulse(days: 7 | 30 | 90) {
  const sql = await crm();
  const [trend, tasks, nextBookings] = await Promise.all([
    sql`WITH bounds AS (
          SELECT (now() AT TIME ZONE 'America/Tegucigalpa')::date AS today, ${days}::int AS n
        ), daily AS (
          SELECT (created_at AT TIME ZONE 'America/Tegucigalpa')::date AS day, count(*)::int AS total
          FROM contacts, bounds
          WHERE created_at >= ((today - (2*n-1))::timestamp AT TIME ZONE 'America/Tegucigalpa')
          GROUP BY 1
        )
        SELECT (today - i)::text AS date, coalesce(current_day.total, 0) AS total,
          coalesce(previous_day.total, 0) AS previous
        FROM bounds CROSS JOIN LATERAL generate_series(0, n-1) AS i
        LEFT JOIN daily current_day ON current_day.day = today - i
        LEFT JOIN daily previous_day ON previous_day.day = today - i - n
        ORDER BY i DESC`,
    sql`SELECT o.id, o.title, o.contact_id, c.name, o.follow_up::text AS due, o.next_step,
          o.follow_up < (now() AT TIME ZONE 'America/Tegucigalpa')::date AS late, count(*) OVER () AS total
        FROM opportunities o JOIN contacts c ON o.contact_id = c.id
        WHERE o.stage NOT IN ('ganado','perdido')
          AND o.follow_up <= (now() AT TIME ZONE 'America/Tegucigalpa')::date
        ORDER BY o.follow_up, o.value_cents DESC, o.id LIMIT 5`,
    sql`SELECT b.id,b.title,b.starts_at,c.name FROM bookings b LEFT JOIN contacts c ON c.id=b.contact_id
        WHERE b.starts_at >= now() AND b.status <> 'cancelada' ORDER BY b.starts_at LIMIT 4`,
  ]);
  return {
    trend: trend.map(row => ({ date: String(row.date), total: Number(row.total), previous: Number(row.previous) })),
    due: Number(tasks[0]?.total || 0),
    tasks: tasks.map(row => ({ id: String(row.id), title: String(row.title), contactId: String(row.contact_id),
      name: String(row.name), due: String(row.due), step: String(row.next_step || row.title), late: Boolean(row.late) })),
    nextBookings: nextBookings.map(row => ({ id: String(row.id), title: String(row.title),
      start: new Date(row.starts_at).toISOString(), name: String(row.name || '') })),
  };
}

// Solo para superadministración. Una coincidencia única por correo permite consultar, nunca vincula ni concede acceso.
export async function contactActivity(id: string) {
  const sql = await crm();
  const matches = await sql`SELECT p.id FROM valux_people p JOIN contacts c ON lower(trim(c.email))=lower(trim(p.email))
    WHERE c.id=${id} AND position('@' in c.email)>1 LIMIT 2`;
  const personId = matches.length === 1 ? String(matches[0].id) : null;
  const [events, opportunities, orders, courses, sales] = await Promise.all([
    sql`SELECT * FROM (
      SELECT 'formulario' AS kind, id, form_name AS title, created_at AS moment FROM form_submits WHERE contact_id=${id}
      UNION ALL SELECT 'nota', id, body, created_at FROM notes WHERE contact_id=${id}
      UNION ALL SELECT 'mensaje', id, channel || ' · ' || body, created_at FROM messages WHERE contact_id=${id}
      UNION ALL SELECT 'cita', id, title || ' · ' || status, starts_at FROM bookings WHERE contact_id=${id}
      UNION ALL SELECT 'oportunidad', id, title, created_at FROM opportunities WHERE contact_id=${id}
      UNION ALL SELECT 'pedido', o.id, coalesce(p.name,'Pedido') || ' · ' || o.status, o.created_at
        FROM orders o LEFT JOIN products p ON p.id=o.product_id WHERE o.contact_id=${id}
      UNION ALL SELECT 'matrícula', e.id, c.title, e.created_at
        FROM lms_enrollments e JOIN lms_courses c ON e.course_id=c.id WHERE (e.contact_id=${id} AND e.person_id IS NULL) OR e.person_id=${personId}
    ) history ORDER BY moment DESC, kind, id LIMIT 50`,
    sql`SELECT o.id, o.title, o.value_cents, o.stage, o.follow_up::text AS due, o.next_step, s.name AS owner
        FROM opportunities o LEFT JOIN crm_staff s ON o.owner_email=s.email AND s.role='comercial'
        WHERE o.contact_id=${id} ORDER BY (o.stage IN ('ganado','perdido')), o.follow_up, o.created_at DESC`,
    sql`SELECT count(*)::int AS total, coalesce(sum(amount_cents),0) AS paid
        FROM orders WHERE contact_id=${id} AND status='pagado'`,
    sql`SELECT e.id, c.title, count(l.id)::int AS total, count(p.completed_at)::int AS completed
        FROM lms_enrollments e JOIN lms_courses c ON c.id=e.course_id
        LEFT JOIN lms_lessons l ON l.course_id=c.id
        LEFT JOIN lms_progress p ON p.lesson_id=l.id AND (
          (e.person_id IS NOT NULL AND p.person_id=e.person_id) OR
          (e.person_id IS NULL AND p.person_id IS NULL AND p.contact_id=e.contact_id))
        WHERE (e.contact_id=${id} AND e.person_id IS NULL) OR e.person_id=${personId}
        GROUP BY e.id,c.title ORDER BY c.title`,
    sql`SELECT count(*) AS total, coalesce(sum(amount_cents),0) AS paid FROM valux_sales
        WHERE buyer_id=${personId} AND refunded_at IS NULL`,
  ]);
  return {
    history: events.map(row => ({ kind: String(row.kind), id: String(row.id), title: String(row.title), moment: new Date(row.moment).toISOString() })),
    opportunities: opportunities.map(row => ({ id: String(row.id), title: String(row.title), cents: Number(row.value_cents),
      stage: String(row.stage), due: String(row.due || ''), step: String(row.next_step || ''), owner: String(row.owner || '') })),
    academy: personId ? { total: Number(sales[0].total), paid: Number(sales[0].paid) } : null,
    paid: Number(orders[0].paid), orders: Number(orders[0].total),
    courses: courses.map(row => ({ id: String(row.id), title: String(row.title), completed: Number(row.completed), total: Number(row.total) })),
  };
}
