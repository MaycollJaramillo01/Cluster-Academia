import { CrmDialog } from '@/components/dashboard/CrmDialog';
import { VStack } from '@astryxdesign/core/VStack';
import { CalendarClock, Check, RotateCcw } from 'lucide-react';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Title, Quiet, primary, secondary, input, surface, muted } from '@/components/dashboard/CrmKit';
import { Field } from '@/components/dashboard/ui';
import { formatDate } from '@/lib/crm/format';
import type { Opportunity } from '@/lib/crm/types';
import type { salesTasks } from '@/lib/crm/sales';
import { saveTask } from '@/lib/crm/sales-action';

type Task = Awaited<ReturnType<typeof salesTasks>>[number];
const base = '/dashboard/embudo?vista=tareas';
const tabs = { pendientes: 'Pendientes', vencidas: 'Vencidas', hoy: 'Hoy', proximas: 'Próximas', hechas: 'Completadas' };

function TaskControls({ task }: { task: Task }) {
  const fields = <><input type="hidden" name="id" value={task.id}/><input type="hidden" name="revision" value={task.revision}/></>;
  return <footer className="flex flex-wrap items-center gap-2">
    {!task.done && <CrmDialog kind="schedule" label="Reprogramar" title={task.title}>
      <ContactForm action={saveTask} className="mt-2 flex flex-wrap gap-2">
        {fields}<input type="hidden" name="operation" value="move"/>
        <input className={input + ' max-w-44'} aria-label="Nueva fecha" type="date" name="date" defaultValue={task.due} required/>
        <button className={secondary}>Guardar</button>
      </ContactForm>
    </CrmDialog>}
    <ContactForm action={saveTask}>
      {fields}<input type="hidden" name="operation" value={task.done ? 'reopen' : 'finish'}/>
      <button className={secondary}>{task.done ? <><RotateCcw size={16}/>Reabrir</> : <><Check size={16}/>Completar</>}</button>
    </ContactForm>
  </footer>;
}

export function Agenda({ items, tasks, today, filter, created, selected }: {
  items: Opportunity[]; tasks: Task[]; today: string; filter?: string; created: boolean; selected?: string;
}) {
  const byId = new Map(items.map(item => [item.id, item]));
  const selectedItem = selected ? byId.get(selected) : null;
  const query = selectedItem ? '&oportunidad=' + encodeURIComponent(selectedItem.id) : '';
  const dates = [
    ...tasks.map(task => ({ task, item: byId.get(task.opportunity), due: task.due })),
    ...items.filter(item => item.follow_up && !['ganado','perdido'].includes(item.stage))
      .map(item => ({ task: null, item, due: item.follow_up! })),
  ].filter(entry => entry.item && (!selectedItem || entry.item.id === selectedItem.id)).sort((a,b) => a.due.localeCompare(b.due));
  const current = filter && Object.hasOwn(tabs, filter) ? filter : 'pendientes';
  const matching = (key: string) => dates.filter(({ task, due }) => {
    if (task?.done) return key === 'hechas';
    return key === 'pendientes' || key === (due < today ? 'vencidas' : due === today ? 'hoy' : 'proximas');
  });
  const visible = matching(current);
  return <VStack gap={4}>
    <Title subtitle="Las tareas y los próximos contactos siguen al responsable de cada oportunidad.">Tareas y agenda</Title>
    {selected && <header className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <strong>{selectedItem ? selectedItem.title + ' · ' + selectedItem.contact_name : 'Esta oportunidad ya no está disponible.'}</strong>
      <Link className={secondary} href={base}>Ver agenda completa</Link>
    </header>}
    {created && <p role="status" className="text-sm text-emerald-800">Tarea creada.</p>}
    {items.length > 0 ? <ContactForm action={saveTask} className={surface + ' grid items-end gap-3 p-4 md:grid-cols-2 xl:grid-cols-4'}>
      <input type="hidden" name="id" value={crypto.randomUUID()}/><input type="hidden" name="operation" value="create"/>
      <Field label="Tarea"><input className={input} name="title" maxLength={240} required placeholder="Enviar cotización"/></Field>
      <Field label="Oportunidad"><select className={input} required name="opportunity" defaultValue={selectedItem?.id || ""}>
        <option value="" disabled>Elegir oportunidad</option>
        {items.map(o => <option value={o.id} key={o.id}>{o.title} · {o.contact_name}</option>)}
      </select></Field>
      <Field label="Vencimiento"><input className={input} type="date" name="date" defaultValue={today} required/></Field>
      <button className={primary}>Crear tarea</button>
    </ContactForm> : <Quiet>Necesitas una oportunidad para crear tareas.</Quiet>}
    <nav className="flex flex-wrap gap-2" aria-label="Filtrar agenda">
      {Object.entries(tabs).map(([key,label]) => <Link key={key} href={base + query + '&filtro=' + key}
        aria-current={current === key ? 'page' : undefined} className={current === key ? primary : secondary}>{label} · {matching(key).length}</Link>)}
    </nav>
    {visible.length ? <ol className={surface + ' divide-y divide-slate-100'}>
      {visible.map(({task, item, due}) => item && <li key={task ? 'task'+task.id : 'op'+item.id} className="flex flex-wrap items-center gap-4 p-4">
        <time dateTime={due} className={'flex w-36 items-center gap-2 text-sm font-medium ' + (due < today && !task?.done ? 'text-rose-700' : 'text-slate-600')}>
          <CalendarClock size={17}/>{due === today ? 'Hoy' : formatDate(due+'T12:00:00Z')}
        </time>
        <section className="min-w-0 grow basis-52 break-words">
          <strong className="text-sm">{task?.title || item.next_step || 'Seguimiento comercial'}</strong>
          <p className={muted}>{item.contact_name} · {item.title} · {item.owner_email || 'Sin asignar'}</p>
        </section>
        {task && <TaskControls task={task}/>}
        <Link href={'/dashboard/embudo?ver='+encodeURIComponent(item.id)} className="text-sm font-medium text-emerald-800 hover:underline">{task ? 'Ver oportunidad' : 'Editar seguimiento'}</Link>
      </li>)}
    </ol> : <Quiet>Sin actividades para este filtro.</Quiet>}
  </VStack>;
}
