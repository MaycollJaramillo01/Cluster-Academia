'use client';

import { useState } from 'react';
import Link from '@/components/dashboard/CrmLink';
import { CalendarDays, GripVertical, UserRound } from 'lucide-react';
import { moveOpportunity } from '@/lib/crm/actions';
import { STAGES, type Opportunity } from '@/lib/crm/types';
import { money } from '@/lib/crm/format';
import type { salesTeam } from '@/lib/crm/pipeline';
import { Field } from '@/components/dashboard/ui';
import { heading, input as fieldClass, stageColors, surface } from '@/components/dashboard/CrmKit';
import { OpportunityForm } from './SaveOpportunity';

type Team = Awaited<ReturnType<typeof salesTeam>>;

export function FollowUpFields({ team, item }: { team: Team | null; item?: Pick<Opportunity,'stage' | 'owner_email' | 'follow_up' | 'next_step'> }) {
  const missing = item?.owner_email && !team?.some(person => person.email === item.owner_email);
  return (
    <>
      <Field label="Etapa">
        <select className={fieldClass} name="stage" defaultValue={item?.stage ?? 'nuevo'}>
          {STAGES.map(stage => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
        </select>
      </Field>
      {team && <Field label="Responsable">
        <select className={fieldClass} name="owner" defaultValue={item?.owner_email ?? ''}>
          <option value="">Sin asignar</option>
          {missing && <option disabled value={item.owner_email!}>Reasignar responsable</option>}
          {team.map(person => <option key={person.email} value={person.email}>{person.name} · {person.email}</option>)}
        </select>
      </Field>}
      <Field label="Próximo contacto">
        <input className={fieldClass} type="date" name="follow_up" defaultValue={item?.follow_up ?? ''} />
      </Field>
      <Field label="Siguiente paso">
        <input className={fieldClass} name="next_step" maxLength={300} defaultValue={item?.next_step ?? ''} />
      </Field>
    </>
  );
}


function open(item: Opportunity) {
  return item.stage !== 'ganado' && item.stage !== 'perdido';
}

export function Board({ initial, team, today, pendingOnly, stage, expanded }: {
  initial: Opportunity[]; team: Team | null; today: string; pendingOnly: boolean; stage?: string; expanded: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [dragged, setDragged] = useState('');
  const [hovered, setHovered] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [owner, setOwner] = useState('');
  const [search, setSearch] = useState('');
  const isDue = (item: Opportunity) => open(item) && !!item.follow_up && item.follow_up <= today;
  const visible = rows.filter(item => (!pendingOnly || isDue(item)) &&
    (!owner || (owner === '-' ? !item.owner_email : item.owner_email === owner)) &&
    [item.title,item.contact_name,item.email].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const active = visible.filter(open);
  const due = active.filter(isDue);
  const single = stage || expanded;
  const columns = STAGES.filter(s => (!stage || s.id === stage) && (!expanded || visible.some(item => item.stage === s.id)));

  async function drop(next: string) {
    const item = rows.find(row => row.id === dragged);
    setDragged('');
    setHovered('');
    if (!item || busy || next === item.stage) return;
    setBusy(true);
    setFeedback('Guardando cambio…');
    const data = new FormData();
    for (const [key,value] of Object.entries({ id: item.id, revision: item.revision, stage: next,
      owner: item.owner_email, next_step: item.next_step, follow_up: item.follow_up })) data.set(key,String(value ?? ''));
    try {
      if (await moveOpportunity(data) !== 'guardado') {
        setFeedback('La oportunidad cambió. Actualiza el tablero antes de volver a moverla.');
        return;
      }
      setRows(current => current.map(row => row.id !== item.id ? row : { ...row, stage: next, revision: row.revision + 1 }));
      setFeedback(`${item.title} pasó a ${STAGES.find(s => s.id === next)?.label}.`);
    } catch {
      setFeedback('No se pudo confirmar el cambio. Actualiza el tablero.');
    } finally { setBusy(false); }
  }

  return <section aria-label="Tablero comercial" className="space-y-4">
    <header className="flex flex-wrap items-center gap-3">
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar oportunidad o contacto" aria-label="Buscar oportunidad o contacto" className={fieldClass + ' sm:max-w-xs'} />
      {team && <select value={owner} onChange={e => setOwner(e.target.value)} className={fieldClass + ' sm:max-w-xs'} aria-label="Filtrar por responsable">
        <option value="">Todos los responsables</option><option value="-">Sin asignar</option>
        {team.map(member => <option key={member.email} value={member.email}>{member.name}</option>)}
      </select>}
    </header>
    <p className="text-sm text-slate-600">{active.length} abiertas · <strong>{money(active.reduce((sum,item) => sum + item.value_cents, 0))}</strong> en curso · {due.length} por contactar hoy o vencidas</p>
    <p role="status" className="text-sm font-medium text-emerald-800 empty:hidden">{feedback}</p>
    {!visible.length && <p className={surface + ' p-5 text-sm'}>Sin oportunidades en esta vista.</p>}
    {!!visible.length && <section aria-label="Etapas de venta" className={single ? 'grid gap-3' : 'grid gap-3 md:grid-cols-2 xl:grid-cols-5'}>
      {columns.map(column => {
        const cards = visible.filter(item => item.stage === column.id);
        const total = cards.reduce((sum, card) => sum + card.value_cents, 0);
        return <section key={column.id} aria-label={column.label} onDragOver={event => {
          if (!dragged || busy) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          setHovered(column.id);
        }} onDrop={event => { event.preventDefault(); void drop(column.id); }}
          className={`min-w-0 rounded-2xl border p-2 ${hovered === column.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-slate-100'}`}>
          <header className="px-2 py-3">
            <h2 className={heading + ' flex items-center gap-2'}>
              <i className={'size-2 shrink-0 rounded-full ' + stageColors[STAGES.indexOf(column)]}/>{column.label}
              <small className="ml-auto text-xs text-slate-500">{cards.length}</small>
            </h2>
            <p className="mt-1 text-sm tabular-nums text-slate-600">{money(total)}</p>
          </header>
          {!cards.length && <p className="rounded-xl border border-dashed border-slate-300 px-2 py-5 text-center text-xs text-slate-500">{dragged ? 'Soltar aquí' : 'Sin oportunidades'}</p>}
          <ul className={single ? 'grid gap-3 md:grid-cols-2 xl:grid-cols-3' : 'space-y-2'}>
            {cards.map(card => <li key={card.id} draggable={!single && !busy} onDragStart={event => {
              event.dataTransfer.effectAllowed='move';
              event.dataTransfer.setData('text/plain', card.id);
              setDragged(card.id);
            }} onDragEnd={() => { setDragged(''); setHovered(''); }}
              className={surface + ' space-y-2 break-words p-3 text-sm shadow-sm ' + (dragged === card.id ? 'opacity-60' : '')}>
              <header className="flex items-start justify-between gap-1">
                <h3 className="font-sans text-sm font-semibold normal-case leading-snug tracking-normal">{card.title}</h3>
                {!single && <GripVertical aria-hidden size={17} className="shrink-0 cursor-grab text-slate-400"/>}
              </header>
              {team ? <Link className="block text-slate-600 hover:underline" draggable={false} href={`/dashboard/contactos/${card.contact_id}`}>{card.contact_name}</Link> : <p>{card.contact_name}</p>}
              <p className="text-base font-semibold tabular-nums">{money(card.value_cents)}</p>
              {card.next_step && <p className="text-slate-600">{card.next_step}</p>}
              {open(card) && card.follow_up && <p className={`flex flex-wrap items-center gap-1 text-xs font-medium ${isDue(card) ? 'text-rose-700' : 'text-slate-600'}`}>
                <CalendarDays size={14}/>{isDue(card) && (card.follow_up < today ? 'Vencido' : 'Hoy')} {card.follow_up.split('-').reverse().join('/')}
              </p>}
              {team && <p className="flex items-center gap-1 text-xs text-slate-600"><UserRound size={14}/>{team.find(p => p.email === card.owner_email)?.name || 'Sin asignar'}</p>}
              <details open={expanded} draggable={false} onDragStart={event => event.preventDefault()} className="border-t border-slate-100 pt-2">
                <summary className="cursor-pointer py-1 text-xs font-medium text-emerald-800">Editar seguimiento</summary>
                <a href={`mailto:${card.email}`} className="block break-all py-1 text-xs underline">{card.email}</a>
                {card.phone && <a className="block py-1 text-xs underline" href={`tel:${card.phone}`}>{card.phone}</a>}
                <Link className="block py-1 text-xs font-medium text-emerald-800 underline" href={'/dashboard/embudo?vista=cotizaciones&crear=1&oportunidad='+encodeURIComponent(card.id)}>Preparar cotización</Link>
                <OpportunityForm action={moveOpportunity} label="Guardar" className="mt-2 grid min-w-0 grid-cols-1 gap-3">
                  <input type="hidden" name="id" value={card.id} />
                  <input type="hidden" name="revision" value={card.revision} />
                  <FollowUpFields team={team} item={card} />
                </OpportunityForm>
              </details>
            </li>)}
          </ul>
        </section>;
      })}
    </section>}
  </section>;
}
