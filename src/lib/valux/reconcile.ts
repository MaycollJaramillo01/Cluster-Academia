import { crm } from '@/lib/crm/db';
import { fulfillStripeSession } from './fulfill';
import { listPaidStripeSessions, stripeConfigured } from './stripe';

export async function retryPendingStripePayments() {
  const result = { delivered: 0, failed: 0 };
  if (!stripeConfigured()) return result;
  const sql = await crm();
  const rows = await sql`
    WITH pending AS (
      SELECT id FROM valux_intents
      WHERE payment_validated_at IS NOT NULL AND fulfilled_at IS NULL
        AND (fulfillment_attempted_at IS NULL OR fulfillment_attempted_at < now() - interval '5 minutes')
      ORDER BY fulfillment_attempted_at NULLS FIRST, payment_validated_at LIMIT 25
      FOR UPDATE SKIP LOCKED
    )
    UPDATE valux_intents i SET fulfillment_attempted_at = now()
    FROM pending WHERE i.id = pending.id RETURNING i.paypal_order_id
  `;
  for (const row of rows) {
    try {
      if (await fulfillStripeSession(String(row.paypal_order_id))) result.delivered += 1;
      else result.failed += 1;
    } catch (error) {
      result.failed += 1;
      console.error('[academia] reintento de pago:', row.paypal_order_id, error);
    }
  }
  return result;
}

// Páginas de 100 por ejecución. Lo que quede sigue en la pasada siguiente del cron, desde el cursor guardado.
const PAGES = 10;

// Avance de la conciliación de un día, guardado en crm_reconcile_runs.progress:
// - from y to: ventana de sesiones de Stripe, fija desde la primera ejecución del día.
// - intent y cursor: dónde siguen las intenciones pendientes y la lista de Stripe; '' es el principio y null, agotada.
// - retry: sesiones cuya entrega falló; se repiten en la ejecución siguiente.
// - review: pagos con intención que no se pueden entregar (sin pagar, otra moneda o importe menor); piden revisión.
type Progress = { from: string; to: string; intent: string | null; cursor: string | null; retry: string[]; review: string[] };

function startProgress(now: Date): Progress {
  return { from: new Date(now.getTime() - 48 * 3600_000).toISOString(), to: now.toISOString(), intent: '', cursor: '', retry: [], review: [] };
}

function localDay(now: Date) {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Tegucigalpa' });
}

// Cierre nocturno: una vez al día, después de las 3 a. m. de Honduras.
// Vuelve a entregar cualquier pago de Stripe de las últimas 48 h cuyo webhook no llegó o falló
// (la entrega es idempotente) y marca como inactivos a los miembros sin membresía vigente.
// El día queda abierto hasta recorrer la ventana entera y entregar lo que falló.
export async function nightlyReconcile(now = new Date()) {
  const local = new Date(now.toLocaleString('en-US', { timeZone: 'America/Tegucigalpa' }));
  if (local.getHours() < 3) return null;
  const today = localDay(now);
  const sql = await crm();
  // Una reserva vencida puede recuperarse si el proceso anterior se interrumpió; el avance guardado se conserva.
  const token = crypto.randomUUID();
  const claimed = await sql`
    INSERT INTO crm_reconcile_runs (run_day, claim_token, locked_until, progress)
    VALUES (${today}, ${token}, now() + interval '15 minutes', ${JSON.stringify(startProgress(now))}::jsonb)
    ON CONFLICT (run_day) DO UPDATE SET claim_token = EXCLUDED.claim_token, locked_until = EXCLUDED.locked_until,
      progress = COALESCE(crm_reconcile_runs.progress, EXCLUDED.progress)
    WHERE crm_reconcile_runs.completed_at IS NULL AND crm_reconcile_runs.locked_until < now()
    RETURNING progress
  `;
  if (!claimed.length) return null;
  const save = async (progress: Progress) => {
    await sql`UPDATE crm_reconcile_runs SET progress = ${JSON.stringify(progress)}::jsonb WHERE run_day = ${today} AND claim_token = ${token}`;
  };
  try {
    const result = await runReconcile(now, { progress: claimed[0].progress as Progress, save });
    if (result.complete) {
      await sql`UPDATE crm_reconcile_runs SET completed_at = now() WHERE run_day = ${today} AND claim_token = ${token}`;
    } else {
      await sql`UPDATE crm_reconcile_runs SET locked_until = now() + interval '5 minutes' WHERE run_day = ${today} AND claim_token = ${token}`;
    }
    return result;
  } catch (error) {
    await sql`UPDATE crm_reconcile_runs SET locked_until = now() + interval '5 minutes' WHERE run_day = ${today} AND claim_token = ${token}`;
    throw error;
  }
}

