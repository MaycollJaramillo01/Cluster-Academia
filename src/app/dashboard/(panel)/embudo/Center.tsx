import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { BlockTitle, Title, Quiet, primary, secondary, input, surface, muted } from '@/components/dashboard/CrmKit';
import { events } from '@/lib/crm/commercial';
import { commercialSettings, history } from '@/lib/crm/commercial-data';
import { saveCommercialSettings, markItem } from '@/lib/crm/commercial-actions';
import { stages } from '@/lib/crm/planning';
import { salesAlerts } from '@/lib/crm/sales-alerts';
import { requireDashboard } from '@/lib/crm/session';
import { formatDate, formatDateTime, dayKey } from '@/lib/crm/format';

export async function Settings({ saved }: { saved:boolean }) {
  await requireDashboard();
  const { config,revision } = await commercialSettings();
  return <VStack gap={4}>
    <Title subtitle="Valores predeterminados para el equipo. Los documentos ya emitidos conservan sus datos.">Ajustes comerciales</Title>
    {saved && <p role="status" className="text-sm text-emerald-800">Configuración guardada.</p>}
    <ContactForm action={saveCommercialSettings} className="grid items-start gap-4 lg:grid-cols-2">
      <input type="hidden" name="revision" value={revision}/>
      <section className={surface+' grid gap-4 p-5'}>
        <BlockTitle>Propuestas y correo</BlockTitle>
        <Field label="Empresa emisora"><input className={input} name="company" required maxLength={90} defaultValue={config.company}/></Field>
        <Field label="Vigencia de cotizaciones en días"><input className={input} name="validity" type="number" min="1" max="365" required defaultValue={config.validity}/></Field>
        <Field label="Condiciones para nuevas propuestas"><textarea name="terms" className={input} rows={4} maxLength={1500} defaultValue={config.terms}/></Field>
        <Field label="Firma de respuesta"><textarea className={input} name="signature" maxLength={300} rows={2} defaultValue={config.signature}/></Field>
      </section>
      <section className={surface+' grid gap-4 p-5'}>
        <BlockTitle>Avisos y proyección</BlockTitle>
        <Field label="Anticipación de avisos en días (0 a 30)"><input type="number" min="0" max="30" required className={input} name="horizon" defaultValue={config.horizon}/></Field>
        <p className={muted}>Se incluyen los vencidos y las actividades de hoy. Elige cero para omitir días futuros.</p>
        {stages.map(stage => <Field label={stage.label + ' · probabilidad inicial (%)'} key={stage.id}>
          <input className={input} type="number" name={stage.id} min="0" max="100" required defaultValue={config.rates[stage.id]}/>
        </Field>)}
        <button className={primary}>Guardar configuración</button>
      </section>
    </ContactForm>
  </VStack>;
}

export async function Activity({ actor='', kind='', before='' }: { actor?:string; kind?:string; before?:string }) {
  await requireDashboard();
  const { people,rows } = await history(actor,kind,before);
  const query = new URLSearchParams({ vista:'actividad',actor,kind,before:rows[49]?.id || '' });
  return <VStack gap={4}>
    <Title subtitle="Cambios registrados a partir de la instalación del historial. Horario de Honduras.">Actividad del equipo</Title>
    <form className="flex flex-wrap gap-2" action="/dashboard/embudo">
      <input type="hidden" name="vista" value="actividad"/>
      <select className={input+' sm:max-w-xs'} name="actor" defaultValue={actor} aria-label="Miembro del equipo">
        <option value="">Todo el equipo</option>{people.map(person => <option key={person}>{person}</option>)}
      </select>
      <select className={input+' sm:max-w-xs'} name="kind" defaultValue={kind} aria-label="Tipo de actividad">
        <option value="">Todas las acciones</option>{Object.entries(events).map(([key,label]) => <option value={key} key={key}>{label}</option>)}
      </select>
      <button className={primary}>Aplicar filtros</button>
      <Link className={secondary} href="/dashboard/embudo?vista=actividad">Ver recientes</Link>
    </form>
    {!rows.length && <Quiet>Sin movimientos para esta selección.</Quiet>}
    <ol className={surface+' divide-y divide-slate-100'}>{rows.slice(0,50).map(row =>
      <li key={row.id} className="grid items-center gap-2 break-words p-4 text-sm lg:grid-cols-4">
        <time dateTime={row.date} className={muted}>{formatDateTime(row.date)} · {dayKey(row.date).slice(0,4)}</time>
        <p>{row.actor}</p><strong>{events[row.kind] || row.kind}</strong><p>{row.label}</p>
      </li>)}</ol>
    {rows.length > 50 && <Link className={secondary+' w-fit'} href={'/dashboard/embudo?'+query}>Ver anteriores</Link>}
  </VStack>;
}

const base = '/dashboard/embudo?vista=avisos';
export async function Alerts({ today, read }: { today:string; read:boolean }) {
  const viewer = await requireDashboard('comercial');
  const { alerts,remaining,until } = await salesAlerts(viewer,today);
  const visible = alerts.filter(item => item.read === read);
  return <VStack gap={4}>
    <Title subtitle={'Actividades pendientes hasta el '+formatDate(until+'T12:00:00Z')+'. Leer un aviso no completa la actividad.'}>Notificaciones</Title>
    <nav className="flex gap-2" aria-label="Estado de avisos">
      <Link href={base} className={read ? secondary : primary}>Sin leer · {remaining}</Link>
      <Link href={base+'&estado=leidos'} className={read ? primary : secondary}>Leídos · {alerts.length-remaining}</Link>
    </nav>
    {!visible.length ? <Quiet>Sin avisos en esta vista.</Quiet> : <ul className={surface+' divide-y divide-slate-100'}>
      {visible.map(a => <li key={a.key} className="flex flex-wrap items-center gap-3 p-4 text-sm">
        <time className={'w-32 '+(a.date < today ? 'text-rose-700' : 'text-slate-600')}>{a.date === today ? 'Hoy' : formatDate(a.date+'T12:00:00Z')}</time>
        <Link href={a.href} className="min-w-0 grow basis-60 break-words hover:underline"><strong>{a.title}</strong><small className={muted+' block'}>{a.detail}</small></Link>
        <ContactForm action={markItem}><input type="hidden" name="marker" value={a.key}/>{read && <input type="hidden" name="undo" value="1"/>}
          <button className={secondary}>{read ? 'Marcar sin leer' : 'Marcar como leído'}</button></ContactForm>
      </li>)}
    </ul>}
  </VStack>;
}
