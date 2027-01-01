'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';
import { ownerLogin, type LoginState } from './auth';
import { saveStay, type Result } from './stays';
import styles from '@/app/components/guide/guide.module.css';

export function Login() {
  const [state, submit, pending] = useActionState<LoginState, FormData>(ownerLogin, {});
  return (
    <section>
      <h2>{state.factor ? 'Authenticator check' : 'Owner sign-in'}</h2>
      <form className={styles.form} action={submit}>
        {state.factor ? (
          <>
            {state.enrollment && (
              <>
                <p>Scan this with your authenticator app or enter the setup key manually.</p>
                <Image src={state.enrollment.qr} alt="Set up your authenticator" width={220} height={220} unoptimized />
                <code>{state.enrollment.secret}</code>
              </>
            )}
            <input type="hidden" name="factor" value={state.factor} />
            <label>Authenticator code
              <input name="otp" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required />
            </label>
            <a className={styles.link} href="/admin">Start over</a>
          </>
        ) : (
          <>
            <label>Email<input name="email" type="email" autoComplete="username" required /></label>
            <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          </>
        )}
        <button className="btn" disabled={pending}>{state.factor ? 'Verify' : 'Continue'}</button>
        <div role="alert">{state.error}</div>
      </form>
    </section>
  );
}

function Receipt({ code }: { code: string }) {
  const [label, setLabel] = useState('Copy code');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setLabel('Copied');
    } catch {
      setLabel('Select and copy the code above');
    }
  }
  return (
    <div className={styles.receipt} role="status">
      <p>Send this code to your guests now. It won’t be shown again.</p>
      <p className={styles.code}>{code}</p>
      <button type="button" className={styles.link} onClick={copy}>{label}</button>
    </div>
  );
}

function DateFields({ name, label, time, date }: {
  name: string; label: string; time: string; date?: string;
}) {
  return (
    <div className={styles.fields}>
      <label>{label} date<input name={name} type="date" defaultValue={date} required /></label>
      <label>{label} time<input name={name + 'Time'} type="time" defaultValue={time} required /></label>
    </div>
  );
}

export function CreateStay() {
  const [result, submit, pending] = useActionState<Result, FormData>(saveStay, {});
  return (
    <section>
      <h2>New stay</h2>
      <p>Use local time in La Palma. Each group can use the same code on several devices.</p>
      <form className={styles.form} action={submit}>
        <input type="hidden" name="action" value="create" />
        <DateFields name="arrival" label="Check-in" time="15:00" />
        <DateFields name="departure" label="Checkout" time="10:00" />
        <button className="btn" disabled={pending}>Generate code</button>
        <div role="alert">{result.error}</div>
        {result.code && <Receipt key={result.code} code={result.code} />}
      </form>
    </section>
  );
}

export function EditStay({ id, departure }: { id: string; departure: string }) {
  const [result, submit, pending] = useActionState<Result, FormData>(saveStay, {});
  return (
    <form className={styles.form} action={submit}>
      <input type="hidden" name="id" value={id} />
      <DateFields name="departure" label="New checkout" date={departure.slice(0, 10)} time={departure.slice(11, 16)} />
      <button name="action" value="extend" className="btn" disabled={pending}>Extend checkout</button>
      <button name="action" value="revoke" formNoValidate className={styles.link} disabled={pending}
        onClick={event => {
          if (!window.confirm('Revoke access for every device on this stay?')) event.preventDefault();
        }}>Revoke access</button>
      <div role="alert">{result.error}</div>
      <div role="status">{result.message}</div>
    </form>
  );
}
