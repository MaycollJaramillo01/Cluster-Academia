'use server';

import { requireDashboard } from './session';
import { operationsEnabled } from './automations';
import { crm } from './db';
import type { AutomationStep } from './types';

function field(data: FormData, key: string) {
  return String(data.get(key) || '').trim();
}

const conflict = { error: 'El registro cambió o ya no está disponible. Recarga antes de editar.' };

export async function saveTemplate(data: FormData) {
  await requireDashboard();
  const id = field(data,'id');
  const revision = Number(field(data,'revision'));
  const name = field(data,'name');
  const subject = field(data,'subject');
  const preview = field(data,'preview');
  const body = field(data,'body');
  if (!name || !subject || !body || /[\r\n]/.test(subject) || name.length > 120 || subject.length > 200 || preview.length > 240 || body.length > 12000)
    return { error: 'Completa el nombre, el asunto y el contenido dentro de los límites indicados.' };
  const sql = await crm();
  const rows = id ? await sql`
    UPDATE email_templates SET name=${name},subject=${subject},preview=${preview},body=${body},revision=revision+1
    WHERE id=${id} AND kind='mine' AND revision=${revision} RETURNING id
  ` : await sql`
    INSERT INTO email_templates(id,name,subject,preview,body,kind)
    VALUES (${crypto.randomUUID()},${name},${subject},${preview},${body},'mine') RETURNING id
  `;
  if (!rows.length) return conflict;
  return { path: '/dashboard/mensajes/plantillas?guardada=1' };
}

export async function draftCampaign(data: FormData) {
  await requireDashboard();
  const sql = await crm();
  const id = crypto.randomUUID();
  const rows = await sql`
    INSERT INTO campaigns(id,name,channel,kind,status,subject,body)
    SELECT ${id}, name, 'email', 'regular', 'borrador', subject, body
    FROM email_templates WHERE id=${field(data,'id')} AND revision=${Number(field(data,'revision'))}
      AND body <> '' AND subject <> '' RETURNING id
  `;
  return rows.length ? { path: '/dashboard/mensajes/campanas/' + id } : conflict;
}

function validateSteps(raw: string): AutomationStep[] | null {
  if (raw.length > 300000) return null;
  let values;
  try { values = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(values) || values.length > 50) return null;
  const steps: AutomationStep[] = [];
  for (const step of values) {
    const kind = step?.kind;
    const detail = typeof step?.detail === 'string' ? step.detail.trim() : '';
    const subject = typeof step?.subject === 'string' ? step.subject.trim() : '';
    if (!detail || detail.length > 12000 || !['email','espera','etiqueta','whatsapp'].includes(kind)) return null;
    if (kind === 'espera' && !/^[1-9]\d{0,2} (minutos?|horas?|d[ií]as?)$/i.test(detail)) return null;
    if (kind === 'etiqueta' && detail.length > 100) return null;
    if (subject.length > 200 || /[\r\n]/.test(subject)) return null;
    steps.push({ id: crypto.randomUUID(), kind, detail, ...(kind === 'email' && subject && { subject }) });
  }
  return steps;
}

export async function saveFlow(data: FormData) {
  await requireDashboard();
  const sql = await crm();
  const id = field(data,'id');
  const operation = field(data,'operation');
  const revision = Number(field(data,'revision'));
  if (!id || !Number.isSafeInteger(revision)) return conflict;
  if (operation === 'pause') {
    const rows = await sql`UPDATE automations SET status='pausada',revision=revision+1
      WHERE id=${id} AND revision=${revision} AND status='activa' RETURNING id`;
    return rows.length ? { path: '' } : conflict;
  }
  const steps = validateSteps(field(data,'steps'));
  if (!steps) return { error: 'Revisa los pasos. Cada espera admite de 1 a 999 minutos, horas o días. Máximo 50 pasos.' };
  const active = operation === 'activate';
  if (active && (!operationsEnabled() || data.get('confirm') !== 'on' || !steps.some(s => s.kind !== 'espera') || steps.some(s => s.kind === 'whatsapp'))) {
    return { error: 'Revisa la confirmación y los canales habilitados. Incluye al menos un correo o una etiqueta.' };
  }
  const rows = await sql`UPDATE automations SET steps=${JSON.stringify(steps)},status=${active ? 'activa' : 'borrador'},revision=revision+1
    WHERE id=${id} AND status <> 'activa' AND revision=${revision} RETURNING id`;
  return rows.length ? { path: '/dashboard/mensajes/automatizaciones/' + encodeURIComponent(id) + '?guardado=1' } : conflict;
}
