import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { createAutomation, deleteAutomation } from '@/lib/crm/actions';
import { formatDate } from '@/lib/crm/format';
import { listAutomations } from '@/lib/crm/queries';
import { requireDashboard } from '@/lib/crm/session';
import { Field, Rate } from '@/components/dashboard/ui';
import { Title, Quiet, input, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';

export default async function AutomationsPage() {
  await requireDashboard();
  const automations = await listAutomations();
  return <VStack gap={4}>
    <Title subtitle="Crea una secuencia de correos, esperas y etiquetas para los nuevos contactos.">Automatizaciones</Title>
    <ContactForm action={createAutomation} className={surface+' grid items-end gap-3 p-4 md:grid-cols-3'}>
      <Field label="Nombre"><input className={input} name="name" maxLength={120} required/></Field>
      <Field label="Meta"><input className={input} name="goal" placeholder="Agendar visita"/></Field>
      <button className={primary}>Crear flujo</button>
    </ContactForm>
    {automations.length ? <ul className={surface+' divide-y divide-slate-100'}>
      {automations.map(flow => <li key={flow.id} className="flex flex-wrap items-center gap-3 p-4">
        <section className="min-w-0 grow basis-56 break-words">
          <Link href={'/dashboard/mensajes/automatizaciones/'+flow.id} className="text-sm font-semibold text-emerald-800 hover:underline">{flow.name}</Link>
          <p className={muted}>{formatDate(flow.created_at)} · {flow.steps.length} pasos · {flow.status === 'draft' ? 'borrador' : flow.status}</p>
        </section>
        <p className={muted}>Apertura <Rate value={flow.opened_rate}/></p>
        <Link className={secondary} href={'/dashboard/mensajes/automatizaciones/'+flow.id}>Abrir flujo</Link>
        {flow.status !== 'activa' && <details><summary className="cursor-pointer text-sm text-rose-800">Eliminar</summary>
          <ContactForm action={deleteAutomation}><input type="hidden" name="id" value={flow.id}/>
            <button className={secondary}>Confirmar eliminación</button>
          </ContactForm>
        </details>}
      </li>)}
    </ul> : <Quiet>Aún no hay flujos.</Quiet>}
  </VStack>;
}
