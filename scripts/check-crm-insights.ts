import assert from 'node:assert/strict';
import { crm } from '@/lib/crm/db';
import { salesPulse, contactActivity } from '@/lib/crm/insights';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Ejecutar en el esquema de prueba');
  const sql = await crm();
  await sql`INSERT INTO contacts (id, name, email, created_at) VALUES
    ('a','A','a@example.test',now()), ('b','B','b@example.test',now()-interval '8 days')`;
  await sql`INSERT INTO opportunities (id,contact_id,title,stage,follow_up)
    SELECT stage,'a','Oferta',stage,(now() AT TIME ZONE 'America/Tegucigalpa')::date + offset_days
    FROM (VALUES ('nuevo',0),('calificado',-2),('propuesta',1),('ganado',-1),('perdido',-1)) AS t(stage,offset_days)`;
  await sql`INSERT INTO notes(id,contact_id,body) VALUES ('1','b','privada'),('2','a','Nota A')`;
  await sql`INSERT INTO orders(id,contact_id,amount_cents,status) VALUES
    ('1','a',100,'pagado'),('2','a',990,'pendiente'),('3','b',550,'pagado')`;
  await sql`INSERT INTO valux_people(id,name,email) VALUES ('user','A','a@example.test')`;
  await sql`INSERT INTO lms_courses(id,title,slug) VALUES ('c','Curso A','curso-a')`;
  await sql`INSERT INTO lms_lessons(id,course_id,title,slug) VALUES ('l1','c','Uno','uno'),('l2','c','Dos','dos')`;
  await sql`INSERT INTO lms_enrollments(id,person_id,course_id) VALUES ('e','user','c')`;
  await sql`INSERT INTO lms_progress(id,person_id,lesson_id,completed_at) VALUES ('p','user','l1',now())`;
  await sql`INSERT INTO valux_sales(id,buyer_id,kind,course_id,amount_cents,period_ym,refunded_at)
    VALUES ('s','user','curso','c',2700,'2026-12',NULL),('r','user','curso','c',500,'2026-12',now())`;
  const [pulse,detail,other] = await Promise.all([salesPulse(7),contactActivity('a'),contactActivity('b')]);
  assert.equal(pulse.trend.length,7);
  assert.equal(pulse.trend.reduce((sum,item) => sum + item.total,0),1);
  assert.equal(pulse.trend.reduce((sum,item) => sum + item.previous,0),1);
  assert.equal(pulse.due,2);
  assert.deepEqual(pulse.tasks.map(task => task.late),[true,false]);
  assert.equal(detail.paid,100);
  assert.deepEqual(detail.academy,{total:1,paid:2700});
  assert.equal(detail.courses[0].completed,1);
  assert.equal(detail.courses[0].total,2);
  assert.ok(!detail.history.some(event => event.title === 'privada'));
  assert.equal(other.academy,null);
  assert.equal(other.courses.length,0);
  assert.equal(other.paid,550);
  console.log('OK Resumen por período, seguimientos abiertos, actividad y compras separadas por moneda y contacto');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
