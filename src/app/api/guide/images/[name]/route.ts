import { readAccess } from '@/lib/guide/access';
import { isGuideImage } from '@/lib/guide/brochure';
import { getSupabaseAdmin } from '@/lib/supabase';

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex'
};

export async function GET(_request: Request, { params }: RouteContext<'/api/guide/images/[name]'>) {
  const { name } = await params;
  if (!isGuideImage(name)) return new Response(null, { status: 404, headers });
  try {
    if (!await readAccess()) return new Response(null, { status: 401, headers });
    const { data, error } = await getSupabaseAdmin().storage.from('house-guide').download(`v1/${name}.webp`);
    if (error || data.type !== 'image/webp') throw new Error();
    return new Response(data, { headers: { ...headers, 'Content-Type': 'image/webp' } });
  } catch {
    console.error('Could not serve guide image', name);
    return new Response(null, { status: 503, headers });
  }
}
