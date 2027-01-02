import { CrmDialog } from '@/components/dashboard/CrmDialog';
import Link from '@/components/dashboard/CrmLink';
import { OpportunityForm } from './SaveOpportunity';
import { Activity, Alerts, Settings } from './Center';
import { commercialSettings } from '@/lib/crm/commercial-data';
import { Quotes } from './Quotes';
import { Plan } from './Plan';
import { openStage } from '@/lib/crm/planning';
import { Report } from './Report';
import { Agenda } from './Agenda';
import { salesTasks } from '@/lib/crm/sales';
import { Board, FollowUpFields } from './Board';
import { VStack } from '@astryxdesign/core/VStack';
import { createOpportunity } from '@/lib/crm/actions';
import { salesTeam } from '@/lib/crm/pipeline';
import { listContacts, listOpportunities } from '@/lib/crm/queries';
import { requireDashboard } from '@/lib/crm/session';
import { STAGES } from '@/lib/crm/types';
import { Field } from '@/components/dashboard/ui';
import { Title, input as fieldClass, primary, secondary } from '@/components/dashboard/CrmKit';

export default async function PipelinePage({ searchParams }: {
  searchParams: Promise<{ vista?: string; estado?: string; actor?: string; kind?: string; before?: string; listo?: string; editar?: string; copiar?: string; oportunidad?: string; filtro?: string; creada?: string; dias?: string; stage?: string; guardado?: string; crear?: string; contacto?: string; pendientes?: string; ver?: string }>;
}) {
  const viewer = await requireDashboard('comercial');
  const admin = viewer.role === 'superadmin';
  const params = await searchParams;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Tegucigalpa' }).format(new Date());
  if (params.vista === 'ajustes') return <Settings saved={params.listo === '1'}/>;
  if (params.vista === 'actividad') return <Activity actor={params.actor} kind={params.kind} before={params.before}/>;
  if (params.vista === 'avisos') return <Alerts today={today} read={params.estado === 'leidos'}/>;
  if (params.vista === 'cotizaciones') return <Quotes today={today} params={params}/>;
  if (params.vista === 'prioridades') {
    const [items, tasks, team, settings] = await Promise.all([listOpportunities(viewer), salesTasks(viewer), admin ? salesTeam() : null, commercialSettings()]);
    const deals = items.filter(o => openStage(o.stage)).map(({ id, title, contact_name, stage, value_cents, owner_email, follow_up, next_step, revision }) =>
      ({ id, title, contact_name, stage, value_cents, owner_email, follow_up, next_step, revision }));
    const ids = new Set(deals.map(deal => deal.id));
    return <Plan rates={settings.config.rates} deals={deals} tasks={tasks.filter(t => ids.has(t.opportunity) && !t.done)} team={team} today={today}/>;
  }
  if (params.vista === 'tareas') {
    const [items, tasks] = await Promise.all([listOpportunities(viewer), salesTasks(viewer)]);
    return <Agenda selected={params.oportunidad} items={items} tasks={tasks} today={today} filter={params.filtro} created={params.creada === '1'}/>;
  }
  if (params.vista === 'reporte') {
    const [items, team] = await Promise.all([listOpportunities(viewer), admin ? salesTeam() : []]);
    return <Report items={items} team={team} today={today} period={params.dias}/>;
  }
  const stage = STAGES.find(s => s.id === params.stage)?.id;
  const [opportunities, contacts, team] = await Promise.all([
    listOpportunities(viewer, stage),
    admin ? listContacts({ all: true }) : [],
    admin ? salesTeam() : null,
  ]);
  const filtered = opportunities.filter(item => !params.ver || item.id === params.ver);
  return <VStack gap={4}>
    <Title subtitle="Arrastra una oportunidad a otra etapa o usa Editar seguimiento." actions={
      <nav className="flex flex-wrap gap-2">
        {admin && (contacts.length ? <CrmDialog kind="create" label="Nueva oportunidad" initialOpen={params.crear === '1'}>
            <OpportunityForm action={createOpportunity} label="Crear oportunidad" className="grid items-end gap-3 mt-5 sm:grid-cols-2">
              <input type="hidden" name="opportunity_id" value={crypto.randomUUID()} />
              <Field label="Contacto">
                <select className={fieldClass} name="contact_id" required defaultValue={params.contacto || ""}>
                  <option value="" disabled>Elegir contacto</option>
                  {contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name} · {contact.email}</option>)}
                </select>
              </Field>
              <Field label="Título"><input className={fieldClass} name="title" required /></Field>
              <Field label="Valor USD"><input className={fieldClass} name="value" type="number" min="0" max="21474836.47" step="0.01" required /></Field>
              <FollowUpFields team={team} />
            </OpportunityForm>
            {team?.length === 0 && <p className="mt-3 text-sm">Añade responsables con el rol Comercial en <Link href="/dashboard/equipo" className="underline">Equipo</Link>.</p>}
          </CrmDialog> : <Link className={primary + ' w-fit'} href="/dashboard/contactos">Añadir primer contacto</Link>)}
        <Link href="/dashboard/embudo?pendientes=1" className={secondary}>Por contactar hoy</Link>
        <Link href="/dashboard/embudo?vista=prioridades" className={secondary}>Prioridades y proyección</Link>
      </nav>
    }>{admin ? 'Oportunidades' : 'Mis oportunidades'}</Title>
    {params.guardado && <p role="status" className="text-sm text-emerald-800">Oportunidad guardada.</p>}

    {(params.ver || params.pendientes || stage) && <Link className="text-sm font-medium text-emerald-800 hover:underline" href="/dashboard/embudo">← Ver todo el embudo</Link>}
    <Board key={JSON.stringify([stage,params.ver,params.pendientes,filtered.map(o => [o.id,o.revision])])}
      initial={filtered} team={team} today={today} pendingOnly={params.pendientes === '1'} stage={stage} expanded={!!params.ver} />
  </VStack>;
}
