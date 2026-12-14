'use client';

import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { useState } from 'react';
import { tagContacts } from '@/lib/crm/actions';
import { input, primary, surface } from './CrmKit';
import { initials } from '@/lib/crm/format';

type Row = {
  id: string;
  name: string;
  email: string;
  phone: string;
  tags: string;
  when: string;
};

export function ContactTable({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const all = rows.length > 0 && selected.length === rows.length;

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return <section className={surface + ' overflow-hidden'}>
    <ContactForm action={tagContacts} className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={() => setSelected(all ? [] : rows.map(row => row.id))} />Seleccionar página</label>
      <input type="hidden" name="ids" value={selected.join(',')} />
      <select name="operation" className={input + ' max-w-40 sm:ml-auto'} aria-label="Acción de etiquetas"><option value="add">Añadir etiqueta</option><option value="remove">Quitar etiqueta</option></select>
      <input className={input + ' max-w-xs'} list="crm-tags" name="tag" placeholder="Etiqueta" aria-label="Etiqueta" required />
      <button className={primary} type="submit" disabled={!selected.length}>Aplicar {selected.length || ''}</button>
    </ContactForm>
    <ul className="divide-y divide-slate-100">
      {rows.map(row => <li key={row.id} className="flex items-center gap-3 px-4 hover:bg-slate-50">
        <input type="checkbox" checked={selected.includes(row.id)} aria-label={`Seleccionar ${row.name}`} onChange={() => toggle(row.id)} />
        <Link href={`/dashboard/contactos/${row.id}`} className="grid min-w-0 flex-1 items-center gap-2 py-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <p className="flex min-w-0 items-center gap-2"><strong className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs text-emerald-900">{initials(row.name)}</strong>
            <b className="min-w-0 break-words font-semibold">{row.name}<small className="block font-normal text-slate-500">{row.when}</small></b></p>
          <p className="break-all text-slate-600">{row.email}</p>
          <p className="break-words text-slate-600">{row.phone || 'Sin teléfono'}</p>
          <p className="break-words text-xs font-medium text-emerald-800">{row.tags || 'Sin etiquetas'}</p>
        </Link>
      </li>)}
    </ul>
  </section>;
}
