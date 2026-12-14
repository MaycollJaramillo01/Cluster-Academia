import { crm } from './db';
import { deliverEmail, deliverWhatsapp } from './deliver';
import type { AutomationStep } from './types';

type Person = { id: string; name: string; email: string; phone: string | null };
type Flow = { id: string; name: string; steps: AutomationStep[] };

function parseWait(detail: string) {
  const clean = detail.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const amount = Number(clean.match(/\d+/)?.[0] || 0);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (clean.includes('dia')) return amount * 24 * 60;
  if (clean.includes('hora')) return amount * 60;
  return amount;
}

async function person(id: string): Promise<Person | null> {
  const sql = await crm();
  const rows = await sql`SELECT id, name, email, phone FROM contacts WHERE id = ${id}`;
  const row = rows[0] as { id?: string; name?: string; email?: string; phone?: string | null } | undefined;
  if (!row?.id || !row.email) return null;
  return { id: row.id, name: row.name || '', email: row.email, phone: row.phone || null };
}

async function activeFlows(): Promise<Flow[]> {
  const sql = await crm();
  const rows = await sql`SELECT id, name, steps FROM automations WHERE status = 'activa'`;
  return rows.map((row) => {
    const entry = row as { id?: string; name?: string; steps?: unknown };
    let steps: AutomationStep[] = [];
    try {
      const parsed = JSON.parse(String(entry.steps || '[]')) as AutomationStep[];
      if (Array.isArray(parsed)) steps = parsed;
    } catch {
      steps = [];
    }
    return { id: String(entry.id), name: String(entry.name || 'Automatización'), steps };
  });
}

async function applyTag(contactId: string, name: string) {
  const tag = name.trim();
  if (!tag) return;
  const sql = await crm();
  const existing = await sql`SELECT id FROM tags WHERE name = ${tag}`;
  let tagId = String((existing[0] as { id?: string } | undefined)?.id || '');
  if (!tagId) {
    tagId = crypto.randomUUID();
    await sql`INSERT INTO tags (id, name) VALUES (${tagId}, ${tag}) ON CONFLICT (name) DO NOTHING`;
    const again = await sql`SELECT id FROM tags WHERE name = ${tag}`;
    tagId = String((again[0] as { id?: string } | undefined)?.id || tagId);
  }
  await sql`INSERT INTO contact_tags (contact_id, tag_id) VALUES (${contactId}, ${tagId}) ON CONFLICT DO NOTHING`;
}

export function operationsEnabled() {
  return ['true', 'crm-only'].includes(process.env.CRM_OPERATIONS_ENABLED || '');
}

export async function startAutomations(contactId: string) {
  if (operationsEnabled()) await queueAutomations(contactId);
}

export async function queueAutomations(contactId: string) {
  const contact = await person(contactId);
  if (!contact) return;
  for (const flow of await activeFlows()) {
    if (!flow.steps.length) continue;
    const sql = await crm();
    // La reserva y el trabajo nacen juntos: un fallo no deja una ejecución sin cola.
    await sql`
      WITH created AS (
        INSERT INTO automation_runs (automation_id, contact_id) VALUES (${flow.id}, ${contact.id})
        ON CONFLICT (automation_id, contact_id) DO NOTHING RETURNING automation_id, contact_id
      )
      INSERT INTO automation_jobs (id, automation_id, contact_id, step_index, run_at, steps_snapshot, name_snapshot)
      SELECT ${crypto.randomUUID()}, automation_id, contact_id, 0, now(), ${JSON.stringify(flow.steps)}, ${flow.name} FROM created
    `;
  }
}