// Sin run empieza una ventana de 48 h y no guarda el avance (pruebas y ejecución manual).
export async function runReconcile(now = new Date(), run?: { progress: Progress; save: (progress: Progress) => Promise<void> }) {
  const sql = await crm();
  const progress = run?.progress ?? startProgress(now);
  const save = async () => run?.save(progress);
  const result = {
    checked: 0, granted: 0, failed: 0, review: 0, inactive: 0, eventErrors: 0,
    complete: true, from: progress.from, to: progress.to, openDays: 0,
  };
  if (stripeConfigured()) {
    // ponytail: una sesión sin intención (tienda del CRM u otro cobro) se salta sin clasificarla; eso es D4 del plan de pagos.
    const settle = async (id: string) => {
      result.checked += 1;
      try {
        const intent = (await sql`SELECT fulfilled_at FROM valux_intents WHERE paypal_order_id = ${id}`)[0];
        if (!intent || intent.fulfilled_at) return;
        if (await fulfillStripeSession(id)) result.granted += 1;
        else if (!progress.review.includes(id)) progress.review.push(id);
      } catch (error) {
        result.failed += 1;
        progress.retry.push(id);
        console.error('[academia] conciliación:', id, error);
      }
    };
    // Lo que ya falló en esta ejecución espera a la siguiente.
    const settleAll = async (ids: string[]) => {
      for (const id of ids) if (!progress.retry.includes(id)) await settle(id);
    };
    const retry = progress.retry;
    progress.retry = [];
    await settleAll(retry);
    if (retry.length) await save();
    // Intenciones validadas o con venta incompleta, sin límite de antigüedad.
    for (let page = 0; progress.intent !== null && page < PAGES; page += 1) {
      const rows = await sql`
        SELECT i.paypal_order_id FROM valux_intents i
        WHERE i.paypal_order_id LIKE 'cs_%' AND i.paypal_order_id > ${progress.intent} AND i.fulfilled_at IS NULL AND (
          i.payment_validated_at IS NOT NULL OR EXISTS (
            SELECT FROM valux_sales s WHERE s.paypal_order_id = i.paypal_order_id AND s.refunded_at IS NULL
              AND (s.entitlement_applied_at IS NULL OR (
                i.bump_item_id IS NOT NULL AND NOT EXISTS (SELECT FROM valux_sales b WHERE b.paypal_order_id = i.paypal_order_id || ':bump')
              ))
          )
        ) ORDER BY i.paypal_order_id LIMIT 100
      `;
      const ids = rows.map((row) => String(row.paypal_order_id));
      await settleAll(ids);
      progress.intent = ids.length < 100 ? null : ids[ids.length - 1];
      await save();
    }
    // Sesiones pagadas de la ventana, página a página.
    const since = Math.floor(Date.parse(progress.from) / 1000);
    const until = Math.floor(Date.parse(progress.to) / 1000);
    for (let page = 0; progress.cursor !== null && page < PAGES; page += 1) {
      const list = await listPaidStripeSessions(since, until, progress.cursor);
      await settleAll(list.ids);
      progress.cursor = list.next;
      await save();
    }
    result.complete = progress.intent === null && progress.cursor === null && !progress.retry.length;
    result.review = progress.review.length;
  }
  const inactive = await sql`
    UPDATE valux_people p SET stage = 'inactivo'
    WHERE p.stage = 'miembro'
      AND NOT EXISTS (
        SELECT 1 FROM valux_subscriptions s
        WHERE s.person_id = p.id AND s.status IN ('activa', 'no_renueva') AND s.current_period_end > now()
      )
    RETURNING id
  `;
  result.inactive = inactive.length;
  const errors = await sql`SELECT count(*) AS n FROM stripe_events WHERE processed_at IS NULL AND received_at > now() - interval '2 days'`;
  result.eventErrors = Number((errors[0] as { n?: unknown } | undefined)?.n) || 0;
  // Días anteriores que no terminaron: su ventana no quedó revisada entera.
  const open = await sql`SELECT count(*) AS n FROM crm_reconcile_runs WHERE completed_at IS NULL AND run_day < ${localDay(now)}`;
  result.openDays = Number((open[0] as { n?: unknown } | undefined)?.n) || 0;
  await sql`
    INSERT INTO crm_meta (key, value) VALUES ('academia_reconcile', ${JSON.stringify({ at: now.toISOString(), ...result })})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `;
  return result;
}
