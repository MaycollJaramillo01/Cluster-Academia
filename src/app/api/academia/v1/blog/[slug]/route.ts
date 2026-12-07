import { getPostBySlug } from '@/lib/valux/data';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const post = await getPostBySlug(slug);
  if (!post) return jsonResponse(request, { error: 'Nota no encontrada.' }, 404);
  return jsonResponse(request, {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt || '',
    body: post.body || '',
    authorName: post.author_name || 'Cluster Academia',
    publishedAt: post.published_at || post.created_at,
    coverUrl: post.cover_url || '',
  });
}
