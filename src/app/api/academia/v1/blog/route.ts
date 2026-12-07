import { listPosts } from '@/lib/valux/data';
import { jsonResponse, optionsResponse } from '@/lib/valux/api-v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const posts = await listPosts('publicado');
  return jsonResponse(
    request,
    posts.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt || '',
      authorName: post.author_name || 'Cluster Academia',
      publishedAt: post.published_at || post.created_at,
      coverUrl: post.cover_url || '',
    })),
  );
}
