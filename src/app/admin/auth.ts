'use server';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { allowedAttempt, cookieOptions, ownerId, startSession } from '@/lib/guide/access';

export type LoginState = {
  error?: string;
  factor?: string;
  enrollment?: { qr: string; secret: string };
};

const pending = 'guide-pending';
const failed = 'Sign-in failed. Check your credentials and try again.';

export async function ownerLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const jar = await cookies();
  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    const owner = ownerId();
    if (!url || !key) throw new Error('Missing Auth configuration');
    if (!await allowedAttempt('owner')) return { error: 'Too many attempts. Try again in 10 minutes.' };

    // Never use the shared service-role client for a user sign-in.
    const { auth } = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });
    const factorId = form.get('factor');
    if (!factorId) {
      const email = form.get('email');
      const password = form.get('password');
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() ||
          email.length > 254 || !password || password.length > 1024) return { error: failed };

      const { data, error } = await auth.signInWithPassword({ email: email.trim(), password });
      if (error || data.user?.id !== owner || !data.session) return { error: failed };
      const factors = await auth.mfa.listFactors();
      if (factors.error) throw new Error('Factor lookup failed');
      const verified = factors.data.totp[0];
      let next: LoginState;
      if (verified) {
        next = { factor: verified.id };
      } else {
        if (factors.data.all.some(f => f.status === 'verified')) return { error: 'A TOTP authenticator is required.' };
        const { data: setup, error: enrollError } = await auth.mfa.enroll({
          factorType: 'totp', issuer: 'Casa Atlante'
        });
        if (enrollError) throw new Error('Authenticator setup failed');
        next = { factor: setup.id, enrollment: { qr: setup.totp.qr_code, secret: setup.totp.secret } };
      }
      jar.set(pending, JSON.stringify({
        access_token: data.session.access_token, refresh_token: data.session.refresh_token
      }), { ...cookieOptions, path: '/admin', sameSite: 'strict', maxAge: 300 });
      return next;
    }

    const code = form.get('otp');
    const raw = jar.get(pending)?.value;
    if (!raw || typeof factorId !== 'string' || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      return { error: failed };
    }
    const credentials = JSON.parse(raw);
    if (typeof credentials?.access_token !== 'string' || typeof credentials?.refresh_token !== 'string') {
      return { error: failed };
    }
    const { data, error } = await auth.setSession(credentials);
    if (error || data.user?.id !== owner) return { error: failed };
    const factors = await auth.mfa.listFactors();
    if (factors.error) return { error: failed };
    const verified = factors.data.all.filter(f => f.status === 'verified');
    const eligible = verified.length ? verified : factors.data.all;
    if (!eligible.some(f => f.id === factorId && f.factor_type === 'totp')) return { error: failed };

    const result = await auth.mfa.challengeAndVerify({ factorId, code });
    if (result.error || result.data.user.id !== owner) {
      return { factor: factorId, error: 'Invalid authenticator code. Try the next code.' };
    }
    jar.set(pending, '', { ...cookieOptions, path: '/admin', maxAge: 0 });
    await startSession({ owner_id: owner }, new Date(Date.now() + 8 * 60 * 60 * 1000));
  } catch {
    console.error('Guide owner authentication unavailable');
    return { error: 'Sign-in unavailable. Check the guide configuration.' };
  }
  redirect('/admin');
}
