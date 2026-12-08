import { optionsResponse } from '@/lib/valux/api-v1';
import { courseReport, manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return context.params.then(({ id }) => manageResponse(request, (personId) => courseReport(personId, id)));
}
