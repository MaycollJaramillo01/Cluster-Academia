import { ContactForm } from '@/components/dashboard/ContactForm';
import { Duplicates } from './Duplicates';
import { Filters } from './Filters';
import { CsvImport } from './CsvImport';
import { operationsEnabled } from '@/lib/crm/automations';
import { contactFilters, contactOptions, type ContactFilters } from '@/lib/crm/segments';
import Link from '@/components/dashboard/CrmLink';
import { createContact } from '@/lib/crm/actions';
import { formatDate } from '@/lib/crm/format';
import { listContacts } from '@/lib/crm/queries';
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
  searchParams: Promise<ContactFilters & { vista?: string; estado?: string; error?: string; importados?: string; omitidos?: string; pagina?: string }>;
}) {
  const viewer = await requireDashboard();
  const params = await searchParams;
  if (params.vista === 'duplicados') return <Duplicates email={viewer.email} reviewed={params.estado === 'revisados'}/>;
  const filters = contactFilters(params);
  const query = new URLSearchParams(filters).toString();
  const page = Math.max(1,Math.min(100000, Number.parseInt(params.pagina || '1',10) || 1));
  const [results, options] = await Promise.all([listContacts({ ...filters, offset: (page-1)*200 }), contactOptions()]);
  const memberships = options.membership;
  const contacts = results.slice(0,200);
  const link = '/dashboard/contactos?' + query + '&pagina=';

  return (
    <VStack gap={4}>
      <Title subtitle={results.length > 200 || page > 1 ? 'Página ' + page + ' · ' + contacts.length + ' resultados en esta página' : contacts.length === 1 ? '1 resultado' : `${contacts.length} resultados`} actions={
        <Link className={btnGhost} href={'/dashboard/contactos/exportar?' + query}>{query ? 'Exportar segmento CSV' : 'Exportar CSV'}</Link>
      }>Contactos</Title>
      {params.error ? <Notice>{errors[params.error] || 'No se pudo guardar.'}</Notice> : null}
      {params.importados ? (
        <Notice>
          Importados {params.importados} · Omitidos {params.omitidos || 0}
        </Notice>
      ) : null}
      <Filters options={options} filters={filters} query={query}/>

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
          <CsvImport enabled={operationsEnabled()}/>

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

      {(page > 1 || results.length > 200) && <nav className="flex gap-2" aria-label="Páginas de contactos">
        {page > 1 && <Link href={link+(page-1)} className={btnGhost}>Anterior</Link>}
        {results.length > 200 && <Link href={link+(page+1)} className={btnGhost}>Siguiente</Link>}
      </nav>}
    </VStack>
  );
}
