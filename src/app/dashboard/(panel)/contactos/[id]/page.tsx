import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { notFound } from 'next/navigation';
import { Mail, MapPin, MessagesSquare, Phone, Plus } from 'lucide-react';
import { VStack } from '@astryxdesign/core/VStack';
import { addNote, deleteContact, deleteNote, updateContact } from '@/lib/crm/actions';
import { formatDate, formatDateTime, initials, money } from '@/lib/crm/format';
import { academyMoney } from '@/lib/valux/money';
import { getContact, listMembershipNames } from '@/lib/crm/queries';
import { contactActivity } from '@/lib/crm/insights';
import { requireDashboard } from '@/lib/crm/session';
import { STAGES } from '@/lib/crm/types';
import { Field, Notice } from '@/components/dashboard/ui';
import { Title, BlockTitle, Quiet, surface, input as fieldClass, primary, secondary } from '@/components/dashboard/CrmKit';

export default async function ContactPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireDashboard();
  const { id } = await params;
  const query = await searchParams;
  const [contact, activity, memberships] = await Promise.all([getContact(id), contactActivity(id), listMembershipNames()]);
  if (!contact) notFound();
  const location = [contact.city, contact.state, contact.country].filter(Boolean).join(', ');
  const create = '/dashboard/embudo?crear=1&contacto=' + encodeURIComponent(id);
  const box = surface + ' p-5';
  return <VStack gap={5}>
    <Link href="/dashboard/contactos" className="w-fit text-sm text-slate-600 hover:underline">← Todos los contactos</Link>
    <Title subtitle={`Contacto desde el ${formatDate(contact.created_at)}`} actions={
      <section className="flex flex-wrap gap-2">
        <Link className={secondary} href={`/dashboard/mensajes/bandeja?contacto=${encodeURIComponent(id)}`}><MessagesSquare size={16}/> Mensajes</Link>
        <Link className={primary} href={create}><Plus size={17}/> Nueva oportunidad</Link>
      </section>
    }>{contact.name}</Title>
    {query.error === 'correo' && <Notice>Ese correo ya pertenece a otro contacto.</Notice>}
    <section className="grid items-start gap-4 xl:grid-cols-3">
      <aside className="min-w-0 space-y-4">
        <section className={box + ' space-y-4 break-words text-sm'}>
          <strong className="grid size-14 place-items-center rounded-full bg-emerald-100 text-lg text-emerald-900">{initials(contact.name)}</strong>
          <a className="flex items-center gap-2 break-all hover:underline" href={`mailto:${contact.email}`}><Mail size={16} className="shrink-0 text-slate-500"/>{contact.email}</a>
          {contact.phone && <a className="flex items-center gap-2 hover:underline" href={`tel:${contact.phone}`}><Phone size={16}/>{contact.phone}</a>}
          {location && <p className="flex items-center gap-2"><MapPin size={16}/>{location}</p>}
          <dl className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
            <dt className="text-slate-500">Origen</dt><dd>{contact.source || 'Sin registrar'}</dd>
            <dt className="text-slate-500">Membresía</dt><dd>{contact.membership || 'Sin membresía'}</dd>
            <dt className="text-slate-500">Etiquetas</dt><dd>{contact.tags.join(', ') || 'Sin etiquetas'}</dd>
          </dl>
          <details open={!!query.error}>
            <summary className="cursor-pointer font-semibold text-emerald-800">Editar contacto</summary>
            <ContactForm action={updateContact} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={contact.id} />
              <Field label="Nombre"><input className={fieldClass} name="name" defaultValue={contact.name} required /></Field>
          <Field label="Correo"><input className={fieldClass} name="email" type="email" defaultValue={contact.email} required /></Field>
          <Field label="Teléfono"><input className={fieldClass} name="phone" defaultValue={contact.phone || ''} /></Field>
          <Field label="País"><input className={fieldClass} name="country" defaultValue={contact.country || ''} /></Field>
          <Field label="Dirección"><input className={fieldClass} name="address" defaultValue={contact.address || ''} /></Field>
          <Field label="Ciudad"><input className={fieldClass} name="city" defaultValue={contact.city || ''} /></Field>
          <Field label="Provincia"><input className={fieldClass} name="state" defaultValue={contact.state || ''} /></Field>
          <Field label="Código postal"><input className={fieldClass} name="postal_code" defaultValue={contact.postal_code || ''} /></Field>
          <Field label="Membresía">
            <select className={fieldClass} name="membership" defaultValue={contact.membership || ''}>
              <option value="">Sin membresía</option>
              {memberships.map((name) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field label="Experiencia en ventas"><input className={fieldClass} name="sales_experience" defaultValue={contact.sales_experience || ''} /></Field>
              <button className={primary} type="submit">Guardar contacto</button>
            </ContactForm>
          </details>
        </section>
        <section className={box}>
          <BlockTitle>Compras</BlockTitle>
          <dl className="mt-4 space-y-1 text-sm">
            <dt className="text-slate-500">Tienda · {activity.orders} {activity.orders === 1 ? 'pedido pagado' : 'pedidos pagados'}</dt>
            <dd className="text-lg font-semibold">{money(activity.paid)} USD</dd>
            {activity.academy && <><dt className="pt-3 text-slate-500">Academia · {activity.academy.total} {activity.academy.total === 1 ? 'venta sin reembolso' : 'ventas sin reembolso'}</dt>
              <dd className="text-lg font-semibold">{academyMoney(activity.academy.paid)} HNL</dd></>}
          </dl>
        </section>
        <details className={box}>
          <summary className="cursor-pointer text-sm font-medium text-rose-800">Eliminar contacto</summary>
          <ContactForm action={deleteContact} className="mt-3 space-y-3 text-sm">
            <input type="hidden" name="id" value={contact.id} />
            <label className="block"><input type="checkbox" required /> Entiendo que se eliminarán también sus notas, mensajes y oportunidades.</label>
            <button className={secondary} type="submit">Confirmar eliminación</button>
          </ContactForm>
        </details>
      </aside>
      <section className={box + ' xl:col-start-3 xl:row-start-1'}>
        <BlockTitle href={create} label="Crear">Oportunidades</BlockTitle>
        {!activity.opportunities.length && <Quiet>Sin oportunidades.</Quiet>}
        <ul className="divide-y divide-slate-100">
          {activity.opportunities.map(item => <li key={item.id} className="space-y-1 break-words py-4 text-sm">
            <Link className="font-semibold hover:underline" href={`/dashboard/embudo?ver=${item.id}`}>{item.title} ↗</Link>
            <p>{money(item.cents)} · {STAGES.find(stage => stage.id === item.stage)?.label}</p>
            <p className="text-slate-500">{item.owner || 'Sin asignar'}</p>
            {!['ganado','perdido'].includes(item.stage) && (item.step || item.due) && <p>{[item.due.split('-').reverse().join('/'), item.step].filter(Boolean).join(' · ')}</p>}
          </li>)}
        </ul>
        <hr className="mb-5 mt-2 border-slate-200" />
        <BlockTitle>Academia</BlockTitle>
        {activity.academy && <p className="mt-2 text-xs text-slate-500">Cuenta identificada por correo.</p>}
        {!activity.courses.length && <Quiet>Sin matrículas asociadas.</Quiet>}
        {activity.courses.map(course => <section className="mt-4 space-y-1 text-sm" key={course.id}>
          <strong>{course.title}</strong>
          <p className="text-slate-500">{course.completed} de {course.total} lecciones completadas</p>
          <progress className="h-2 w-full accent-emerald-600" aria-label={course.title} value={course.completed} max={course.total || 1}/>
        </section>)}
      </section>
      <section className={box + ' xl:col-start-2 xl:row-start-1'}>
        <BlockTitle>Actividad reciente</BlockTitle>
        <ContactForm action={addNote} className="my-4 space-y-2">
          <input type="hidden" name="contact_id" value={contact.id} />
          <textarea className={fieldClass} aria-label="Nota" name="body" placeholder="Escribe una nota…" rows={3} required />
          <button className={secondary} type="submit">Añadir nota</button>
        </ContactForm>
        {!activity.history.length && <Quiet>Todavía no hay actividad.</Quiet>}
        <ol className="ml-2 border-l border-slate-200">
          {activity.history.map(event => <li key={event.kind + event.id} className="relative break-words pb-5 pl-5 text-sm">
            <i className="absolute -left-1.5 top-1 size-3 rounded-full border-2 border-white bg-emerald-600"/>
            <header className="flex flex-wrap items-center justify-between gap-1">
              <strong className="capitalize">{event.kind}</strong><time dateTime={event.moment} className="text-xs text-slate-500">{formatDateTime(event.moment)}</time>
            </header>
            <p className="mt-1 whitespace-pre-line text-slate-600">{event.title}</p>
            {event.kind === 'nota' && <ContactForm action={deleteNote}>
              <input type="hidden" name="id" value={event.id} />
              <button className="mt-1 text-xs text-rose-800 hover:underline" type="submit">Quitar nota</button>
            </ContactForm>}
          </li>)}
        </ol>
      </section>
    </section>
  </VStack>;
}
