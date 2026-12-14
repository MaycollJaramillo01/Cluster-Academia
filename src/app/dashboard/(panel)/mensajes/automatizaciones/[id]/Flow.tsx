'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Clock, Mail, Tag, Trash2, UserPlus, MessageCircle } from 'lucide-react';
import type { Automation, AutomationStep, EmailTemplate } from '@/lib/crm/types';
import { ContactForm } from '@/components/dashboard/ContactForm';
import { Field } from '@/components/dashboard/ui';
import { heading, input, muted, primary, secondary, surface } from '@/components/dashboard/CrmKit';
import { saveFlow } from '@/lib/crm/messaging-tools';

const kinds = {
  email: { title: 'Correo', icon: Mail },
  espera: { title: 'Espera', icon: Clock },
  etiqueta: { title: 'Etiqueta', icon: Tag },
  whatsapp: { title: 'WhatsApp pendiente', icon: MessageCircle },
};

export function Flow({ flow, templates, enabled }: { flow: Automation; templates: EmailTemplate[]; enabled: boolean }) {
  const [steps, setSteps] = useState(flow.steps);
  const active = flow.status === 'activa';
  const pending = steps.some(s => s.kind === 'whatsapp');
  const fields = <><input type="hidden" name="id" value={flow.id}/><input type="hidden" name="revision" value={flow.revision}/>
    <input type="hidden" name="steps" value={JSON.stringify(steps)}/></>;
  function add(kind: AutomationStep['kind']) {
    setSteps([...steps, { id: crypto.randomUUID(), kind, detail: kind === 'espera' ? '1 día' : '' }]);
  }
  function update(index: number, patch: Partial<AutomationStep>) {
    setSteps(steps.map((step,i) => i === index ? { ...step,...patch } : step));
  }
  function move(index: number, to: number) {
    const next = [...steps];
    next.splice(to, 0, ...next.splice(index,1));
    setSteps(next);
  }
  return <section className="grid items-start gap-5 xl:grid-cols-3">
    <section className="min-w-0 xl:col-span-2">
      <header className="flex items-center gap-3 rounded-2xl bg-brand-600 p-4 text-white">
        <UserPlus size={22} className="shrink-0 text-brand"/>
        <p className="text-sm"><strong>Nuevo contacto</strong><small className="block text-sm text-white/75">Alta manual o importación con inscripción a flujos.</small></p>
      </header>
      <ol>{steps.map((step,i) => {
        const { title, icon: Icon } = kinds[step.kind] || { title: 'Paso por revisar', icon: MessageCircle };
        return <li key={step.id}>
          <ArrowDown aria-hidden className="ml-5 text-slate-400" size={24}/>
          <section className={surface + ' space-y-3 p-4'}>
            <header className="flex flex-wrap items-center gap-2">
              <Icon className="text-emerald-800" size={18}/><h2 className={heading}>{i+1}. {title}</h2>
              {!active && <nav className="ml-auto flex gap-1" aria-label={'Orden del paso '+(i+1)}>
                <button className={secondary+' disabled:opacity-30'} aria-label="Subir paso" disabled={!i} onClick={() => move(i,i-1)}><ArrowUp size={16}/></button>
                <button className={secondary+' disabled:opacity-30'} aria-label="Bajar paso" disabled={i === steps.length-1} onClick={() => move(i,i+1)}><ArrowDown size={16}/></button>
                <button className={secondary} aria-label="Quitar paso" onClick={() => setSteps(steps.filter((_,n) => n !== i))}><Trash2 size={16}/></button>
              </nav>}
            </header>
            {active ? <p className="whitespace-pre-wrap break-words text-sm">{step.subject && <strong className="block">{step.subject}</strong>}{step.detail}</p> :
              step.kind === 'email' ? <>
                {!!templates.length && <select className={input} aria-label="Usar plantilla" value="" onChange={e => {
                  const template = templates.find(t => t.id === e.target.value);
                  if (template) update(i, { subject: template.subject || '', detail: template.body });
                }}><option value="">Copiar de una plantilla</option>{templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
                <Field label="Asunto"><input className={input} maxLength={200} placeholder={flow.name} value={step.subject || ''} onChange={e => update(i,{ subject: e.target.value })}/></Field>
                <Field label="Mensaje sin saludo"><textarea className={input} rows={4} maxLength={12000} value={step.detail} onChange={e => update(i,{ detail: e.target.value })}/></Field>
              </> : <Field label={step.kind === 'espera' ? 'Duración (ej. 30 minutos, 2 horas o 1 día)' : title}>
                <input className={input} value={step.detail} onChange={e => update(i,{ detail: e.target.value })}/>
              </Field>}
          </section>
        </li>;
      })}</ol>
      {!active && <footer className="mt-4 flex flex-wrap gap-2">
        <button className={secondary} onClick={() => add('email')}><Mail size={16}/>Añadir correo</button>
        <button className={secondary} onClick={() => add('espera')}><Clock size={16}/>Añadir espera</button>
        <button className={secondary} onClick={() => add('etiqueta')}><Tag size={16}/>Añadir etiqueta</button>
      </footer>}
    </section>
    <aside className={surface + ' space-y-4 p-5 xl:sticky xl:top-4'}>
      <h2 className={heading}>{flow.status === 'draft' ? 'Borrador' : flow.status.charAt(0).toUpperCase() + flow.status.slice(1)} · {steps.length} pasos</h2>
      <p className={muted}>Los contactos inscritos conservan su secuencia original. Una pausa no interrumpe un envío en curso.</p>
      {!enabled && <p className="text-sm text-amber-900">Operaciones deshabilitadas. Puedes preparar borradores.</p>}
      {pending && <p className={muted}>WhatsApp sigue pendiente. Retira ese paso para activar el flujo de correo.</p>}
      {!active && <ContactForm action={saveFlow}>{fields}<input type="hidden" name="operation" value="draft"/>
        <button className={primary}>Guardar borrador</button></ContactForm>}
      {active ? <ContactForm action={saveFlow}>{fields}<input type="hidden" name="operation" value="pause"/>
        <button className={secondary}>Pausar para editar</button></ContactForm> :
        enabled && !pending && <ContactForm action={saveFlow} className="space-y-3">{fields}<input type="hidden" name="operation" value="activate"/>
          <label className="flex gap-2 text-sm"><input name="confirm" type="checkbox" required/>Confirmo los envíos y la reanudación de trabajos pendientes.</label>
          <button className={secondary}>Guardar y activar</button></ContactForm>}
    </aside>
  </section>;
}
