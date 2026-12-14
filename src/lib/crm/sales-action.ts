'use server';

import { requireDashboard } from './session';
import { changeTask } from './sales';

export async function saveTask(data: FormData) {
  const viewer = await requireDashboard('comercial');
  const value = (key: string) => String(data.get(key) || '').trim();
  const ok = await changeTask(viewer, {
    id: value('id'), revision: Number(value('revision')), operation: value('operation'),
    opportunity: value('opportunity'), date: value('date'), title: value('title'),
  });
  if (!ok) return { error: 'Revisa la fecha y la oportunidad. Si la tarea cambió, actualiza la página.' };
  return { path: value('operation') === 'create' ? '/dashboard/embudo?vista=tareas&creada=1' : '' };
}
