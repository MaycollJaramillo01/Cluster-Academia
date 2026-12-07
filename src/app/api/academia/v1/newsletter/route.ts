import { crm } from '@/lib/crm/db';
import { refreshAcademia } from '@/lib/valux/refresh';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  let body: { email?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }
  const email = String(body.email || '').trim().toLowerCase();
  if (!email.includes('@') || email.length > 240) return jsonResponse(request, { error: 'Escribe un correo válido.' }, 400);
  const sql = await crm();
  await sql`
    INSERT INTO valux_newsletter (id, email)
    VALUES (${crypto.randomUUID()}, ${email})
    ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL
  `;
  refreshAcademia();
  return jsonResponse(request, { status: 'ok' });
}
