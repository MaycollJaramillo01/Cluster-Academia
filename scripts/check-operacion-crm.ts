import assert from 'node:assert/strict';
import { processDue } from '@/lib/crm/automations';
import { crm } from '@/lib/crm/db';
import { changeTask, performanceReport, salesTasks } from '@/lib/crm/sales';
import { getAutomation, listContacts, listOpportunities, listTemplates } from '@/lib/crm/queries';
import { csvCell, freshContacts, insertContacts, parseContacts } from '@/lib/crm/contact-csv';
import { contactOptions } from '@/lib/crm/segments';
import { saveTemplate, draftCampaign, saveFlow } from '@/lib/crm/messaging-tools';
import { updateSegment, reviewCsv } from '@/lib/crm/contact-tools';
import { issueSession, PRIMARY_ADMIN } from '@/lib/crm/session';
import { GET } from '@/app/dashboard/(panel)/contactos/exportar/route';

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key,value] of Object.entries(values)) data.set(key,value);
  return data;
}

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw Error('Usa una base aislada');
  const sql = await crm();
  const session = issueSession(PRIMARY_ADMIN, 'Admin', 'superadmin');
  const headers = require('next/headers');
  headers.cookies = async () => ({ get: () => ({ value: session }) });
  const seller = { name: 'Ana', role: 'comercial', email: 'sales@example.test' } as const;
  const other = { ...seller, email: 'other@example.test' };

  const csv = 'nombre,email,telefono,pais,membresia,etiquetas\n"Rosa, ""Luz""",ROSA@example.test,'+csvCell('+50412345678')+',HN,Club,A|B\nOtra,rosa@example.test,,,,\nMal,invalid,,,,';
  const parsed = parseContacts(csv);
  assert.equal(parsed.repeated,1);
  assert.deepEqual(parsed.invalid,[4]);
  assert.equal(parsed.valid[0].name,'Rosa, "Luz"');
  assert.equal(parsed.valid[0].phone,'+50412345678');
  assert.equal(parseContacts('Nombre;Correo\n"Una\nPersona";mail@example.test').valid.length,1);
  assert.throws(() => parseContacts('nombre,email\n"ab,c'));
  const data = new FormData();
  data.set('file',new File([csv],'datos.csv'));
  const check = await reviewCsv(data);
  assert.equal(check.preview?.ready,1);
  assert.equal((await listContacts({})).length,0);
  data.set('confirm',check.preview!.digest);
  assert.match((await reviewCsv(data)).path || '',/importados=1/);
  assert.ok((await reviewCsv(data)).error);
  assert.equal((await freshContacts(parsed.valid)).length,0);
  const filter = { tag:'A', exclude:'C', membership:'Club', country:'HN', source:'importacion' };
  const [rosa] = await listContacts(filter);
  assert.deepEqual(rosa.tags.sort(),['A','B']);
  assert.equal((await listContacts({ ...filter, exclude:'B' })).length,0);
  await updateSegment(form({ name:'Club',query:new URLSearchParams(filter).toString() }));
  assert.equal((await contactOptions()).segments[0].name,'Club');
  await sql`INSERT INTO contacts(id,name,email) VALUES ('other','Otra','otra@example.test')`;
  const result = await GET(new Request('https://example.test/dashboard/contactos/exportar?tag=A'));
  assert.deepEqual(parseContacts(await result.text()).valid,parsed.valid);

  await sql`INSERT INTO opportunities(id,contact_id,title,stage,value_cents,owner_email,follow_up)
    VALUES ('a',${rosa.id},'Curso','propuesta',1200,${seller.email},'2025-01-01'),
           ('b','other','Taller','ganado',800,${other.email},NULL)`;
  assert.equal((await listContacts({opportunity:'propuesta'}))[0].id,rosa.id);
  const task = { id:'one',operation:'create',revision:0,opportunity:'a',title:'Llamar',date:'2027-02-28' };
  assert.equal(await changeTask(other,task),false);
  assert.equal(await changeTask(seller,{ ...task,date:'2027-02-29' }),false);
  assert.ok(await changeTask(seller,task));
  assert.equal((await salesTasks(other)).length,0);
  assert.equal(await changeTask(other,{ ...task,operation:'finish' }),false);
  assert.ok(await changeTask(seller,{ ...task,operation:'move',date:'2027-03-03' }));
  assert.equal(await changeTask(seller,{ ...task,operation:'finish' }),false);
  assert.ok(await changeTask(seller,{ ...task,operation:'finish',revision:1 }));
  assert.ok((await salesTasks(seller))[0].done);
  assert.ok(await changeTask(seller,{ ...task,operation:'reopen',revision:2 }));
  const items = await listOpportunities(seller);
  const [row] = performanceReport(items,[],'2027-01-01','');
  assert.deepEqual([row.open,row.overdue,row.revenue,row.pipeline],[1,1,0,1200]);
  assert.equal(performanceReport(items,[],'2100-01-01','2099-01-01').length,0);
  assert.equal(performanceReport(await listOpportunities(other),[],'2027-01-01','')[0].revenue,800);
  await sql`UPDATE opportunities SET owner_email=${other.email} WHERE id='a'`;
  assert.equal((await salesTasks(seller)).length,0);
  assert.equal((await salesTasks(other)).length,1);

  const fields = { name:'Seguimiento',subject:'Visita',body:'Texto' };
  await saveTemplate(form(fields));
  const [template] = await listTemplates();
  const edited = form({ ...fields,id:template.id,revision:'0',body:'Nuevo' });
  assert.ok('path' in await saveTemplate(edited));
  assert.ok('error' in await saveTemplate(edited));
  await draftCampaign(form({ id:template.id,revision:'1' }));
  const [campaign] = await sql`SELECT status,body FROM campaigns`;
  assert.deepEqual(campaign,{status:'borrador',body:'Nuevo'});

  await sql`INSERT INTO automations(id,name) VALUES ('auto','Prueba')`;
  const steps = JSON.stringify([{kind:'espera',detail:'1 día'},{kind:'email',subject:'Asunto',detail:'Mensaje'}]);
  const flow = form({ id:'auto',revision:'0',steps,operation:'draft' });
  assert.ok('path' in await saveFlow(flow));
  assert.ok('error' in await saveFlow(flow));
  assert.equal((await getAutomation('auto'))?.status,'borrador');
  flow.set('revision','1');
  flow.set('operation','activate');
  flow.set('confirm','on');
  process.env.CRM_OPERATIONS_ENABLED='false';
  assert.ok('error' in await saveFlow(flow));
  process.env.CRM_OPERATIONS_ENABLED='crm-only';
  flow.set('steps','[{"kind":"whatsapp","detail":"test"}]');
  assert.ok('error' in await saveFlow(flow));
  flow.set('steps',steps);
  assert.ok('path' in await saveFlow(flow));
  await insertContacts([{ ...parsed.valid[0],email:'skip@example.test' }],false);
  await insertContacts([{ ...parsed.valid[0],email:'new@example.test' }],true);
  assert.equal(await insertContacts([{ ...parsed.valid[0],email:'new@example.test' }],true),0);
  const jobs = await sql`SELECT steps_snapshot FROM automation_jobs`;
  assert.equal(jobs.length,1);
  assert.equal(JSON.parse(jobs[0].steps_snapshot)[1].subject,'Asunto');
  flow.set('operation','pause');
  flow.set('revision','2');
  assert.ok('path' in await saveFlow(flow));
  assert.equal((await getAutomation('auto'))?.status,'pausada');
  assert.equal(await processDue(1),0);
  assert.equal((await sql`SELECT step_index FROM automation_jobs`)[0].step_index,0);
  flow.set('operation','activate');
  flow.set('revision','3');
  assert.ok('path' in await saveFlow(flow));
  assert.equal(await processDue(1),1);
  assert.equal((await sql`SELECT step_index FROM automation_jobs`)[0].step_index,1);
  console.log('Operación CRM verificada sin envíos');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
