'use client';

import { useState } from 'react';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { primary, secondary, input, muted } from '@/components/dashboard/CrmKit';
import { reply } from '@/lib/crm/commercial-actions';
import type { EmailTemplate } from '@/lib/crm/types';

export function Composer({ token,contact,recipient,draft,enabled,signature,templates }: {
  token:string; contact:string; recipient:string; draft:{ subject:string; body:string } | null; enabled:boolean; signature:string; templates:EmailTemplate[];
}) {
  const [body,setBody] = useState(draft?.body || '');
  const [subject,setSubject] = useState(draft?.subject || 'Mensaje de Cluster');
  return <section className="space-y-3 border-t border-slate-100 pt-4">
    <strong className="text-sm">Respuesta por correo</strong>
    <ContactForm action={reply} className="grid gap-3">
      <input type="hidden" name="contact" value={contact}/>
      {!!templates.length && <select className={input} aria-label="Insertar plantilla" value="" onChange={e => {
        const t = templates.find(option => option.id === e.target.value);
        if (t) { setBody(t.body); setSubject(t.subject || t.name); }
      }}><option value="">Usar plantilla</option>{templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
      <Field label="Asunto"><input name="subject" className={input} value={subject} required maxLength={200} onChange={e => setSubject(e.target.value)}/></Field>
      <Field label="Mensaje"><textarea name="body" className={input} rows={4} required maxLength={12000} value={body} onChange={e => setBody(e.target.value)}/></Field>
      <footer className="flex flex-wrap gap-2">
        <button className={primary}>Guardar borrador</button>
        {signature && <button className={secondary} type="button" onClick={() => setBody((body.trim()+'\n\n'+signature).trim())}>Añadir firma</button>}
      </footer>
    </ContactForm>
    {enabled ? <ContactForm action={reply} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={token}/>
      <input type="hidden" name="contact" value={contact}/><input type="hidden" name="recipient" value={recipient}/>
      <input type="hidden" name="subject" value={subject}/><input type="hidden" name="body" value={body}/>
      <input type="hidden" name="send" value="1"/>
      <label className="break-all text-sm"><input type="checkbox" required name="confirm"/> Confirmo el envío a {recipient}</label>
      <button className={secondary}>Enviar correo</button>
    </ContactForm> : <p className={muted}>Envío de correo no disponible. Puedes guardar el borrador sin enviarlo.</p>}
    <p className={muted}>WhatsApp y SMS están disponibles solo para consulta.</p>
  </section>;
}
