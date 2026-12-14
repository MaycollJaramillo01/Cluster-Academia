import { STAGES, type Opportunity } from './types';
import { csvCell } from './csv-cell';

export type Deal = Pick<Opportunity, 'id' | 'title' | 'contact_name' | 'stage' | 'value_cents' | 'owner_email' | 'follow_up' | 'next_step' | 'revision'>;
export type PendingTask = { opportunity: string; title: string; due: string; done: boolean };
export const stages = STAGES.filter(stage => stage.id !== 'ganado' && stage.id !== 'perdido');
export type OpenStage = typeof stages[number]['id'];
export type Rates = Record<OpenStage, number>;
export const sampleRates: Rates = { nuevo: 10, calificado: 35, propuesta: 65 };
export const urgency = {
  overdue: 'Vencidas',
  today: 'Para hoy',
  missing: 'Sin fecha',
  later: 'Próximas',
} as const;
export type Urgency = keyof typeof urgency;
const rank: Record<Urgency,number> = { overdue: 0, today: 1, missing: 2, later: 3 };

export function openStage(id: string): id is OpenStage {
  return stages.some(stage => stage.id === id);
}

export function priorities(deals: Deal[], tasks: PendingTask[], today: string) {
  const pending = new Map<string, PendingTask[]>();
  for (const task of tasks) {
    if (task.done) continue;
    const list = pending.get(task.opportunity) ?? [];
    list.push(task);
    pending.set(task.opportunity, list);
  }
  const rows = [];
  for (const deal of deals) {
    const stage = deal.stage;
    if (!openStage(stage)) continue;
    const list = pending.get(deal.id) || [];
    const first = list.sort((a,b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title,'es'))[0];
    const task = first && (!deal.follow_up || first.due <= deal.follow_up) ? first : null;
    const due = task?.due || deal.follow_up;
    const status: Urgency = !due ? 'missing' : due < today ? 'overdue' : due === today ? 'today' : 'later';
    const action = task?.title || deal.next_step || (due ? 'Contactar al cliente' : 'Programar seguimiento');
    rows.push({ deal, stage, due, status, action, task, pendingCount: list.length });
  }
  return rows.sort((a,b) => rank[a.status] - rank[b.status]
    || (a.due || '').localeCompare(b.due || '')
    || b.deal.value_cents - a.deal.value_cents || a.deal.id.localeCompare(b.deal.id));
}

export type Priority = ReturnType<typeof priorities>[number];

export function weighted(cents: number, percent: number) {
  return Math.round(cents * percent / 100);
}

export function scenario(rows: Priority[], rates: Rates) {
  const breakdown = stages.map(({ id, label }) => {
    const percent = rates[id];
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) throw new Error('Porcentaje fuera de rango');
    const group = rows.filter(row => row.stage === id);
    const total = group.reduce((sum,row) => sum + row.deal.value_cents, 0);
    const estimate = group.reduce((sum,row) => sum + weighted(row.deal.value_cents, percent), 0);
    return { id, label, percent, total, estimate, count: group.length };
  });
  const total = breakdown.reduce((sum,s) => sum + s.total, 0);
  const estimate = breakdown.reduce((sum,s) => sum + s.estimate, 0);
  return { breakdown, total, estimate };
}

export function planCsv(rows: Priority[], rates: Rates) {
  const header = ['Oportunidad','Responsable','Etapa','Valor USD','Probabilidad (%)','Ponderado USD','Prioridad','Próxima fecha','Tareas abiertas'];
  const records = rows.map(({ deal, stage, status, due, pendingCount }) => [
    deal.title, deal.owner_email || 'Sin asignar', stages.find(s => s.id === stage)!.label,
    (deal.value_cents / 100).toFixed(2), String(rates[stage]), (weighted(deal.value_cents, rates[stage]) / 100).toFixed(2),
    urgency[status], due || '', String(pendingCount),
  ]);
  return [header, ...records].map(record => record.map(csvCell).join(',')).join('\r\n');
}
