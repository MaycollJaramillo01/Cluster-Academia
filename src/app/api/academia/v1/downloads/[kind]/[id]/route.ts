import { downloadAcademiaAsset } from '@/lib/valux/download-asset';
import { optionsResponse, readAcademiaPersonId, withCors } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await context.params;
  const personId = await readAcademiaPersonId(request);
  const origin = new URL(request.url).origin;
  return withCors(request, await downloadAcademiaAsset(kind, id, personId, origin));
}
