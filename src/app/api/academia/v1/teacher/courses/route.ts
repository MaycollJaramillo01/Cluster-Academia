import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
import { getPerson } from '@/lib/valux/data';
import { slugify } from '@/lib/valux/money';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'Inicia sesión.' }, 401);

  const person = await getPerson(personId);
  if (!person?.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  const role = await staffRole(person.email);
  if (role !== 'profesor' && role !== 'contenido' && role !== 'superadmin') {
    return jsonResponse(request, { error: 'Solo maestros autorizados pueden crear cursos.' }, 403);
  }

  let body: { title?: string; description?: string; priceHnl?: number } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const title = (body.title || '').trim().slice(0, 140);
  const description = (body.description || '').trim().slice(0, 800);
  const rawPrice = Number(body.priceHnl ?? 0);
  const priceCents = Number.isFinite(rawPrice) ? Math.max(0, Math.round(rawPrice * 100)) : 0;
  if (title.length < 4) return jsonResponse(request, { error: 'Escribe un título de al menos 4 caracteres.' }, 400);

  const sql = await crm();
  const baseSlug = slugify(title) || `curso-${Date.now()}`;
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  const id = crypto.randomUUID();

  const teacherId = role === 'profesor' ? person.id : null;
  await sql`
    INSERT INTO lms_courses (id, slug, title, description, price_cents, published, teacher_id)
    VALUES (${id}, ${slug}, ${title}, ${description}, ${priceCents}, false, ${teacherId})
  `;

  return jsonResponse(request, { id, slug, title, priceCents, published: false }, 201);
}
