import { put } from '@vercel/blob';
import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
import { getPerson, personXp } from '@/lib/valux/data';
import { jsonResponse, mapPersonDto, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

function blobToken() {
  return (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN || '').trim();
}

export async function POST(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'No autenticado.' }, 401);
  const current = await getPerson(personId);
  if (!current) return jsonResponse(request, { error: 'Cuenta no encontrada.' }, 404);
  if (!current.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse(request, { error: 'No recibimos la foto.' }, 400);
  }
  const file = form.get('photo');
  if (!(file instanceof File) || file.size === 0) return jsonResponse(request, { error: 'Elige una foto.' }, 400);
  if (!TYPES.has(file.type) || file.size > 4 * 1024 * 1024) {
    return jsonResponse(request, { error: 'La foto debe ser JPG, PNG o WebP de hasta 4 MB.' }, 400);
  }
  const token = blobToken();
  if (!token) return jsonResponse(request, { error: 'No hay almacenamiento para la foto de perfil.' }, 503);

  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 80) || 'foto';
  let url = '';
  try {
    const blob = await put(`academia/perfiles/${personId}/${crypto.randomUUID()}-${safe}`, file, {
      access: 'public',
      token,
      contentType: file.type,
    });
    url = blob.url;
  } catch {
    return jsonResponse(request, { error: 'No se pudo guardar la foto.' }, 502);
  }

  const sql = await crm();
  await sql`UPDATE valux_people SET photo_url = ${url} WHERE id = ${personId}`;
  const [updated, xp] = await Promise.all([getPerson(personId), personXp(personId)]);
  const target = updated || { ...current, photo_url: url };
  const role = (await staffRole(target.email)) ?? 'alumno';
  return jsonResponse(request, mapPersonDto(target, xp, role));
}
