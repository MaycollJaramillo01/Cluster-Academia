'use client';

import { useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { BlockTitle, primary, secondary, input, surface, muted } from '@/components/dashboard/CrmKit';
import { money } from '@/lib/crm/format';
import { price, totals, type DocumentData, type Quote } from '@/lib/crm/commercial';
import { saveQuote } from '@/lib/crm/commercial-actions';

type Choice = { id:string; title:string; name:string; value:number };
type Line = { id:string; title:string; qty:string; price:string };
const first = (item?:Choice) => ({ id:'first', title:item?.title || '', qty:'1', price:item ? (item.value/100).toFixed(2) : '' });

export function QuoteEditor({ choices, selected, draft, token, revision, terms, today, expires }: {
  choices:Choice[]; selected:string; draft?:DocumentData; token:string; revision?:number; terms:string; today:string; expires:string;
}) {
  const item = choices.find(o => o.id === selected);
  const [title,setTitle] = useState(draft?.title || item?.title || '');
  const [discount,setDiscount] = useState(String(draft?.discount || 0));
  const [lines,setLines] = useState<Line[]>(draft ? draft.items.map((line,i) => ({
    id:String(i), title:line.title, qty:String(line.quantity), price:(line.cents/100).toFixed(2),
  })) : [first(item)]);
  function update(id:string, changes:Partial<Line>) {
    setLines(lines.map(line => line.id === id ? { ...line,...changes } : line));
  }
  const amounts = lines.map(line => ({ title:line.title, quantity:Number(line.qty), cents:price(line.price) }));
  const valid = amounts.every(line => line.cents >= 0 && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 9999)
    && Number.isInteger(Number(discount)) && Number(discount) >= 0 && Number(discount) < 100;
  const sum = totals(amounts,Number(discount));
  return <ContactForm action={saveQuote} className="grid min-w-0 gap-4">
    <input type="hidden" name="id" value={token}/>
    {revision != null && <><input type="hidden" name="revision" value={revision}/><input type="hidden" name="opportunity" value={selected}/></>}
    <section className={surface+' grid gap-3 p-4 lg:grid-cols-3'}>
      <Field label="Oportunidad"><select name="opportunity" className={input} required disabled={revision != null} defaultValue={selected}
        onChange={event => {
          const choice = choices.find(o => o.id === event.target.value);
          if (!title) setTitle(choice?.title || '');
          if (lines.length === 1 && !lines[0].title && !lines[0].price) setLines([first(choice)]);
        }}>
        <option value="" disabled>Elegir oportunidad</option>
        {choices.map(o => <option key={o.id} value={o.id}>{o.title} · {o.name}</option>)}
      </select></Field>
      <Field label="Título de la propuesta"><input className={input} name="title" required maxLength={120} value={title} onChange={e => setTitle(e.target.value)}/></Field>
      <Field label="Válida hasta"><input className={input} name="expires" type="date" min={today} required defaultValue={expires}/></Field>
      <section className="lg:col-span-3"><Field label="Alcance de la propuesta"><textarea name="scope" className={input} maxLength={2000} defaultValue={draft?.scope} rows={3}/></Field></section>
    </section>
    <section className={surface+' space-y-3 p-4'}>
      <BlockTitle>Conceptos en USD</BlockTitle>
      <ol className="divide-y divide-slate-100">
        {lines.map((line,i) => <li key={line.id} className="grid grid-cols-2 items-end gap-3 py-3 lg:grid-cols-6">
          <section className="col-span-2"><Field label={'Concepto '+(i+1)}><input name="line" className={input} maxLength={160} required value={line.title} onChange={e => update(line.id,{ title:e.target.value })}/></Field></section>
          <Field label="Cantidad"><input name="qty" type="number" className={input} min="1" max="9999" required value={line.qty} onChange={e => update(line.id,{ qty:e.target.value })}/></Field>
          <Field label="Precio unitario"><input name="price" type="number" className={input} min="0" max="9999999.99" step="0.01" required value={line.price} onChange={e => update(line.id,{ price:e.target.value })}/></Field>
          <p className="py-2 text-sm tabular-nums">{valid ? money(amounts[i].cents*amounts[i].quantity) : '—'}</p>
          <button type="button" className={secondary+' justify-self-end disabled:opacity-40'} aria-label={'Eliminar concepto '+(i+1)} disabled={lines.length === 1}
            onClick={() => setLines(lines.filter(l => l.id !== line.id))}><Trash2 size={16}/></button>
        </li>)}
      </ol>
      <button type="button" className={secondary} disabled={lines.length >= 30} onClick={() => setLines([...lines,{ ...first(),id:crypto.randomUUID() }])}><Plus size={16}/>Añadir concepto</button>
      <footer className="grid items-end gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
        <Field label="Descuento (%)"><input className={input} type="number" min="0" max="99" required name="discount" value={discount} onChange={e => setDiscount(e.target.value)}/></Field>
        <p className={muted}>Subtotal {valid ? money(sum.subtotal) : '—'} · Descuento {valid ? money(sum.reduction) : '—'}</p>
        <strong aria-live="polite" className="text-lg tabular-nums text-emerald-800 sm:text-right">Total {valid ? money(sum.total) : '—'}</strong>
      </footer>
    </section>
    <section className={surface+' space-y-4 p-4'}>
      <Field label="Condiciones comerciales"><textarea className={input} name="terms" rows={3} maxLength={1500} defaultValue={draft?.terms ?? terms}/></Field>
      <button className={primary}>Guardar borrador</button>
    </section>
  </ContactForm>;
}

export function QuotePdf({ quote }: { quote:Quote }) {
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState('');
  async function download() {
    setLoading(true);
    setError('');
    try {
      const { renderQuote } = await import('@/lib/crm/quote-pdf');
      const bytes = await renderQuote(quote);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
      link.download = quote.number+'-'+quote.state+'.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
    } catch { setError('No se pudo generar el PDF. Revisa los caracteres del documento y vuelve a intentarlo.'); }
    finally { setLoading(false); }
  }
  return <section><button className={primary} onClick={download} disabled={loading}><Download size={16}/>{loading ? 'Preparando…' : 'Descargar PDF'}</button>
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}</section>;
}
