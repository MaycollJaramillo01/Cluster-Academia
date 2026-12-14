import { ContactForm } from '@/components/dashboard/ContactForm';
import { createContact, importContacts } from '@/lib/crm/actions';
import { formatDate } from '@/lib/crm/format';
import { listContacts, listMembershipNames } from '@/lib/crm/queries';
import { ContactTable } from '@/components/dashboard/ContactTable';
import { Empty, Field, Notice } from '@/components/dashboard/ui';
import { Title, primary as btn, secondary as btnGhost, input as fieldClass, surface } from '@/components/dashboard/CrmKit';
import { requireDashboard } from '@/lib/crm/session';
import { VStack } from '@astryxdesign/core/VStack';

const errors: Record<string, string> = {
  datos: 'Falta el nombre o el correo.',
  correo: 'Ese correo ya está en el CRM.',
  csv: 'El archivo no trae filas con nombre y correo.',
};

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; segment?: string; membership?: string; error?: string; importados?: string; tope?: string }>;
}) {
  await requireDashboard();
  const params = await searchParams;
  const [contacts, memberships] = await Promise.all([
    listContacts({ q: params.q, segment: params.segment, membership: params.membership }),
    listMembershipNames(),
  ]);

  return (
    <VStack gap={4}>
      <Title subtitle={contacts.length === 200 ? 'Primeros 200 resultados' : contacts.length === 1 ? '1 resultado' : `${contacts.length} resultados`} actions={
        // eslint-disable-next-line @next/next/no-html-link-for-pages
        <a className={btnGhost} href="/dashboard/contactos/exportar">Exportar CSV</a>
      }>Contactos</Title>
      {params.error ? <Notice>{errors[params.error] || 'No se pudo guardar.'}</Notice> : null}
      {params.importados ? (
        <Notice>
          Entraron {params.importados} contactos nuevos. Los correos repetidos se saltaron.
          {params.tope ? ' El archivo traía más de 5000 filas; el resto quedó afuera.' : ''}
        </Notice>
      ) : null}
      <form className="flex flex-wrap gap-2" action="/dashboard/contactos">
        {params.segment ? <input type="hidden" name="segment" value={params.segment} /> : null}
        {params.membership ? <input type="hidden" name="membership" value={params.membership} /> : null}
        <input className={`${fieldClass} max-w-sm flex-1`} name="q" defaultValue={params.q || ''} aria-label="Buscar en esta lista" placeholder="Buscar nombre, correo o teléfono" />
        <button className={btnGhost} type="submit">Buscar</button>
      </form>

      <section className="grid items-start gap-3 sm:grid-cols-2">
        <details open={params.error === 'datos' || params.error === 'correo'} className={surface + ' p-4'}>
          <summary className="cursor-pointer text-sm font-semibold text-emerald-800">Nuevo contacto</summary>
          <ContactForm action={createContact} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Nombre"><input className={fieldClass} name="name" required /></Field>
            <Field label="Correo"><input className={fieldClass} name="email" type="email" required /></Field>
            <Field label="Teléfono"><input className={fieldClass} name="phone" /></Field>
            <Field label="País"><input className={fieldClass} name="country" placeholder="HN" /></Field>
            <Field label="Membresía">
              <select className={fieldClass} name="membership" defaultValue="">
                <option value="">Sin membresía</option>
                {memberships.map((name) => <option key={name}>{name}</option>)}
              </select>
            </Field>
            <Field label="Etiqueta"><input className={fieldClass} name="tag" placeholder="Prospectos de ventas" /></Field>
            <button className={btn} type="submit">Agregar contacto</button>
          </ContactForm>
          </details>
        <details className={surface + ' p-4'} open={params.error === 'csv'}>
          <summary className="cursor-pointer text-sm font-semibold">Importar contactos</summary>
          <ContactForm action={importContacts} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Importar CSV">
              <input className={fieldClass} type="file" name="file" accept=".csv,text/csv" />
            </Field>
            <p className="text-xs leading-relaxed text-black/50">
              La primera fila puede ser el encabezado: nombre, email, telefono, pais, etiqueta.
            </p>
            <button className={btnGhost} type="submit">Importar CSV</button>
          </ContactForm>

        </details>
      </section>
      {contacts.length === 0 ? <Empty title="Sin contactos" /> : (
          <ContactTable key={JSON.stringify(params)}
            rows={contacts.map((contact) => ({
              id: contact.id,
              name: contact.name,
              email: contact.email,
              phone: contact.phone || '',
              tags: contact.tags.join(', '),
              when: formatDate(contact.created_at),
            }))}
          />
        )}

    </VStack>
  );
}
