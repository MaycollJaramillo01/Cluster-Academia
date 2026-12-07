import { canReadProduct, listProducts } from '@/lib/valux/data';
import { jsonResponse, optionsResponse, readApiPersonId } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const personId = readApiPersonId(request);
  const products = await listProducts('publicado');
  const readable = await Promise.all(products.map((item) => (personId || item.price_cents <= 0 ? canReadProduct(personId, item) : Promise.resolve(false))));
  return jsonResponse(
    request,
    products.map((item, index) => ({
      id: item.id,
      title: item.title,
      description: item.description || '',
      priceCents: item.price_cents,
      creatorName: item.creator_name || 'Cluster Academia',
      coverUrl: item.cover_url || '',
      owned: readable[index],
      downloadPath: readable[index] && item.download_url ? `/api/academia/v1/downloads/producto/${encodeURIComponent(item.id)}` : '',
    })),
  );
}
