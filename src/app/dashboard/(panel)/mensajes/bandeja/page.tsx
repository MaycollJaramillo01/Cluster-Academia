import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Title, Quiet, primary, secondary, surface, input, muted } from '@/components/dashboard/CrmKit';
import { requireDashboard } from '@/lib/crm/session';
import { getContact, listMessages, listThreads, listTemplates } from '@/lib/crm/queries';
import { channelLabel } from '@/lib/crm/commercial';
import { commercialSettings, inboxDraft } from '@/lib/crm/commercial-data';
import { toggleThread } from '@/lib/crm/commercial-actions';
import { operationsEnabled } from '@/lib/crm/automations';
import { emailConfigured } from '@/lib/crm/deliver';
import { formatDateTime } from '@/lib/crm/format';
import { Composer } from './Composer';

const base = '/dashboard/mensajes/bandeja';
const labels = { pendiente:'Por responder', fallido:'Envío sin confirmar', respondida:'Respondida', resuelta:'Resuelta' };

export default async function InboxPage({ searchParams }: {
  searchParams: Promise<{ contacto?:string; q?:string; canal?:string; estado?:string; error?:string; guardado?:string; enviado?:string }>;
}) {
  const viewer = await requireDashboard();
  const params = await searchParams;
  const search = params.q?.trim().toLowerCase() || '';
  const threads = (await listThreads()).filter(t =>
    (!params.canal || channelLabel(t.channel) === params.canal) && (!params.estado || t.status === params.estado) &&
    [t.name,t.email,t.phone,t.last_body].join(' ').toLowerCase().includes(search));
  const id = params.contacto || threads[0]?.id;
  const active = threads.find(t => t.id === id);
  const query = new URLSearchParams({ q:params.q || '',canal:params.canal || '',estado:params.estado || '' });
  const [contact,messages,templates,draft,{config}] = await Promise.all([
    id ? getContact(id) : null, id ? listMessages(id) : [], listTemplates('mine'),
    id ? inboxDraft(viewer.email,id) : null,commercialSettings(),
  ]);
  return <VStack gap={4}>
    <Title subtitle="Correo, WhatsApp y SMS reunidos por contacto. Los filtros se aplican al último mensaje.">Bandeja unificada</Title>
    <form action={base} className="flex flex-wrap gap-2">
      <input className={input+' flex-1 basis-56'} type="search" name="q" aria-label="Buscar conversación" placeholder="Contacto, teléfono o mensaje" defaultValue={params.q}/>
      <select className={input+' sm:max-w-48'} name="canal" aria-label="Canal" defaultValue={params.canal}>
        <option value="">Todos los canales</option><option>Correo</option><option>WhatsApp</option><option>SMS</option>
      </select>
      <select className={input+' sm:max-w-56'} name="estado" aria-label="Estado" defaultValue={params.estado}>
        <option value="">Todos los estados</option>{Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button className={primary}>Filtrar</button><Link className={secondary} href={base}>Limpiar</Link>
    </form>
    {params.error && <p role="alert" className="text-sm text-rose-800">No se confirmó el envío. Comprueba la entrega antes de reintentar.</p>}
    {(params.guardado || params.enviado) && <p role="status" className="text-sm text-emerald-800">{params.guardado ? 'Borrador guardado.' : 'Correo aceptado por el proveedor.'}</p>}
    <section className={surface+' grid items-start overflow-hidden lg:grid-cols-3'}>
      <aside className="min-w-0 border-b border-slate-200 lg:border-b-0">
        <p className="p-4 text-sm font-semibold">Conversaciones · {threads.length}</p>
        <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto lg:max-h-dvh">
          {threads.map(t => <li key={t.id}><Link aria-current={id === t.id ? 'page' : undefined}
            href={base+'?'+query+'&contacto='+encodeURIComponent(t.id)} className={'block space-y-1 p-4 text-sm '+(id === t.id ? 'bg-emerald-50' : 'hover:bg-slate-50')}>
            <strong className="block truncate">{t.name}</strong>
            <p className="truncate text-slate-600">{t.last_body}</p>
            <small className={t.status === 'fallido' ? 'text-rose-700' : 'text-emerald-800'}>{channelLabel(t.channel)} · {labels[t.status]}</small>
          </Link></li>)}
        </ul>
      </aside>
      <article className="min-w-0 space-y-4 p-4 lg:col-span-2 lg:border-l lg:border-slate-200">
        {!contact ? <Quiet>No hay conversaciones para esta selección.</Quiet> : <>
          <header className="flex flex-wrap items-center justify-between gap-2">
            <section className="min-w-0 break-words">
              <Link className="text-base font-semibold text-emerald-800 hover:underline" href={'/dashboard/contactos/'+encodeURIComponent(contact.id)}>{contact.name}</Link>
              <p className={muted}>{contact.email.endsWith('.invalid') ? contact.phone : contact.email}</p>
            </section>
            {active && <ContactForm action={toggleThread}>
              <input type="hidden" name="contact" value={contact.id}/><input type="hidden" name="message" value={active.message}/>
              {!active.resolved && <input type="hidden" name="resolve" value="1"/>}
              <button className={secondary}>{active.resolved ? 'Reabrir conversación' : 'Marcar resuelta'}</button>
            </ContactForm>}
          </header>
          <ol className="max-h-96 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-3" aria-label="Más recientes primero">
            {messages.reverse().map(m => <li key={m.id} className={'max-w-md break-words rounded-xl p-3 text-sm '+(m.direction === 'out' ? 'ml-auto bg-brand-600 text-white' : 'border border-slate-200 bg-white')}>
              {m.subject && <strong className="mb-1 block">{m.subject}</strong>}
              <p className="whitespace-pre-wrap">{m.body}</p>
              <small className="mt-1 block opacity-80">{channelLabel(m.channel)} · {formatDateTime(m.created_at)}{m.direction === 'out' && !m.delivered ? ' · Envío sin confirmar' : ''}</small>
            </li>)}
          </ol>
          <Composer token={crypto.randomUUID()} key={contact.id} contact={contact.id} recipient={contact.email} draft={draft} signature={config.signature}
            enabled={operationsEnabled() && emailConfigured() && !contact.email.toLowerCase().endsWith('.invalid')} templates={templates.filter(t => t.body)}/>
        </>}
      </article>
    </section>
  </VStack>;
}
