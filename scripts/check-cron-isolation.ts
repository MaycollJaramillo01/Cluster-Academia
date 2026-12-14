import assert from 'node:assert/strict';

async function main() {
  if (!process.env.LMS_TEST_SCHEMA) throw new Error('Usa una base de pruebas aislada');
  const calls: string[] = [];
  const mock = (module: string, exports: Record<string, unknown>) => {
    const id = require.resolve(module);
    require.cache[id] = { id, filename: id, loaded: true, exports } as NodeModule;
  };
  mock('@/lib/crm/automations', { processDue: async () => { calls.push('automations'); throw new Error('fallo simulado'); } });
  mock('@/lib/crm/campaigns', { processCampaignSends: async () => { calls.push('campaigns'); return { sent: 0, failed: 0, skipped: 0 }; } });
  mock('@/lib/valux/transfers', { expireTransfers: async () => { calls.push('transfers'); return 0; } });
  mock('@/lib/valux/reconcile', { nightlyReconcile: async () => null, retryPendingStripePayments: async () => ({ delivered: 0 }) });
  mock('@/lib/valux/alerts', { alertTeam: async () => { throw new Error('alerta simulada'); } });
  mock('@/lib/valux/followups', { runFollowups: async () => { calls.push('followups'); return {}; } });
  mock('@/lib/valux/mail-queue', { retryAcademiaMail: async () => { calls.push('mail'); return {}; } });
  mock('@/lib/valux/transfer-fulfillment', { retryApprovedTransfers: async () => ({ delivered: 0 }) });
  mock('@/lib/valux/subscription-sync', { retryPendingSubscriptionSync: async () => { calls.push('subscriptions'); throw new Error('fallo simulado'); } });
  mock('@/lib/careers/notification-queue', { processApplicationNotifications: async () => { calls.push('careers'); return { sent: 0, review: 0 }; } });
  process.env.CRM_OPERATIONS_ENABLED = 'true';
  process.env.CRON_SECRET = 'cron-test-only';
  const { GET } = await import('@/app/api/cron/crm/route');
  const unauthorized = await GET(new Request('https://example.test/api/cron/crm'));
  assert.equal(unauthorized.status, 401);
  assert.equal(calls.length, 0);
  const response = await GET(new Request('https://example.test/api/cron/crm', { headers: { authorization: 'Bearer cron-test-only' } }));
  const result = await response.json();
  assert.equal(response.status, 500);
  assert.deepEqual(result.errors, ['automatizaciones', 'sincronización de suscripciones']);
  assert.equal(result.reconcile, null);
  assert.ok(['transfers', 'careers', 'mail', 'followups', 'campaigns'].every((name) => calls.includes(name)));
  calls.length = 0;
  process.env.CRM_OPERATIONS_ENABLED = 'crm-only';
  const crm = await GET(new Request('https://example.test/api/cron/crm', { headers: { authorization: 'Bearer cron-test-only' } }));
  assert.deepEqual((await crm.json()).errors, ['automatizaciones']);
  assert.deepEqual(calls, ['automations', 'campaigns']);
  console.log('OK el cron continúa con las demás colas y comunica los fallos');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
