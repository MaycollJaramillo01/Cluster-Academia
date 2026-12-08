import { canReadProduct, getProduct } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const product = await getProduct(id);
  if (!product || product.review_status !== 'publicado') {
    return jsonResponse(request, { error: 'No encontramos ese recurso.' }, 404);
  }
  const personId = readApiPersonId(request);
  const owned = personId || product.price_cents <= 0 ? await canReadProduct(personId, product) : false;
  return jsonResponse(request, {
    id: product.id,
    title: product.title,
    description: product.description || '',
    priceCents: product.price_cents,
    creatorName: product.creator_name || 'Cluster Academia',
    coverUrl: product.cover_url || '',
    owned,
    downloadPath: owned && product.download_url ? `/api/academia/v1/downloads/producto/${encodeURIComponent(product.id)}` : '',
  });
}
