'use server';

import { randomInt } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { codeHash, readAccess } from '@/lib/guide/access';
import { getSupabaseAdmin } from '@/lib/supabase';

export type Result = { error?: string; code?: string; message?: string };
const overlap = 'This overlaps another stay. Check the dates or revoke the old code first.';

function localTime(form: FormData, field: string): string | null {
  const value = [form.get(field), form.get(field + 'Time')].join('T');
  if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
  const parsed = new Date(value + ':00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 16) === value ? value : null;
}

async function createStay(form: FormData): Promise<Result> {
  const arrival = localTime(form, 'arrival');
  const departure = localTime(form, 'departure');
  if (!arrival || !departure || arrival >= departure) return { error: 'Choose a checkout after check-in.' };

  const now = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Atlantic/Canary', dateStyle: 'short', timeStyle: 'short'
  }).format(new Date()).replace(' ', 'T');
  if (departure <= now) return { error: 'Checkout must be in the future.' };

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomInt(1000000).toString().padStart(6, '0');
    const { error } = await getSupabaseAdmin().from('guide_stays')
      .insert({ arrival, departure, code_hash: codeHash(code) });
    if (!error) return { code };
    if (error.code === '23P01') return { error: overlap };
    if (error.code === '23514') return { error: 'Check the stay dates and times.' };
    if (error.code !== '23505') throw new Error('Stay creation failed');
  }
  throw new Error('Could not generate unique code');
}

async function changeStay(form: FormData): Promise<Result> {
  const id = form.get('id');
  const action = form.get('action');
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
    return { error: 'Invalid stay.' };
  }
  const departure = localTime(form, 'departure');
  if (action !== 'revoke' && (action !== 'extend' || !departure)) return { error: 'Invalid change.' };
  const query = getSupabaseAdmin().from('guide_stays')
    .update(action === 'revoke' ? { revoked: true } : { departure })
    .eq('id', id).eq('revoked', false).gt('ends_at', new Date().toISOString());
  if (action === 'extend' && departure) query.lt('departure', departure);
  const { data, error } = await query.select('id').maybeSingle();
  if (error?.code === '23P01') return { error: overlap };
  if (error) throw new Error('Stay update failed');
  if (!data) return { error: 'Check that access is still valid and the new checkout is later.' };
  return { message: action === 'revoke' ? 'Access revoked.' : 'Checkout extended.' };
}

export async function saveStay(_: Result, form: FormData): Promise<Result> {
  try {
    if ((await readAccess())?.role !== 'owner') return { error: 'Please sign in again.' };
    const result = form.get('action') === 'create' ? await createStay(form) : await changeStay(form);
    if (!result.error) revalidatePath('/admin');
    return result;
  } catch {
    console.error('Guide stay operation failed');
    return { error: 'Could not save this change. Check the guide configuration.' };
  }
}
