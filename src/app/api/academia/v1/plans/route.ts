import { listPlans, personSubscription } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  const [plans, current] = await Promise.all([
    listPlans(true),
    personId ? personSubscription(personId) : Promise.resolve(null),
  ]);
  return jsonResponse(request, {
    plans: plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      level: plan.level,
      priceCents: plan.price_cents,
      benefits: plan.benefits,
    })),
    current: current
      ? {
          planName: current.plan_name || 'Completo',
          status: current.status,
          currentPeriodEnd: current.current_period_end,
        }
      : null,
  });
}
