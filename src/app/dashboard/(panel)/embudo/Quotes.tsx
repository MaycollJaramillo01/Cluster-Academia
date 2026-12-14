import { VStack } from '@astryxdesign/core/VStack';
import Link from '@/components/dashboard/CrmLink';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Title, Quiet, primary, secondary, surface, muted } from '@/components/dashboard/CrmKit';
import { requireDashboard } from '@/lib/crm/session';
import { commercialSettings, quotesFor } from '@/lib/crm/commercial-data';
import { quoteStatus } from '@/lib/crm/commercial-actions';
import { listOpportunities } from '@/lib/crm/queries';
import { formatDate, money } from '@/lib/crm/format';
import { addDays, totals, type Quote } from '@/lib/crm/commercial';
import { QuoteEditor, QuotePdf } from './QuoteEditor';

const base = '/dashboard/embudo?vista=cotizaciones';
const date = (value:string) => formatDate(value+'T12:00:00Z');

function Change({ quote, cancel }: { quote:Quote; cancel:boolean }) {
  return <details className="text-sm">
    <summary className={'cursor-pointer font-medium '+(cancel ? 'text-rose-800' : 'text-emerald-800')}>{cancel ? 'Anular cotización' : 'Emitir cotización'}</summary>
    <ContactForm action={quoteStatus} className="mt-3 flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={quote.id}/><input type="hidden" name="revision" value={quote.revision}/>
      <input type="hidden" name="state" value={cancel ? 'anulada' : 'emitida'}/>
      <label><input name="confirm" type="checkbox" required/> {cancel ? 'Confirmo la anulación definitiva.' : 'Confirmo los datos. El documento quedará fijo sin enviarse.'}</label>
      <button className={secondary}>{cancel ? 'Confirmar anulación' : 'Confirmar emisión'}</button>
    </ContactForm>
  </details>;
}

function Detail({ quote,today }: { quote:Quote; today:string }) {
  const doc = quote.document;
  const sum = totals(doc.items,doc.discount);
  return <VStack gap={4}>
    <Title subtitle={quote.number+' · '+quote.state+' · Válida hasta el '+date(doc.expires)}
      actions={<Link className={secondary} href={base}>Todas las cotizaciones</Link>}>{doc.title}</Title>
    <nav className="flex flex-wrap gap-2">
      <QuotePdf quote={quote}/>
      {quote.state === 'borrador' && <Link className={secondary} href={base+'&editar='+quote.id}>Editar borrador</Link>}
      <Link className={secondary} href={base+'&copiar='+quote.id}>Crear copia</Link>
    </nav>
    <article className={surface+' space-y-5 break-words p-5'}>
      <header className="flex flex-wrap justify-between gap-3">
        <hgroup><p className={muted}>Preparada para</p><strong>{doc.customer}</strong><p className={muted}>{doc.email}</p></hgroup>
        <hgroup><p className={muted}>{doc.company}</p><strong>{date(doc.issued)}</strong></hgroup>
      </header>
      {doc.scope && <p className="whitespace-pre-wrap text-sm">{doc.scope}</p>}
      <ul className="divide-y divide-slate-100 border-y border-slate-100 text-sm">
        {doc.items.map((line,i) => <li key={i} className="grid gap-2 py-3 sm:grid-cols-3">
          <strong>{line.title}</strong><p>{line.quantity} × {money(line.cents)}</p><p className="sm:text-right">{money(line.quantity*line.cents)}</p>
        </li>)}
      </ul>
      <section className="space-y-1 text-right tabular-nums">
        <p className={muted}>Subtotal {money(sum.subtotal)} · Descuento {doc.discount}% ({money(sum.reduction)})</p>
        <strong className="text-lg text-emerald-800">Total USD {money(sum.total)}</strong>
      </section>
      {doc.terms && <p className="whitespace-pre-wrap text-sm">{doc.terms}</p>}
      {doc.expires < today && <p className="text-sm text-rose-800">El plazo de esta cotización ha vencido.</p>}
      {quote.state === 'borrador' && doc.expires >= today && <Change quote={quote} cancel={false}/>}
      {quote.state !== 'anulada' && <Change quote={quote} cancel/>}
    </article>
  </VStack>;
}

export async function Quotes({ today, params }: {
  today:string; params:{ crear?:string; oportunidad?:string; editar?:string; copiar?:string; ver?:string; estado?:string };
}) {
  const viewer = await requireDashboard('comercial');
  const quotes = await quotesFor(viewer);
  const target = params.ver || params.editar || params.copiar;
  const current = quotes.find(q => q.id === target);
  if (target && !current) return <Link href={base} className={secondary}>Documento no disponible · Volver</Link>;
  if (current && (params.ver || (params.editar && current.state !== 'borrador'))) return <Detail quote={current} today={today}/>;
  if (params.crear || current) {
    const [items,{ config }] = await Promise.all([listOpportunities(viewer),commercialSettings()]);
    const selected = items.find(o => o.id === (current?.opportunity || params.oportunidad));
    return <VStack gap={4}>
      <Title subtitle={'Emisor · '+config.company+' · Importes en USD'} actions={<Link href={base} className={secondary}>Cancelar</Link>}>
        {params.editar ? 'Editar '+current?.number : 'Nueva cotización'}
      </Title>
      {items.length ? <QuoteEditor choices={items.map(o => ({ id:o.id, title:o.title, name:o.contact_name, value:o.value_cents }))}
        selected={selected?.id || ''} draft={current?.document} token={params.editar && current ? current.id : crypto.randomUUID()}
        revision={params.editar ? current?.revision : undefined} terms={config.terms} today={today}
        expires={params.editar && current ? current.document.expires : addDays(today,config.validity)}/> :
        <Quiet>Necesitas una oportunidad para preparar una propuesta.</Quiet>}
    </VStack>;
  }
  const list = quotes.filter(q => !params.estado || params.estado === q.state);
  return <VStack gap={4}>
    <Title subtitle="Prepara propuestas, revisa el importe y descarga una copia en PDF."
      actions={<Link className={primary} href={base+'&crear=1'}>Nueva cotización</Link>}>Cotizaciones</Title>
    <nav className="flex flex-wrap gap-2">{['','borrador','emitida','anulada'].map(state =>
      <Link className={(params.estado || '') === state ? primary : secondary} href={base+'&estado='+state} key={state}>{state ? state.charAt(0).toUpperCase()+state.slice(1) : 'Todas'}</Link>)}</nav>
    {!list.length && <Quiet>Sin documentos para esta selección.</Quiet>}
    <ul className={surface+' divide-y divide-slate-100'}>{list.map(q => <li key={q.id}>
      <Link href={base+'&ver='+q.id} className="grid items-center gap-2 break-words p-4 text-sm hover:bg-slate-50 sm:grid-cols-4">
        <strong>{q.number} · {q.document.title}</strong><p>{q.document.customer}</p>
        <p>{q.state} · {q.document.expires < today ? 'vencida' : date(q.document.expires)}</p>
        <strong className="text-emerald-800 sm:text-right">{money(totals(q.document.items,q.document.discount).total)}</strong>
      </Link>
    </li>)}</ul>
  </VStack>;
}
