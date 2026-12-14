import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Title, Quiet, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';
import { deleteTemplate } from '@/lib/crm/actions';
import { draftCampaign } from '@/lib/crm/messaging-tools';
import { listTemplates } from '@/lib/crm/queries';
import { requireDashboard } from '@/lib/crm/session';
import { Editor } from './Editor';

const base = '/dashboard/mensajes/plantillas';

export default async function TemplatesPage({ searchParams }: {
  searchParams: Promise<{ tipo?: string; editar?: string; copiar?: string; guardada?: string }>;
}) {
  await requireDashboard();
  const params = await searchParams;
  const kind = params.tipo === 'biblioteca' ? 'library' : params.tipo === 'mias' ? 'mine' : '';
  const templates = await listTemplates(kind);
  const current = templates.find(t => t.id === (params.editar || params.copiar));
  const editing = current?.kind === 'mine' && !!params.editar;
  return <VStack gap={4}>
    <Title subtitle="Prepara el contenido y úsalo en una campaña o en un flujo.">Plantillas de correo</Title>
    {params.guardada && <p role="status" className="text-sm text-emerald-800">Plantilla guardada.</p>}
    <details className={surface + ' p-5'} open={!!current || !templates.length}>
      <summary className="cursor-pointer text-sm font-semibold text-emerald-800">{editing ? 'Editar plantilla' : current ? 'Guardar una copia' : 'Nueva plantilla'}</summary>
      <Editor key={current?.id} template={current} editing={editing}/>
    </details>
    <nav aria-label="Tipo de plantilla" className="flex gap-2">
      <Link href={base} className={!kind ? primary : secondary}>Todas</Link>
      <Link href={base+'?tipo=mias'} className={kind === 'mine' ? primary : secondary}>Mías</Link>
      <Link href={base+'?tipo=biblioteca'} className={kind === 'library' ? primary : secondary}>Biblioteca</Link>
    </nav>
    {templates.length ? <ul className={surface + ' divide-y divide-slate-100'}>
      {templates.map(t => <li key={t.id} className="flex flex-wrap items-center gap-3 p-4">
        <section className="min-w-0 grow basis-56 break-words">
          <strong className="text-sm">{t.name}</strong>
          <p className={muted}>{t.subject || 'Sin asunto'} · {t.preview || t.body.slice(0,90) || 'Sin contenido'}</p>
        </section>
        {t.subject && t.body && <ContactForm action={draftCampaign}>
          <input type="hidden" name="id" value={t.id}/><input type="hidden" name="revision" value={t.revision}/>
          <button className={secondary}>Crear campaña en borrador</button>
        </ContactForm>}
        <Link href={base+'?copiar='+encodeURIComponent(t.id)} className={secondary}>Duplicar</Link>
        {t.kind === 'mine' && <>
          <Link href={base+'?editar='+encodeURIComponent(t.id)} className={secondary}>Editar</Link>
          <details><summary className="cursor-pointer text-sm text-rose-800">Eliminar</summary>
            <form action={deleteTemplate}><input type="hidden" name="id" value={t.id}/><button className={secondary}>Confirmar eliminación</button></form>
          </details>
        </>}
      </li>)}
    </ul> : <Quiet>No hay plantillas en esta categoría.</Quiet>}
  </VStack>;
}
