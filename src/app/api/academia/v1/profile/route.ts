import { crm } from '@/lib/crm/db';
import { staffRole } from '@/lib/crm/session';
import { getPerson, personXp } from '@/lib/valux/data';
import { jsonResponse, mapPersonDto, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'No autenticado.' }, 401);
  const [person, xp] = await Promise.all([getPerson(personId), personXp(personId)]);
  if (!person) return jsonResponse(request, { error: 'Cuenta no encontrada.' }, 404);
  if (!person.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);
  const role = (await staffRole(person.email)) ?? 'alumno';
  return jsonResponse(request, mapPersonDto(person, xp, role));
}

export async function PATCH(request: Request) {
  const personId = readApiPersonId(request);
  if (!personId) return jsonResponse(request, { error: 'No autenticado.' }, 401);
  let body: {
    name?: string;
    phone?: string;
    bio?: string;
    niche?: string;
    instagramUrl?: string;
    portfolioUrl?: string;
    paypalEmail?: string;
    consentEmail?: boolean;
    consentWhatsapp?: boolean;
    reminders?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(request, { error: 'Solicitud inválida.' }, 400);
  }

  const sql = await crm();
  const current = await getPerson(personId);
  if (!current) return jsonResponse(request, { error: 'Cuenta no encontrada.' }, 404);
  if (!current.is_active) return jsonResponse(request, { error: 'Cuenta inactiva.' }, 403);

  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 120) : current.name;
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const bio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 500) : current.bio;
  const niche = typeof body.niche === 'string' ? body.niche.trim().slice(0, 100) : current.niche;
  const instagramUrl = typeof body.instagramUrl === 'string' ? body.instagramUrl.trim().slice(0, 240) : current.instagram_url;
  const portfolioUrl = typeof body.portfolioUrl === 'string' ? body.portfolioUrl.trim().slice(0, 240) : current.portfolio_url;
  const paypalEmail = typeof body.paypalEmail === 'string' ? body.paypalEmail.trim().slice(0, 240) : current.paypal_email;
  const consentEmail = typeof body.consentEmail === 'boolean' ? body.consentEmail : current.consent_email;
  const consentWhatsapp = typeof body.consentWhatsapp === 'boolean' ? body.consentWhatsapp : current.consent_whatsapp;
  const remindersOff = typeof body.reminders === 'boolean' ? !body.reminders : current.reminders_off;

  await sql`
    UPDATE valux_people
    SET name = ${name},
        phone = COALESCE(NULLIF(${phone}, ''), phone),
        bio = ${bio},
        niche = ${niche},
        instagram_url = ${instagramUrl},
        portfolio_url = ${portfolioUrl},
        paypal_email = ${paypalEmail || null},
        consent_at = CASE WHEN consent_email IS DISTINCT FROM ${consentEmail} THEN now() ELSE consent_at END,
        consent_email = ${consentEmail},
        consent_whatsapp = ${consentWhatsapp},
        reminders_off = ${remindersOff}
    WHERE id = ${personId}
  `;
  const [updated, xp] = await Promise.all([getPerson(personId), personXp(personId)]);
  const target = updated || current;
  const role = (await staffRole(target.email)) ?? 'alumno';
  return jsonResponse(request, mapPersonDto(target, xp, role));
}
