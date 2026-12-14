import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { processDue } from '@/lib/crm/automations';
import { processCampaignSends } from '@/lib/crm/campaigns';
import { expireTransfers } from '@/lib/valux/transfers';
import { nightlyReconcile, retryPendingStripePayments } from '@/lib/valux/reconcile';
import { alertTeam } from '@/lib/valux/alerts';
import { runFollowups } from '@/lib/valux/followups';
import { retryAcademiaMail } from '@/lib/valux/mail-queue';
import { retryApprovedTransfers } from '@/lib/valux/transfer-fulfillment';
import { retryPendingSubscriptionSync } from '@/lib/valux/subscription-sync';
import { processApplicationNotifications } from '@/lib/careers/notification-queue';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Vercel Cron manda "Authorization: Bearer <CRON_SECRET>" cuando la variable existe.
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  const crmOnly = process.env.CRM_OPERATIONS_ENABLED === 'crm-only';
  if (!crmOnly && process.env.CRM_OPERATIONS_ENABLED !== 'true') return new Response(null, { status: 204 });
  if (!authorized(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const started = Date.now();
  const result: Record<string, unknown> & { automations: number; sent: number; failed: number; expired: number } = { automations: 0, sent: 0, failed: 0, expired: 0 };
  const errors: string[] = [];
  const run = async <T>(label: string, task: () => Promise<T>): Promise<T | undefined> => {
    try { return await task(); } catch (error) {
      errors.push(label);
      try { await alertTeam(label, error); } catch (alertError) { console.error('[cron] alerta fallida:', alertError); }
      return undefined;
    }
  };
  try {
    result.automations = await run('automatizaciones', () => processDue(200)) ?? 0;
    if (!crmOnly) {
      result.expired = await run('vencimiento de transferencias', expireTransfers) ?? 0;
      result.stripeAccess = await run('entrega de pagos con tarjeta', retryPendingStripePayments) ?? 'failed';
      result.transferAccess = await run('entrega de transferencias', retryApprovedTransfers) ?? 'failed';
      result.subscriptionSync = await run('sincronización de suscripciones', retryPendingSubscriptionSync) ?? 'failed';
      result.careersNotifications = await run('avisos de postulaciones', processApplicationNotifications) ?? 'failed';
      result.mailQueue = await run('cola de correo de academia', retryAcademiaMail) ?? 'failed';
      // La conciliación falla sola: no detiene las campañas.
      const reconcile = await run('conciliación nocturna', nightlyReconcile);
      result.reconcile = reconcile === undefined ? 'failed' : reconcile;
      if (reconcile && (reconcile.failed > 0 || reconcile.eventErrors > 0)) {
        await run('alerta de conciliación', () => alertTeam('conciliación con pendientes', `Pagos de Stripe sin entregar: ${reconcile.failed}. Eventos de Stripe sin procesar (2 días): ${reconcile.eventErrors}. Revisa stripe_events y los logs.`));
      }
      result.followups = await run('correos de seguimiento', runFollowups) ?? 'failed';
    }
    // Lotes de campañas hasta acercarse al límite de la función.
    while (Date.now() - started < 240_000) {
      const batch = await run('campañas', () => processCampaignSends(80));
      if (!batch) break;
      result.sent += batch.sent;
      result.failed += batch.failed;
      if (batch.sent + batch.failed + batch.skipped === 0) break;
    }
  } catch (error) {
    await run('tarea programada', async () => { throw error; });
    return NextResponse.json({ ...result, error: 'failed' }, { status: 500 });
  }
  if (errors.length) return NextResponse.json({ ...result, error: 'failed', errors }, { status: 500 });
  return NextResponse.json(result);
}
