import { optionsResponse } from '@/lib/valux/api-v1';
import { managedAnalytics } from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  return manageResponse(request, (personId) => managedAnalytics(personId, {
    from: query.get('from') || '',
    to: query.get('to') || '',
    courseId: query.get('course') || '',
  }));
}
