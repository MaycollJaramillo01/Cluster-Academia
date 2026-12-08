import { manageHome, manageResponse } from '@/lib/valux/platform-ops';
import { optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => manageHome(personId));
}
