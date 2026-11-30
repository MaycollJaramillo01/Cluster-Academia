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
  if (process.env.CRM_OPERATIONS_ENABLED !== 'true') return new Response(null, { status: 204 });
  if (!authorized(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const started = Date.now();
  const result: Record<string, unknown> & { automations: number; sent: number; failed: number; expired: number } = { automations: 0, sent: 0, failed: 0, expired: 0 };
  try {
    result.automations = await processDue(200);
    result.expired = await expireTransfers();
    result.stripeAccess = await retryPendingStripePayments().catch(async (error) => {
      await alertTeam('entrega de pagos con tarjeta', error);
      return 'failed';
    });
    result.transferAccess = await retryApprovedTransfers().catch(async (error) => {
      await alertTeam('entrega de transferencias', error);
      return 'failed';
    });
    result.subscriptionSync = await retryPendingSubscriptionSync();
    result.careersNotifications = await processApplicationNotifications();
    result.mailQueue = await retryAcademiaMail();
    // La conciliación falla sola: no detiene las campañas.
    const reconcile = await nightlyReconcile().catch(async (error) => {
      await alertTeam('conciliación nocturna', error);
      return 'failed' as const;
    });
    result.reconcile = reconcile;
    if (reconcile && reconcile !== 'failed' && (reconcile.failed > 0 || reconcile.eventErrors > 0)) {
      await alertTeam('conciliación con pendientes', `Pagos de Stripe sin entregar: ${reconcile.failed}. Eventos de Stripe sin procesar (2 días): ${reconcile.eventErrors}. Revisa stripe_events y los logs.`);
    }
    result.followups = await runFollowups().catch(async (error) => {
      await alertTeam('correos de seguimiento', error);
      return 'failed';
    });
    // Lotes de campañas hasta acercarse al límite de la función.
    while (Date.now() - started < 240_000) {
      const batch = await processCampaignSends(80);
      result.sent += batch.sent;
      result.failed += batch.failed;
      if (batch.sent + batch.failed + batch.skipped === 0) break;
    }
  } catch (error) {
    await alertTeam('tarea programada', error);
    return NextResponse.json({ ...result, error: 'failed' }, { status: 500 });
  }
  return NextResponse.json(result);
}
