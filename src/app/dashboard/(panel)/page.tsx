import Link from '@/components/dashboard/CrmLink';
import { CalendarDays, CircleDollarSign, Columns3, Plus, Users, type LucideIcon } from 'lucide-react';
import { VStack } from '@astryxdesign/core/VStack';
import { recentSiteEvents } from '@/lib/crm/site-events';
import { formatDateTime, initials, money } from '@/lib/crm/format';
import { overview } from '@/lib/crm/queries';
import { salesPulse } from '@/lib/crm/insights';
import { requireDashboard } from '@/lib/crm/session';
import { STAGES } from '@/lib/crm/types';
import { BlockTitle, primary, Quiet, surface, Title } from '@/components/dashboard/CrmKit';
import { ContactChart } from '@/components/dashboard/ContactChart';

function Metric({ icon: Icon, label, value, info, href, color }: {
  icon: LucideIcon; label: string; value: string; info: string; href: string; color: string;
}) {
  return <Link href={href} className={surface + ' p-4 transition hover:border-emerald-500 sm:p-5'}>
    <p className="flex flex-col items-start gap-2 text-sm font-medium text-slate-600 sm:flex-row sm:items-center">
      <Icon aria-hidden className={`size-8 rounded-lg p-1.5 ${color}`} />{label}
    </p>
    <strong className="mt-3 block break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</strong>
    <p className="mt-1 text-xs leading-5 text-slate-500">{info}</p>
  </Link>;
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await requireDashboard();
  const { dias } = await searchParams;
  const days = dias === '90' ? 90 : dias === '30' ? 30 : 7;
  const [data, events, pulse] = await Promise.all([overview(), recentSiteEvents(), salesPulse(days)]);
  const stages = STAGES.map(stage => ({ ...stage, ...data.stages.find(row => row.stage === stage.id) }));
  const stageColors = ['fill-sky-500','fill-indigo-500','fill-amber-500','fill-emerald-500','fill-rose-400'];
  const largest = Math.max(1, ...stages.map(stage => stage.count || 0));
  const closed = (stages[3].count || 0) + (stages[4].count || 0);
  const open = stages.slice(0,3).reduce((sum, stage) => sum + (stage.count || 0), 0);
  const date = new Intl.DateTimeFormat('es-HN', { dateStyle: 'full', timeZone: 'America/Tegucigalpa' }).format(new Date());
  const frame = surface + ' p-5 sm:p-6';
  return <VStack gap={5}>
    <Title subtitle={date} actions={<Link className={primary} href="/dashboard/embudo?crear=1"><Plus size={17}/> Nueva oportunidad</Link>}>Resumen comercial</Title>
    <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Metric icon={Users} color="bg-sky-50 text-sky-700" label="Contactos" value={String(data.contacts)} info={`${data.last7} nuevos en 7 días`} href="/dashboard/contactos" />
      <Metric icon={Columns3} color="bg-violet-50 text-violet-700" label="Embudo abierto" value={money(data.pipeline)} info={`${open} oportunidades abiertas`} href="/dashboard/embudo" />
      <Metric icon={CircleDollarSign} color="bg-emerald-50 text-emerald-700" label="Cobrado en tienda" value={money(data.revenue)} info="Pedidos pagados · USD" href="/dashboard/tienda" />
      <Metric icon={CalendarDays} color="bg-amber-50 text-amber-700" label="Citas del mes" value={String(data.bookings)} info="Sin contar cancelaciones" href="/dashboard/citas/agenda" />
    </section>
    <section className="grid gap-4 xl:grid-cols-5">
      <section className="min-w-0 xl:col-span-3"><ContactChart key={days} trend={pulse.trend}/></section>
      <section className={frame + ' xl:col-span-2'}>
        <BlockTitle href="/dashboard/embudo" label="Abrir embudo">Oportunidades</BlockTitle>
        <p className="mt-2 text-sm text-slate-500">{closed ? `${Math.round(100 * (stages[3].count || 0) / closed)}% de las cerradas se ganaron` : 'Sin oportunidades cerradas'}</p>
        <ul className="mt-4 space-y-3">{stages.map((stage,index) => <li key={stage.id}>
          <Link href={`/dashboard/embudo?stage=${stage.id}`} className="block hover:text-emerald-800">
            <p className="flex justify-between gap-2 text-sm tabular-nums"><strong className="font-medium">{stage.label} · {stage.count || 0}</strong>{money(stage.value || 0)}</p>
            <svg className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden><rect height="100%" width={`${100*(stage.count || 0)/largest}%`} className={stageColors[index]} /></svg>
          </Link>
        </li>)}</ul>
      </section>
    </section>
    <section className="grid gap-4 xl:grid-cols-5">
      <section className={frame + ' xl:col-span-3'}>
        <BlockTitle href="/dashboard/embudo?pendientes=1" label="Ver pendientes">Por contactar · {pulse.due}</BlockTitle>
        {!pulse.due && <Quiet>No hay seguimientos vencidos ni previstos para hoy.</Quiet>}
        <ul className="mt-3 divide-y divide-slate-100">{pulse.tasks.map(task => <li key={task.id} className="flex items-center gap-3 py-3">
          <strong className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs text-slate-600">{initials(task.name)}</strong>
          <section className="min-w-0 flex-1">
            <Link className="block truncate text-sm font-semibold hover:underline" href={`/dashboard/contactos/${task.contactId}`}>{task.name}</Link>
            <Link className="block truncate text-sm text-slate-500 hover:underline" href={`/dashboard/embudo?ver=${task.id}`}>{task.step}</Link>
          </section>
          <Link className={task.late ? 'text-xs font-medium text-rose-700' : 'text-xs font-medium text-emerald-800'} href={`/dashboard/embudo?ver=${task.id}`}>{task.late ? 'Vencido · ' + task.due.slice(5).split('-').reverse().join('/') : 'Hoy'}</Link>
        </li>)}</ul>
      </section>
      <section className={frame + ' xl:col-span-2'}>
        <BlockTitle href="/dashboard/citas/agenda" label="Ver agenda">Próximas citas</BlockTitle>
        {!pulse.nextBookings.length && <Quiet>No tienes citas próximas.</Quiet>}
        <ul className="mt-3 divide-y divide-slate-100">{pulse.nextBookings.map(b => <li className="py-3 text-sm" key={b.id}>
          <p className="font-medium">{b.title}</p><p className="mt-1 text-slate-500">{formatDateTime(b.start)} · {b.name || 'Sin contacto'}</p>
        </li>)}</ul>
      </section>
    </section>
    <section className="grid gap-4 xl:grid-cols-3">
      <section className={frame}>
        <BlockTitle href="/dashboard/mensajes/campanas">Campañas</BlockTitle>
        <p className="my-2 text-sm text-slate-500">{data.campaigns} enviadas · {data.subscribers} suscriptores</p>
        {data.campaignsList.map(c => <Link key={c.id} href={`/dashboard/mensajes/campanas/${c.id}`} className="flex justify-between gap-3 border-t border-slate-100 py-3 text-sm hover:underline">{c.name}<small>{c.status === 'enviada' ? c.opened_rate + '% apertura' : 'Borrador'}</small></Link>)}
      </section>
      <section className={frame}>
        <BlockTitle href="/dashboard/contactos/envios">Formularios</BlockTitle>
        {!data.submits.length && <Quiet>Aún no hay envíos.</Quiet>}
        {data.submits.map(s => <p key={s.id} className="mt-3 text-sm">{s.name}<small className="block text-slate-500">{s.form_name} · {formatDateTime(s.created_at)}</small></p>)}
      </section>
      <section className={frame}>
        <BlockTitle href="/dashboard/medicion" label="Abrir medición">Eventos web · 30 días</BlockTitle>
        {!events.length && <Quiet>Sin eventos en este período.</Quiet>}
        {events.map(e => <p key={e.source_site + ':' + e.event_name} className="mt-3 break-words text-sm">{e.source_site}<small className="block text-slate-500">{e.event_name} · {e.total}</small></p>)}
      </section>
    </section>
  </VStack>;
}
