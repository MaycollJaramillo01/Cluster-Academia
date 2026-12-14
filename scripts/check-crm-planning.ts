// Pruebas de la planificación comercial. No requieren base de datos ni credenciales.
import assert from 'node:assert/strict';
import { parse } from 'csv-parse/sync';
import { priorities, scenario, planCsv, sampleRates, weighted, type Deal } from '../src/lib/crm/planning';

const today = '2026-12-14';
const deal = (id: string, stage: string, value: number, date: string | null): Deal => ({
  id, stage, value_cents: value, follow_up: date, owner_email: null,
  next_step: null, contact_name: 'Contacto de prueba', title: id, revision: 0,
});
const items = [
  deal('futuro','calificado',202,'2026-12-15'),
  deal('hoy','propuesta',101,today),
  deal('cerrada','ganado',1000000,today),
  deal('perdida','perdido',1000000,'2026-12-01'),
  deal('sin fecha','nuevo',0,null),
  deal('otra','nuevo',50000,'2026-12-10'),
  deal('primera','nuevo',70000,'2026-12-15'),
  deal('=SUM(1,2)','nuevo',200,'2026-12-10'),
];
const tasks = [
  { opportunity:'primera', title:'Preparar', due:'2026-12-09', done:false },
  { opportunity:'primera', title:'Presentar', due:today, done:false },
  { opportunity:'otra', title:'Hecha', due:'2026-12-01', done:true },
  { opportunity:'otra', title:'Posterior', due:today, done:false },
  { opportunity:'cerrada', title:'Archivada', due:today, done:false },
  { opportunity:'ajena', title:'Privada', due:today, done:false },
];
const result = priorities(items,tasks,today);
assert.deepEqual(result.map(r => r.deal.id),['primera','otra','=SUM(1,2)','hoy','sin fecha','futuro']);
assert.deepEqual(result.map(r => r.status),['overdue','overdue','overdue','today','missing','later']);
assert.equal(result[0].action,'Preparar');
assert.equal(result[0].pendingCount,2);
assert.equal(result[1].pendingCount,1);
assert.equal(result[1].task,null);
assert.equal(result[1].due,'2026-12-10');
assert.equal(priorities([],tasks,today).length,0);
const { total, estimate, breakdown } = scenario(result,sampleRates);
assert.equal(total,120503);
assert.equal(estimate,12020 + 71 + 66);
assert.deepEqual(breakdown.map(b => b.count),[4,1,1]);
assert.equal(scenario(result,{ nuevo:0,calificado:0,propuesta:0 }).estimate,0);
assert.equal(scenario(result,{ nuevo:100,calificado:100,propuesta:100 }).estimate,total);
assert.equal(scenario([],sampleRates).estimate,0);
assert.equal(weighted(1,50),1);
assert.throws(() => scenario(result,{ ...sampleRates,nuevo:-1 }));
assert.throws(() => scenario(result,{ ...sampleRates,calificado:101 }));
const csv: string[][] = parse(planCsv(result,sampleRates));
assert.equal(csv.length,7);
assert.equal(csv[3][0],"'=SUM(1,2)");
assert.equal(csv[1][8],'2');
assert.equal(csv.slice(1).reduce((sum,row) => sum + Math.round(Number(row[5])*100),0), estimate);
assert.equal(planCsv(result,sampleRates).includes('Contacto de prueba'),false);
console.log('OK prioridades, fechas, tareas, escenarios y exportación del embudo');
