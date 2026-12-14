import assert from 'node:assert/strict';
import { crm } from '@/lib/crm/db';
import { listOpportunities } from '@/lib/crm/queries';
import { areaForPath, canDo, homeFor } from '@/lib/crm/roles';
import { salesTeam, saveFollowUp, validFollowUp } from '@/lib/crm/pipeline';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa el ejecutor aislado');
  const sql = await crm();
  const seller = { role: 'comercial', name: 'Agente QA', email: 'agente@example.test' } as const;
  const other = { ...seller, email: 'otra@example.test' };
  const admin = { ...other, role: 'superadmin' } as const;
  assert.equal(homeFor(seller.role), '/dashboard/embudo');
  for (const route of ['equipo', 'contactos', 'contactos/exportar', 'mensajes', 'cursos', 'tienda']) {
    assert.equal(canDo(seller.role, areaForPath('/dashboard/' + route)!), false);
  }
  assert.ok(canDo(seller.role, areaForPath('/dashboard/embudo')!));
  await sql`INSERT INTO crm_staff(email, name, role) VALUES (${seller.email}, 'Agente QA', 'comercial')`;
  assert.equal((await salesTeam())[0].email, seller.email);
  await sql`INSERT INTO contacts(id,name,email) VALUES ('qa','QA','cliente@example.test')`;
  await sql`INSERT INTO opportunities(id,contact_id,title,stage) VALUES ('op','qa','Venta','nuevo')`;
  const input = { stage: 'propuesta', owner: seller.email, date: '2027-01-02', step: 'Llamar' };
  assert.equal(validFollowUp({ ...input, date: '2027-02-29' }), false);
  assert.equal((await listOpportunities(seller)).length, 0);
  assert.equal(await saveFollowUp(admin, 'op', 0, { ...input, owner: other.email }), false);
  assert.ok(await saveFollowUp(admin, 'op', 0, input));
  assert.equal((await listOpportunities(other)).length, 0);
  assert.equal(await saveFollowUp(other, 'op', 1, input), false);
  assert.equal((await listOpportunities(seller, 'propuesta'))[0].follow_up, input.date);
  const concurrent = await Promise.all([1, 2].map(() => saveFollowUp(seller, 'op', 1, { ...input, owner: other.email })));
  assert.equal(concurrent.filter(Boolean).length, 1);
  assert.equal((await listOpportunities(admin))[0].owner_email, seller.email);
  assert.ok(await saveFollowUp(admin, 'op', 2, { ...input, owner: '' }));
  assert.equal(await saveFollowUp(seller, 'op', 3, input), false);
  console.log('OK Asignación, aislamiento comercial, seguimiento y edición simultánea');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
