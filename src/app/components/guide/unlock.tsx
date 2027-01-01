'use client';

import { useActionState } from 'react';
import { useLocale, useT } from '@/i18n/context';
import { unlockGuide } from './actions';
import styles from './guide.module.css';

export default function Unlock() {
  const locale = useLocale();
  const t = useT('guide');
  const [error, submit, pending] = useActionState(unlockGuide, '');
  return (
    <form action={submit} className={styles.form}>
      <input type="hidden" name="locale" value={locale} />
      <label>{t('code')}
        <input className={styles.code} name="code" type="text" inputMode="numeric"
          autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required
          aria-describedby="code-error" placeholder="000000" />
      </label>
      <button className="btn" disabled={pending}>{t(pending ? 'checking' : 'open')}</button>
      <div id="code-error" role="alert">{error && t(error)}</div>
    </form>
  );
}