export async function processDue(limit = 20) {
  const sql = await crm();
  // No reenviar automáticamente cuando el resultado externo pudo perderse.
  await sql`
    WITH expired AS (
      UPDATE automation_jobs SET delivery_state = 'revision', claim_token = NULL, locked_until = NULL,
        last_error = 'Resultado de envío incierto; comprobar con el proveedor.'
      WHERE done_at IS NULL AND delivery_state = 'enviando' AND locked_until < now()
      RETURNING id, step_index
    )
    UPDATE automation_deliveries d SET status = 'revision', updated_at = now()
    FROM expired e WHERE d.job_id = e.id AND d.step_index = e.step_index
  `;
  const flows = await activeFlows();
  let ran = 0;
  for (let n = 0; n < limit; n += 1) {
    const token = crypto.randomUUID();
    const jobs = await sql`
      UPDATE automation_jobs SET claim_token = ${token}, locked_until = now() + interval '15 minutes'
      WHERE id = (SELECT id FROM automation_jobs j WHERE done_at IS NULL AND delivery_state = 'pendiente'
        AND EXISTS (SELECT 1 FROM automations a WHERE a.id = j.automation_id AND a.status = 'activa')
        AND run_at <= now() AND (locked_until IS NULL OR locked_until < now())
        ORDER BY run_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, automation_id, contact_id, step_index
    `;
    const entry = jobs[0] as { id: string; automation_id: string; contact_id: string; step_index: number } | undefined;
    if (!entry) break;
    ran += 1;
    const currentFlow = flows.find((item) => item.id === entry.automation_id);
    const contact = await person(entry.contact_id);
    if (!currentFlow || !contact) {
      await sql`UPDATE automation_jobs SET claim_token = NULL, locked_until = NULL, run_at = now() + interval '15 minutes',
        last_error = 'Automatización inactiva o contacto no disponible.' WHERE id = ${entry.id} AND claim_token = ${token}`;
      continue;
    }
    try {
      // Para trabajos antiguos se fija la versión disponible la primera vez que se recuperan.
      const [snapshot] = await sql`
        UPDATE automation_jobs SET steps_snapshot = COALESCE(steps_snapshot, ${JSON.stringify(currentFlow.steps)}),
          name_snapshot = COALESCE(name_snapshot, ${currentFlow.name})
        WHERE id = ${entry.id} AND claim_token = ${token} RETURNING steps_snapshot, name_snapshot
      `;
      if (!snapshot) continue;
      const savedSteps = JSON.parse(String(snapshot.steps_snapshot));
      if (!Array.isArray(savedSteps)) throw new Error('La versión de la automatización no es válida');
      const flow: Flow = { id: currentFlow.id, name: String(snapshot.name_snapshot), steps: savedSteps as AutomationStep[] };
      let index = Number(entry.step_index) || 0;
      while (index < flow.steps.length) {
        const step = flow.steps[index];
        if (step.kind === 'espera' && parseWait(step.detail) > 0) {
          await sql`UPDATE automation_jobs SET step_index = ${index + 1}, run_at = now() + ${parseWait(step.detail)} * interval '1 minute',
            claim_token = NULL, locked_until = NULL, last_error = NULL WHERE id = ${entry.id} AND claim_token = ${token}`;
          break;
        }
        if (step.kind === 'etiqueta') await applyTag(contact.id, step.detail);
        if (step.kind === 'email' || step.kind === 'whatsapp') {
          const recipient = step.kind === 'email' ? contact.email : contact.phone || '';
          const armed = await sql`
            WITH reserved AS (
              UPDATE automation_jobs SET delivery_state = 'enviando'
              WHERE id = ${entry.id} AND claim_token = ${token} AND locked_until > now() RETURNING id
            )
            INSERT INTO automation_deliveries (job_id, step_index, channel, recipient, status)
            SELECT id, ${index}, ${step.kind}, ${recipient}, 'enviando' FROM reserved
            ON CONFLICT (job_id, step_index) DO UPDATE SET status = 'enviando', updated_at = now()
              WHERE automation_deliveries.status = 'retry' RETURNING job_id
          `;
          if (!armed.length) break;
          const ok = step.kind === 'email'
            ? await deliverEmail(contact.email, step.subject || flow.name, `Hola ${contact.name},\n\n${step.detail}\n`)
            : Boolean(contact.phone && await deliverWhatsapp(contact.phone, step.detail));
          if (!ok) {
            await sql`
              WITH uncertain AS (
                UPDATE automation_jobs SET delivery_state = 'revision', claim_token = NULL, locked_until = NULL,
                  last_error = 'Envío no confirmado; comprobar con el proveedor.' WHERE id = ${entry.id} AND claim_token = ${token} RETURNING id
              ) UPDATE automation_deliveries d SET status = 'revision', updated_at = now()
              FROM uncertain u WHERE d.job_id = u.id AND d.step_index = ${index}
            `;
            break;
          }
          const delivered = await sql`
            WITH advanced AS (
              UPDATE automation_jobs SET step_index = ${index + 1}, delivery_state = 'pendiente', last_error = NULL
              WHERE id = ${entry.id} AND claim_token = ${token} RETURNING id
            ) UPDATE automation_deliveries d SET status = 'enviado', updated_at = now()
            FROM advanced a WHERE d.job_id = a.id AND d.step_index = ${index} RETURNING d.job_id
          `;
          if (!delivered.length) break;
          index += 1;
          continue;
        }
        index += 1;
        const advanced = await sql`UPDATE automation_jobs SET step_index = ${index}, delivery_state = 'pendiente', last_error = NULL
          WHERE id = ${entry.id} AND claim_token = ${token} RETURNING id`;
        if (!advanced.length) break;
      }
      if (index >= flow.steps.length) await sql`UPDATE automation_jobs SET done_at = now(), claim_token = NULL, locked_until = NULL
        WHERE id = ${entry.id} AND claim_token = ${token}`;
    } catch (error) {
      // Una excepción después de iniciar un envío se deja en revisión al vencer la reserva.
      await sql`UPDATE automation_jobs SET claim_token = CASE WHEN delivery_state = 'enviando' THEN claim_token ELSE NULL END,
        locked_until = CASE WHEN delivery_state = 'enviando' THEN locked_until ELSE NULL END,
        last_error = 'Error al procesar la automatización.' WHERE id = ${entry.id} AND claim_token = ${token}`;
      throw error;
    }
  }
  return ran;
}
