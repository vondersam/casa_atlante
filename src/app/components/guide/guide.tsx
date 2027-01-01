import Image from 'next/image';
import type { AppLocale } from '@/i18n/routing';
import { localizePath } from '@/i18n/path';
import { getServerT } from '@/lib/server-translations';
import { readAccess } from '@/lib/guide/access';
import { readBrochure } from '@/lib/guide/brochure';
import { signOut } from './actions';
import Expiry from './expiry';
import Unlock from './unlock';
import BrochureView from './brochure-view';
import styles from './guide.module.css';

export default async function Guide({ locale }: { locale: AppLocale }) {
  const t = await getServerT(locale, 'guide');
  const access = await readAccess().catch(() => {
    console.error('Guide session unavailable');
    return null;
  });

  if (access) {
    const content = await readBrochure(locale);
    return (
      <article id="guide" lang={locale} className={styles.reader}>
        <Expiry remainingMs={access.remainingMs} />
        <div className={styles.tools}>
          <span>{t('title')}</span>
          {access.role === 'owner' && <a className={styles.link} href="/admin">{t('manage')}</a>}
          <form action={signOut}>
            <input type="hidden" name="path" value={localizePath('/guide', locale)} />
            <button className={styles.link}>{t('exit')}</button>
          </form>
        </div>
        {content ? <BrochureView content={content} locale={locale} /> : (
          <section className={styles.panel}>
            <h1>{t('title')}</h1>
            <p role="alert">{t('unavailable')}</p>
            <a className={styles.link} href="mailto:booking@casa-atlante.com">{t('contact')}</a>
          </section>
        )}
      </article>
    );
  }

  return (
    <section className={styles.guide} lang={locale}>
      <div className={styles.photo}>
        <Image src="/carousel/front-terrace-with-ocean-views.jpg" alt="" fill
          sizes="(max-width: 720px) 100vw, 48vw" loading="eager" />
      </div>
      <div className={styles.panel}>
        <p className={styles.eyebrow}>Casa Atlante &nbsp; / &nbsp; La Palma</p>
        <h1>{t('title')}</h1>
        <p>{t('instructions')}</p>
        <Unlock />
        <small>{t('help')} <a className={styles.link} href="mailto:booking@casa-atlante.com">{t('contact')}</a></small>
      </div>
    </section>
  );
}
