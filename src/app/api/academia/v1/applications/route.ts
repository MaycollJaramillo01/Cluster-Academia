import { APPLICATION_FIELDS, insertApplication, type ApplicationField } from '@/lib/valux/applications';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  let body: { email?: string; fullName?: string; fields?: Record<string, string> } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const email = String(body.email || '').trim().toLowerCase();
  const fullName = String(body.fullName || '').trim();
  if (!email.includes('@') || email.length > 240 || !fullName || fullName.length > 200) {
    return jsonResponse(request, { error: 'El nombre y el correo son obligatorios.' }, 400);
  }
  const raw = body.fields || {};
  const fields = {} as Record<ApplicationField, string>;
  for (const key of APPLICATION_FIELDS) {
    const value = String(raw[key] ?? '').trim();
    if (value.length > 8000) return jsonResponse(request, { error: 'Uno de los campos es demasiado largo.' }, 400);
    fields[key] = value;
  }
  await insertApplication(email, fullName, fields);
  refreshAcademia();
  return jsonResponse(request, { status: 'ok' }, 201);
}
