import { crm } from './db';
import type { DashboardSession } from './session';
import { STAGES } from './types';

type Changes = { stage: string; owner: string; date: string; step: string };

export function validFollowUp(input: Changes) {
  if (!STAGES.some(stage => stage.id === input.stage) || input.step.length > 300) return false;
  if (!input.date) return true;
  const date = new Date(input.date + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(input.date) && Number.isFinite(date.valueOf())
    && date.toISOString().slice(0, 10) === input.date && date.getUTCFullYear() > 0;
}

export async function saveFollowUp(viewer: DashboardSession, id: string, revision: number, input: Changes) {
  if (!validFollowUp(input) || !Number.isSafeInteger(revision) || revision < 0) return false;
  const admin = viewer.role === 'superadmin';
  if (!admin && viewer.role !== 'comercial') return false;
  const sql = await crm();
  const updated = await sql`
    WITH changed AS (UPDATE opportunities SET stage = ${input.stage}, next_step = ${input.step || null},
      follow_up = ${input.date || null}, revision = revision + 1,
      owner_email = CASE WHEN ${admin} THEN ${input.owner || null} ELSE owner_email END
    WHERE id = ${id} AND revision = ${revision}
      AND (${admin} OR owner_email = ${viewer.email})
      AND (NOT ${admin} OR ${input.owner} = '' OR EXISTS (
        SELECT 1 FROM crm_staff WHERE role = 'comercial' AND email = ${input.owner}
      ))
    RETURNING id,title,stage)
    INSERT INTO sales_events(actor,kind,label,opportunity_id)
    SELECT ${viewer.email},'seguimiento',title || ' · ' || stage,id FROM changed RETURNING id
  `;
  return updated.length === 1;
}

export async function salesTeam() {
  const sql = await crm();
  const rows = await sql`SELECT email, name FROM crm_staff WHERE role = 'comercial' ORDER BY name, email`;
  return rows.map(row => ({ email: String(row.email), name: String(row.name) }));
}
