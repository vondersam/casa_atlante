import Image from 'next/image';
import type { AppLocale } from '@/i18n/routing';
import { localizePath } from '@/i18n/path';
import { getServerT } from '@/lib/server-translations';
import { readAccess } from '@/lib/guide/access';
import { signOut } from './actions';
import Expiry from './expiry';
import Unlock from './unlock';
import styles from './guide.module.css';

export default async function Guide({ locale }: { locale: AppLocale }) {
  const t = await getServerT(locale, 'guide');
  const access = await readAccess().catch(() => {
    console.error('Guide session unavailable');
    return null;
  });

  return (
    <section className={styles.guide} lang={locale}>
      <div className={styles.photo}>
        <Image src="/carousel/front-terrace-with-ocean-views.jpg" alt="" fill
          sizes="(max-width: 720px) 100vw, 48vw" loading="eager" />
      </div>
      <div className={styles.panel}>
        <p className={styles.eyebrow}>Casa Atlante &nbsp; / &nbsp; La Palma</p>
        <h1>{t('title')}</h1>
        {access ? (
          <>
            <Expiry remainingMs={access.remainingMs} />
            {/* Keep private copy server-side. The shared locale dictionaries are public. */}
            <p>{locale === 'es'
              ? 'Te damos la bienvenida a Casa Atlante. Pronto encontrarás aquí las instrucciones de la casa. Mientras tanto, consulta el folleto impreso.'
              : 'Welcome to Casa Atlante. The house instructions will be here soon. In the meantime, please use the printed guide.'}</p>
            {access.role === 'owner' && <a className={styles.link} href="/admin">Manage stays</a>}
            <form action={signOut}>
              <input type="hidden" name="path" value={localizePath('/guide', locale)} />
              <button className={styles.link}>{t('exit')}</button>
            </form>
          </>
        ) : (
          <>
            <p>{t('instructions')}</p>
            <Unlock />
          </>
        )}
        <small>{t('help')} <a className={styles.link} href="mailto:booking@casa-atlante.com">{t('contact')}</a></small>
      </div>
    </section>
  );
}
