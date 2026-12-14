import Link from 'next/link';
import { OpportunityForm } from './SaveOpportunity';
import { VStack } from '@astryxdesign/core/VStack';
import { createOpportunity, moveOpportunity } from '@/lib/crm/actions';
import { money } from '@/lib/crm/format';
import { salesTeam } from '@/lib/crm/pipeline';
import { listContacts, listOpportunities } from '@/lib/crm/queries';
import { requireDashboard } from '@/lib/crm/session';
import { STAGES, type Opportunity } from '@/lib/crm/types';
import { Field, PageTitle, fieldClass } from '@/components/dashboard/ui';

type Team = Awaited<ReturnType<typeof salesTeam>>;

function FollowUpFields({ team, item }: { team: Team | null; item?: Opportunity }) {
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

export default async function PipelinePage({ searchParams }: {
  searchParams: Promise<{ stage?: string; guardado?: string }>;
}) {
  const viewer = await requireDashboard('comercial');
  const admin = viewer.role === 'superadmin';
  const params = await searchParams;
  const stage = STAGES.find(s => s.id === params.stage)?.id;
  const [opportunities, contacts, team] = await Promise.all([
    listOpportunities(viewer, stage),
    admin ? listContacts({ all: true }) : [],
    admin ? salesTeam() : null,
  ]);
  const columns = STAGES.filter(s => !stage || stage === s.id);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Tegucigalpa' }).format(new Date());
  const active = opportunities.filter(item => !['ganado', 'perdido'].includes(item.stage));
  const due = active.filter(item => item.follow_up && item.follow_up <= today);
  return (
    <VStack gap={6}>
      <PageTitle title={admin ? 'Oportunidades' : 'Mis oportunidades'} />
      {params.guardado && <p role="status">Oportunidad guardada.</p>}
      <p role="status">{active.length} abiertas · {money(active.reduce((sum, item) => sum + item.value_cents, 0))} en curso · {due.length} por contactar hoy o vencidas</p>
      {admin && (contacts.length ? (
        <OpportunityForm action={createOpportunity} label="Crear oportunidad" className="grid items-end gap-3 border border-black/10 bg-white p-4 md:grid-cols-2 xl:grid-cols-4">
          <input type="hidden" name="opportunity_id" value={crypto.randomUUID()} />
          <Field label="Contacto">
            <select className={fieldClass} name="contact_id" required defaultValue="">
              <option value="" disabled>Elegir contacto</option>
              {contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name} · {contact.email}</option>)}
            </select>
          </Field>
          <Field label="Título"><input className={fieldClass} name="title" required /></Field>
          <Field label="Valor USD"><input className={fieldClass} name="value" type="number" min="0" max="21474836.47" step="0.01" required /></Field>
          <FollowUpFields team={team} />
        </OpportunityForm>
      ) : <Link className="underline" href="/dashboard/contactos">Añade un contacto para crear tu primera oportunidad</Link>)}
      {team?.length === 0 && <p>Para asignar oportunidades, añade un miembro con el rol Comercial en <Link href="/dashboard/equipo" className="underline">Equipo</Link>.</p>}
      {!admin && !opportunities.length && <p>No hay oportunidades asignadas en esta vista.</p>}
      <section aria-label="Etapas de venta" className={stage ? 'grid gap-3' : 'grid gap-3 md:grid-cols-2 xl:grid-cols-5'}>
        {columns.map(column => {
          const cards = opportunities.filter(item => item.stage === column.id);
          const total = cards.reduce((sum, card) => sum + card.value_cents, 0);
          return (
            <section key={column.id} className="min-w-0 border border-black/10 bg-white">
              <header className="border-b border-black/10 p-3">
                <h2 className="font-display text-2xl tracking-wide">{column.label}</h2>
                <p className="text-sm">{cards.length} · {money(total)}</p>
              </header>
              <ul className="space-y-2 p-2">
                {cards.map(card => (
                  <li key={card.id + card.revision} className="space-y-2 break-words border border-black/10 p-3 text-sm">
                    <h3 className="font-medium">{card.title}</h3>
                    <p>{card.contact_name}</p>
                    <a className="block break-all underline" href={`mailto:${card.email}`}>{card.email}</a>
                    {card.phone && <a className="block underline" href={`tel:${card.phone}`}>{card.phone}</a>}
                    <p className="font-display text-2xl">{money(card.value_cents)}</p>
                    {team && <p>{team.find(person => person.email === card.owner_email)?.name || 'Sin asignar'}</p>}
                    {card.next_step && <p>{card.next_step}</p>}
                    {card.follow_up && <p className="font-medium">
                      {due.includes(card) && (card.follow_up < today ? 'Vencido · ' : 'Hoy · ')}
                      <time dateTime={card.follow_up}>{card.follow_up.split('-').reverse().join('/')}</time>
                    </p>}
                    <details>
                      <summary className="cursor-pointer py-2 font-medium underline">Editar seguimiento</summary>
                      <OpportunityForm action={moveOpportunity} label="Guardar" className="grid min-w-0 grid-cols-1 gap-3">
                        <input type="hidden" name="id" value={card.id} />
                        <input type="hidden" name="revision" value={card.revision} />
                        <FollowUpFields team={team} item={card} />
                      </OpportunityForm>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </section>
    </VStack>
  );
}
