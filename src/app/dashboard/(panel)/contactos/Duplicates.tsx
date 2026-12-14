import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Title, Quiet, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';
import { listContacts } from '@/lib/crm/queries';
import { duplicateGroups } from '@/lib/crm/review';
import { readMarks } from '@/lib/crm/commercial-data';
import { markItem } from '@/lib/crm/commercial-actions';

const base = '/dashboard/contactos?vista=duplicados';

export async function Duplicates({ email, reviewed }: { email:string; reviewed:boolean }) {
  const [contacts,marks] = await Promise.all([listContacts({ all:true }), readMarks(email)]);
  const groups = duplicateGroups(contacts);
  const visible = groups.filter(group => marks.has(group.key) === reviewed);
  return <VStack gap={4}>
    <Title subtitle="Compara las fichas antes de decidir. Marcar un grupo como revisado solo cambia tu lista.">Posibles duplicados</Title>
    <nav aria-label="Revisión de duplicados" className="flex flex-wrap gap-2">
      <Link href={base} className={reviewed ? secondary : primary}>Por revisar · {groups.filter(g => !marks.has(g.key)).length}</Link>
      <Link href={base+'&estado=revisados'} className={reviewed ? primary : secondary}>Revisados · {groups.filter(g => marks.has(g.key)).length}</Link>
    </nav>
    {!visible.length && <Quiet>No hay coincidencias en esta lista.</Quiet>}
    {visible.map(group => <section key={group.key} className={surface}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
        <hgroup><strong className="text-sm">{group.reasons.join(' y ')} · {group.people.length} contactos</strong>
          <p className={muted}>{group.reasons.join() === 'Nombre' ? 'Coincide solo el nombre. Pueden ser personas distintas.' : 'Verifica si comparten datos de contacto.'}</p>
        </hgroup>
        <ContactForm action={markItem}><input type="hidden" name="marker" value={group.key}/>{reviewed && <input type="hidden" name="undo" value="1"/>}
          <button className={secondary}>{reviewed ? 'Volver a revisar' : 'Marcar como revisado'}</button>
        </ContactForm>
      </header>
      <ul className="divide-y divide-slate-100">{group.people.map(person =>
        <li key={person.id} className="grid gap-2 break-words px-4 py-3 text-sm md:grid-cols-4">
          <strong>{person.name}</strong><p>{person.email}</p><p>{person.phone || 'Sin teléfono'}</p>
          <Link className="font-medium text-emerald-800 md:justify-self-end" href={'/dashboard/contactos/'+encodeURIComponent(person.id)}>Abrir ficha</Link>
        </li>)}</ul>
    </section>)}
  </VStack>;
}
