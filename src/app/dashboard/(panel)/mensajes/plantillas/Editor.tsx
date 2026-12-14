'use client';

import { useState } from 'react';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { input, primary, muted, heading } from '@/components/dashboard/CrmKit';
import { saveTemplate } from '@/lib/crm/messaging-tools';
import type { EmailTemplate } from '@/lib/crm/types';

export function Editor({ template, editing }: { template?: EmailTemplate; editing: boolean }) {
  const [subject, setSubject] = useState(template?.subject || '');
  const [preview, setPreview] = useState(template?.preview || '');
  const [body, setBody] = useState(template?.body || '');
  return <section className="mt-4 grid items-start gap-5 lg:grid-cols-2">
    <ContactForm action={saveTemplate} className="grid min-w-0 gap-3">
      {editing && <><input type="hidden" name="id" value={template?.id}/><input type="hidden" name="revision" value={template?.revision}/></>}
      <Field label="Nombre"><input className={input} name="name" defaultValue={template ? (editing ? '' : 'Copia de ') + template.name : ''} maxLength={120} required/></Field>
      <Field label="Asunto"><input className={input} name="subject" value={subject} onChange={e => setSubject(e.target.value)} required maxLength={200}/></Field>
      <Field label="Descripción interna"><input className={input} name="preview" value={preview} onChange={e => setPreview(e.target.value)} maxLength={240}/></Field>
      <Field label="Mensaje"><textarea className={input} name="body" value={body} onChange={e => setBody(e.target.value)} rows={8} maxLength={12000} required placeholder="Gracias por tu interés en la academia…"/></Field>
      <p className={muted}>El saludo se añade automáticamente. El correo se guarda en texto plano.</p>
      <button className={primary}>Guardar plantilla</button>
    </ContactForm>
    <aside className="min-w-0 rounded-xl bg-slate-50 p-4">
      <h2 className={heading}>Vista previa</h2>
      <article className="mt-3 space-y-4 break-words rounded-xl border border-slate-200 bg-white p-5 text-sm">
        <p className="border-b border-slate-100 pb-3 font-semibold">{subject || 'Asunto del correo'}</p>
        <p>Hola María,</p><p className="whitespace-pre-wrap">{body || 'Aquí aparecerá tu mensaje.'}</p>
      </article>
      <p className={muted + ' mt-3'}>Ejemplo con un contacto ficticio. Las campañas añaden un enlace de baja al final.</p>
    </aside>
  </section>;
}
