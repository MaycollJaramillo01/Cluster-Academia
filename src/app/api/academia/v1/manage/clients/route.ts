import { optionsResponse } from '@/lib/valux/api-v1';
import { managedClients } from '@/lib/valux/platform-finance';
import { manageResponse } from '@/lib/valux/platform-ops';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  return manageResponse(request, (personId) => managedClients(personId));
}
