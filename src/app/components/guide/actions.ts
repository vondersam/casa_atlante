'use server';

import { redirect } from 'next/navigation';
import { allowedAttempt, codeHash, endSession, startSession } from '@/lib/guide/access';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function unlockGuide(_: string, form: FormData) {
  const code = form.get('code');
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) return 'invalid';
  try {
    if (!await allowedAttempt('guest')) return 'limited';
    const now = new Date().toISOString();
    const { data, error } = await getSupabaseAdmin().from('guide_stays')
      .select('id,ends_at').eq('code_hash', codeHash(code.trim())).eq('revoked', false)
      .lte('starts_at', now).gt('ends_at', now).maybeSingle<{ id: string; ends_at: string }>();
    if (error) throw new Error('Guide lookup failed');
    if (!data) return 'invalid';
    await startSession({ stay_id: data.id }, new Date(data.ends_at));
  } catch {
    console.error('Guest guide sign-in unavailable');
    return 'unavailable';
  }
  redirect(form.get('locale') === 'es' ? '/es/guide' : '/guide');
}

export async function signOut(form: FormData) {
  await endSession();
  const path = form.get('path');
  redirect(path === '/admin' || path === '/es/guide' ? path : '/guide');
}
