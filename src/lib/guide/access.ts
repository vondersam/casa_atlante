import 'server-only';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase';

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/'
} as const;

const sessionName = 'guide-session';

export function ownerId(): string {
  const id = process.env.GUIDE_OWNER_ID?.trim();
  if (!id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
    throw new Error('Missing or invalid guide owner ID');
  }
  return id;
}

export function codeHash(code: string): string {
  const secret = process.env.GUIDE_SECRET;
  if (!secret || secret.length < 32) throw new Error('Missing or invalid guide secret');
  return createHmac('sha256', secret).update(code).digest('hex');
}

export async function allowedAttempt(scope: 'guest' | 'owner'): Promise<boolean> {
  const ip = (await headers()).get('x-vercel-forwarded-for') || 'local';
  async function check(bucket: string, limit: number) {
    const { data, error } = await getSupabaseAdmin().rpc('guide_allow_attempt', {
      p_bucket: bucket, p_limit: limit
    });
    if (error) throw new Error('Guide rate limiter unavailable');
    return data === true;
  }
  return await check(codeHash(scope + ':' + ip), 10) && await check(scope, 100);
}

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function startSession(subject: { stay_id: string } | { owner_id: string }, expires: Date) {
  const token = randomBytes(32).toString('hex');
  const { error } = await getSupabaseAdmin().from('guide_sessions').insert({
    ...subject, token_hash: tokenHash(token), expires_at: expires.toISOString()
  });
  if (error) throw new Error('Could not save guide session');
  (await cookies()).set(sessionName, token, { ...cookieOptions, expires });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(sessionName)?.value;
  if (token) {
    const { error } = await getSupabaseAdmin().from('guide_sessions').delete().eq('token_hash', tokenHash(token));
    if (error) throw new Error('Could not remove guide session');
  }
  jar.delete(sessionName);
}

export type Access = { role: 'guest' | 'owner'; remainingMs: number };

export async function readAccess(): Promise<Access | null> {
  const token = (await cookies()).get(sessionName)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;

  const { data, error } = await getSupabaseAdmin().from('guide_sessions')
    .select('owner_id, expires_at, guide_stays(starts_at, ends_at, revoked)')
    .eq('token_hash', tokenHash(token))
    .maybeSingle<{
      owner_id: string | null;
      expires_at: string;
      guide_stays: { starts_at: string; ends_at: string; revoked: boolean } | null;
    }>();
  if (error) throw new Error('Guide session lookup failed');
  if (!data) return null;
  const now = Date.now();
  const expires = Date.parse(data.expires_at);
  if (!(expires > now)) return null;
  if (data.owner_id) return data.owner_id === ownerId() ? { role: 'owner', remainingMs: expires - now } : null;

  const stay = data.guide_stays;
  if (!stay || stay.revoked !== false || !(Date.parse(stay.starts_at) <= now && now < Date.parse(stay.ends_at))) {
    return null;
  }
  return { role: 'guest', remainingMs: Math.min(expires, Date.parse(stay.ends_at)) - now };
}
