import { Search } from 'lucide-react';
import { CrmDialog } from '@/components/dashboard/CrmDialog';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { input, primary, secondary, surface } from '@/components/dashboard/CrmKit';
import Link from '@/components/dashboard/CrmLink';
import { updateSegment } from '@/lib/crm/contact-tools';
import type { ContactFilters, contactOptions } from '@/lib/crm/segments';
import { STAGES } from '@/lib/crm/types';

export function Filters({ options, filters, query }: {
  options: Awaited<ReturnType<typeof contactOptions>>; filters: ContactFilters; query: string;
}) {
  const sets = [
    ['tag','Con etiqueta',options.tag], ['exclude','Sin etiqueta',options.tag],
    ['country','País',options.country], ['source','Origen',options.source], ['membership','Membresía',options.membership],
  ] as const;
  return <section className={surface + ' space-y-3 p-4'}>
    <datalist id="crm-tags">{options.tag.map(name => <option key={name} value={name}/>)}</datalist>
    {!!options.segments.length && <nav className="flex flex-wrap gap-2" aria-label="Segmentos guardados">
      {options.segments.map(segment => <Link key={segment.id} className={segment.query === query ? primary : secondary}
        href={'/dashboard/contactos?'+segment.query}>{segment.name}</Link>)}
    </nav>}
    <section className="flex flex-wrap items-center gap-2">
      <form action="/dashboard/contactos" className="flex min-w-0 flex-1 basis-64 items-center gap-2">
        {Object.entries(filters).filter(([key]) => key !== 'q').map(([key,value]) =>
          <input key={key} type="hidden" name={key} value={value}/>)}
        <input className={input} type="search" name="q" defaultValue={filters.q} aria-label="Buscar en esta lista" placeholder="Buscar nombre, correo o teléfono"/>
        <button className={secondary} aria-label="Buscar"><Search size={16} aria-hidden /></button>
      </form>
      <CrmDialog kind="filters" label={Object.keys(filters).some(key => key !== 'q')
        ? 'Filtros (' + Object.keys(filters).filter(key => key !== 'q').length + ')' : 'Filtros'} title="Filtrar contactos">
        <form action="/dashboard/contactos">
          {filters.q && <input type="hidden" name="q" value={filters.q}/>}
        <section className="mt-3 grid gap-3 sm:grid-cols-2">
          {sets.map(([key,label,values]) => <Field key={key} label={label}>
            <select className={input} name={key} defaultValue={filters[key] || ''}>
              <option value="">Cualquiera</option>
              {key === 'membership' && <option value="all">Todos los miembros</option>}
              {filters[key] && filters[key] !== 'all' && !values.includes(filters[key]) && <option>{filters[key]}</option>}
              {values.map(value => <option key={value}>{value}</option>)}
            </select>
          </Field>)}
          <Field label="Fecha de alta"><select name="segment" className={input} defaultValue={filters.segment || ''}>
            <option value="">Cualquier fecha</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option>
          </select></Field>
          <Field label="Etapa de oportunidad"><select name="opportunity" className={input} defaultValue={filters.opportunity || ''}>
            <option value="">Cualquiera</option>{STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select></Field>
        </section>
          <footer className="mt-5 flex justify-end"><button className={primary}>Aplicar filtros</button></footer>
        </form>
      </CrmDialog>
      {query && <Link href="/dashboard/contactos" className={secondary}>Limpiar</Link>}
    </section>
    {query && <footer className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
      <ContactForm action={updateSegment} className="flex flex-wrap gap-2">
        <input type="hidden" name="query" value={query}/>
        <input className={input + ' max-w-xs'} name="name" maxLength={80} required aria-label="Nombre del segmento" placeholder="Nombre del segmento"/>
        <button className={secondary}>Guardar filtros aplicados</button>
      </ContactForm>
      {options.segments.filter(s => s.query === query).map(s => <ContactForm action={updateSegment} key={s.id}>
        <input type="hidden" name="remove" value={s.id}/><button className={secondary}>Quitar segmento «{s.name}»</button>
      </ContactForm>)}
    </footer>}
  </section>;
}
