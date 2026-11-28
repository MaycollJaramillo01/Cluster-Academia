import { crm } from './db';

const digits = (value: string) => value.replace(/\D/g, '');

// Compara el número completo para evitar mezclar personas de países distintos.
// Si no existe lo crea: contacts exige correo, así que lleva uno .invalid que nunca recibe nada.
async function contactByPhone(phone: string, name: string, source: string) {
  const sql = await crm();
  const clean = digits(phone);
  if (clean.length < 8) return '';
  const rows = await sql`
    SELECT id FROM contacts
    WHERE phone IS NOT NULL AND regexp_replace(phone, '[^0-9]', '', 'g') = ${clean}
    ORDER BY created_at LIMIT 1
  `;
  const found = (rows[0] as { id?: string } | undefined)?.id;
  if (found) return found;
  const id = crypto.randomUUID();
  const syntheticEmail = `${clean}@phone.invalid`;
  await sql`
    INSERT INTO contacts (id, name, email, phone, source)
    VALUES (${id}, ${name || `+${clean}`}, ${syntheticEmail}, ${`+${clean}`}, ${source})
    ON CONFLICT (email) DO NOTHING
  `;
  const again = await sql`SELECT id FROM contacts WHERE email = ${syntheticEmail}`;
  return (again[0] as { id?: string } | undefined)?.id || '';
}

async function contactByEmail(email: string, name: string) {
  const sql = await crm();
  const clean = email.trim().toLowerCase();
  if (!clean.includes('@')) return '';
  await sql`
    INSERT INTO contacts (id, name, email, source)
    VALUES (${crypto.randomUUID()}, ${name || clean}, ${clean}, 'correo')
    ON CONFLICT (email) DO NOTHING
  `;
  const rows = await sql`SELECT id FROM contacts WHERE email = ${clean}`;
  return (rows[0] as { id?: string } | undefined)?.id || '';
}

export async function saveInbound(input: {
  channel: 'whatsapp' | 'sms' | 'email';
  from: string;
  name?: string;
  body: string;
  providerId?: string;
}) {
  const body = input.body.trim().slice(0, 8000);
  if (!body) return false;
  const contactId =
    input.channel === 'email'
      ? await contactByEmail(input.from, input.name || '')
      : await contactByPhone(input.from, input.name || '', input.channel);
  if (!contactId) return false;
  const sql = await crm();
  await sql`
    INSERT INTO messages (id, contact_id, channel, direction, body, delivered, provider_id)
    VALUES (${crypto.randomUUID()}, ${contactId}, ${input.channel}, 'in', ${body}, true, ${input.providerId?.trim() || null})
    ON CONFLICT (channel, provider_id) WHERE provider_id IS NOT NULL DO NOTHING
  `;
  return true;
}
