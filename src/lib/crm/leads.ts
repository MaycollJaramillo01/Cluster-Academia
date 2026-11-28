import { startAutomations } from './automations';
import { crm } from './db';

const IDENTITY_FIELDS = new Set([
  'nombre',
  'name',
  'email',
  'telefono',
  'phone',
  'whatsapp',
  'pais',
  'country',
  'captchaToken',
  'captchaAnswer',
  'contactFax',
]);

function detailText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'boolean') return value ? 'sí' : 'no';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    return value.map((item) => detailText(item)).filter(Boolean).join(', ');
  }
  if (value && typeof value === 'object') {
    const json = JSON.stringify(value);
    return json === '{}' ? '' : json;
  }
  return '';
}

export function leadDetails(input: object, omit: string[] = []) {
  const skip = new Set([...IDENTITY_FIELDS, ...omit]);
  const details: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (skip.has(key)) continue;
    const text = detailText(value).slice(0, 4000);
    if (text) details[key] = text;
  }
  return details;
}

export async function captureLead(input: {
  name: string;
  email?: string;
  phone?: string;
  country?: string;
  city?: string;
  state?: string;
  form?: string;
  details?: Record<string, string>;
  automate?: boolean;
}) {
  const email = (input.email || '').trim().toLowerCase();
  const name = input.name.trim();
  if (!name) return;
  const sql = await crm();
  const form = input.form || 'web';
  const details = input.details && Object.keys(input.details).length ? JSON.stringify(input.details) : null;
  const submitId = crypto.randomUUID();
  if (!email.includes('@')) {
    await sql`
      INSERT INTO form_submits (id, form_name, name, email, phone, country, details)
      VALUES (${submitId}, ${form}, ${name}, ${email || 'sin-correo'}, ${input.phone || null}, ${input.country || null}, ${details})
    `;
    return;
  }
  // El contacto y el formulario se confirman juntos, incluso si llegan formularios simultáneos.
  const rows = await sql`
    WITH contact AS (
      INSERT INTO contacts (id, name, email, phone, country, city, state, source)
      VALUES (${crypto.randomUUID()}, ${name}, ${email}, ${input.phone || null}, ${input.country || null},
        ${input.city || null}, ${input.state || null}, ${form})
      ON CONFLICT (email) DO UPDATE SET
        phone = COALESCE(NULLIF(contacts.phone, ''), EXCLUDED.phone),
        country = COALESCE(NULLIF(contacts.country, ''), EXCLUDED.country),
        city = COALESCE(NULLIF(contacts.city, ''), EXCLUDED.city),
        state = COALESCE(NULLIF(contacts.state, ''), EXCLUDED.state)
      RETURNING id
    )
    INSERT INTO form_submits (id, contact_id, form_name, name, email, phone, country, details)
    SELECT ${submitId}, id, ${form}, ${name}, ${email}, ${input.phone || null}, ${input.country || null}, ${details}
    FROM contact RETURNING contact_id
  `;
  const id = String((rows[0] as { contact_id: string }).contact_id);
  if (input.automate !== false) await startAutomations(id);
}
