'use client';

import { useMemo, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { ChartNoAxesCombined, ListOrdered, CalendarDays } from 'lucide-react';
import Link from '@/components/dashboard/CrmLink';
import { Title, input, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';
import { formatDate, money } from '@/lib/crm/format';
import { priorities, stages, urgency, type Rates, type Deal, type PendingTask, type Urgency } from '@/lib/crm/planning';
import { moveOpportunity } from '@/lib/crm/actions';
import { FollowUpFields } from './Board';
import { OpportunityForm } from './SaveOpportunity';
import { Projection } from './Projection';

type Team = { name: string; email: string }[];
const groups = { all: 'Todas', ...urgency };
const tones = {
  overdue: 'text-rose-700', today: 'text-amber-800', missing: 'text-slate-600', later: 'text-emerald-800',
};
const pageSize = 30;

export function Plan({ deals, tasks, team, today, rates }: {
  rates: Rates; deals: Deal[]; tasks: PendingTask[]; team: Team | null; today: string;
}) {
  const [items,setItems] = useState(deals);
  const [mode,setMode] = useState<'list' | 'scenario'>('list');
  const [filter,setFilter] = useState<Urgency | 'all'>('all');
  const [owner,setOwner] = useState('');
  const [stage,setStage] = useState('');
  const [search,setSearch] = useState('');
  const [order,setOrder] = useState('priority');
  const [limit,setLimit] = useState(pageSize);
  const [message,setMessage] = useState('');
  const names = new Map(team?.map(t => [t.email,t.name]));
  const owners = [...new Set(items.flatMap(item => item.owner_email ? [item.owner_email] : []))].sort();
  const query = search.trim().toLowerCase();
  const ranked = useMemo(() => priorities(items,tasks,today), [items,tasks,today]);
  const base = ranked.filter(({ deal }) =>
    (!owner || (owner === '-' ? !deal.owner_email : deal.owner_email === owner)) &&
    (!stage || deal.stage === stage) &&
    (deal.title+' '+deal.contact_name).toLowerCase().includes(query));
  const visible = base.filter(row => filter === 'all' || row.status === filter);
  if (order === 'value') visible.sort((a,b) => b.deal.value_cents - a.deal.value_cents);
  const total = visible.reduce((sum,row) => sum + row.deal.value_cents,0);
  const isList = mode === 'list';

  function save(item: Deal, data: FormData) {
    const changes = {
      stage: String(data.get('stage')), next_step: String(data.get('next_step') || '').trim() || null,
      owner_email: team ? String(data.get('owner') || '') || null : item.owner_email,
      follow_up: String(data.get('follow_up') || '') || null,
    };
    setItems(previous => previous.map(row => row.id === item.id ? { ...row, ...changes, revision: row.revision + 1 } : row));
    setMessage('Seguimiento guardado para ' + item.title + '.');
  }

  return <VStack gap={4}>
    <Title subtitle="Oportunidades abiertas en USD. Las tareas y el próximo contacto determinan la fecha más cercana."
      actions={<nav aria-label="Vista comercial" className="flex flex-wrap gap-2">
        <button className={isList ? primary : secondary} aria-pressed={isList} onClick={() => setMode('list')}><ListOrdered size={17}/>Prioridades</button>
        <button className={!isList ? primary : secondary} aria-pressed={!isList} onClick={() => setMode('scenario')}><ChartNoAxesCombined size={17}/>Proyección</button>
      </nav>}>{isList ? 'Prioridades comerciales' : 'Proyección comercial'}</Title>
    <section className={surface + ' space-y-4 p-4'}>
      <header className="flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Buscar oportunidad o contacto" className={input + ' flex-1 basis-48'}
          placeholder="Buscar oportunidad o contacto" value={search} onChange={e => setSearch(e.target.value)}/>
        {team && <select aria-label="Filtrar por responsable" className={input + ' sm:max-w-56'} value={owner} onChange={e => setOwner(e.target.value)}>
          <option value="">Todo el equipo</option><option value="-">Sin asignar</option>
          {owners.map(email => <option key={email} value={email}>{names.get(email) || email}</option>)}
        </select>}
        <select aria-label="Filtrar por etapa" className={input + ' sm:max-w-48'} value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">Todas las etapas</option>
          {stages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        {(owner || stage || search || filter !== 'all') && <button className={secondary} onClick={() => {
          setOwner(''); setStage(''); setSearch(''); setFilter('all'); setLimit(pageSize);
        }}>Limpiar filtros</button>}
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Vencimiento de la próxima actividad">
        {(Object.keys(groups) as (keyof typeof groups)[]).map(key => <button key={key} aria-pressed={filter === key}
          className={filter === key ? primary : secondary} onClick={() => {setFilter(key); setLimit(pageSize);}}>
          {groups[key]} · {key === 'all' ? base.length : base.filter(row => row.status === key).length}
        </button>)}
      </nav>
    </section>
    {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
    {!visible.length && <p className={muted}>{ranked.length ? 'Sin resultados para estos filtros.' : 'No hay oportunidades abiertas.'}</p>}
    <section hidden={isList}><Projection initial={rates} rows={visible} admin={!!team} today={today}/></section>
    {isList && !!visible.length && <section className={surface}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
        <p className="text-sm"><strong className="text-lg font-semibold tabular-nums">{money(total)}</strong> · {visible.length} {visible.length === 1 ? 'oportunidad' : 'oportunidades'}</p>
        <select aria-label="Ordenar oportunidades" className={input + ' sm:max-w-56'} value={order} onChange={e => setOrder(e.target.value)}>
          <option value="priority">Prioridad de atención</option><option value="value">Mayor valor primero</option>
        </select>
      </header>
      <ol className="divide-y divide-slate-100">
        {visible.slice(0,limit).map(({ deal, status, action, due, task, pendingCount }) => {
          const agenda = '/dashboard/embudo?vista=tareas&oportunidad=' + encodeURIComponent(deal.id);
          return <li key={deal.id + ':' + deal.revision} className="space-y-3 p-4 text-sm">
            <section className="grid items-start gap-3 break-words sm:grid-cols-2 xl:grid-cols-4">
              <hgroup className="min-w-0">
                <Link href={'/dashboard/embudo?ver='+encodeURIComponent(deal.id)} className="font-semibold hover:underline">{deal.title}</Link>
                <p className={muted}>{deal.contact_name}</p>
              </hgroup>
              <section className="min-w-0">
                <p className={'flex items-center gap-2 font-semibold ' + tones[status]}>
                  <CalendarDays size={16}/>{status === 'overdue' ? 'Vencida' : status === 'today' ? 'Hoy' : status === 'missing' ? 'Sin fecha' : 'Próxima'}
                  {due && status !== 'today' && <time dateTime={due}>{formatDate(due+'T12:00:00Z')}</time>}
                </p>
                <p className={muted}>{task ? 'Tarea' : 'Contacto'} · {action}</p>
              </section>
              <section className="min-w-0">
                <p className="font-semibold tabular-nums">{money(deal.value_cents)} · {stages.find(s => s.id === deal.stage)?.label}</p>
                {team && <p className={muted}>{deal.owner_email ? names.get(deal.owner_email) || deal.owner_email : 'Sin asignar'}</p>}
              </section>
              <Link className={secondary + ' w-fit xl:justify-self-end'} href={agenda}>{pendingCount ? 'Ver tareas · '+pendingCount : 'Crear tarea'}</Link>
            </section>
            <details>
              <summary className="w-fit cursor-pointer text-sm font-medium text-emerald-800">Editar seguimiento</summary>
              <OpportunityForm action={moveOpportunity} label="Guardar seguimiento" onSaved={data => save(deal,data)}
                className="mt-3 grid min-w-0 items-end gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-5">
                <input type="hidden" name="id" value={deal.id}/><input type="hidden" name="revision" value={deal.revision}/>
                <FollowUpFields item={deal} team={team}/>
              </OpportunityForm>
              <Link className="mt-2 block w-fit font-medium text-emerald-800 underline" href={'/dashboard/embudo?vista=cotizaciones&crear=1&oportunidad='+encodeURIComponent(deal.id)}>Preparar cotización</Link>
              {task && <p className={muted + ' mt-1'}>Para cambiar la fecha de la tarea, abre Ver tareas.</p>}
            </details>
          </li>;
        })}
      </ol>
      {visible.length > limit && <button className={secondary + ' m-4'} onClick={() => setLimit(limit+pageSize)}>Mostrar más</button>}
    </section>}
  </VStack>;
}
