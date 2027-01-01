import Image from 'next/image';
import { localizePath } from '@/i18n/path';
import type { AppLocale } from '@/i18n/routing';
import { guideImages, isGuideImage, type Brochure } from '@/lib/guide/brochure';
import { getServerT } from '@/lib/server-translations';
import styles from './guide.module.css';

function PrivateImage({ name, caption }: { name: string; caption: string }) {
  if (!isGuideImage(name)) return null;
  // The browser must send its session cookie directly to the protected route.
  return <Image src={`/api/guide/images/${name}`} {...guideImages[name]} alt={caption} unoptimized />;
}

export default async function BrochureView({ content, locale }: { content: Brochure; locale: AppLocale }) {
  const t = await getServerT(locale, 'guide');
  const { phone, email, chapters } = content;
  const contactLinks = (
    <div className={styles.actions}>
      <a href={`https://wa.me/${phone.slice(1)}`} rel="noreferrer">WhatsApp</a>
      <a href={`mailto:${email}`}>{email}</a>
    </div>
  );

  return (
    <>
      <header className={styles.welcome}>
        <div>
          <p className={styles.eyebrow}>Jedey &nbsp; / &nbsp; La Palma</p>
          <h1>{content.title}</h1>
          <p>{content.intro}</p>
        </div>
        <Image src="/carousel/front-terrace-with-ocean-views.jpg" alt="" width={1000} height={680}
          sizes="(max-width: 720px) 100vw, 50vw" loading="eager" />
      </header>

      <nav className={styles.shortcuts} aria-label={t('quick')}>
        <a href="#wifi">Wi-Fi</a>
        <a href="#parking">{t('parking')}</a>
        <a href="#contact">{t('host')}</a>
        <a href="#emergencies">{t('emergency')}</a>
      </nav>

      <div className={styles.layout}>
        <nav className={styles.contents} aria-label={t('contents')}>
          <p className={styles.eyebrow}>{t('contents')}</p>
          <ol>
            {chapters.map(chapter => (
              <li key={chapter.id}><a href={`#${chapter.id}`}>{chapter.title}</a></li>
            ))}
          </ol>
        </nav>

        <div className={styles.chapters}>
          {chapters.map((chapter, index) => (
            <section id={chapter.id} key={chapter.id}>
              <h2><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{chapter.title}</h2>
              {chapter.topics.map(topic => (
                <section key={topic.id} id={topic.id} className={styles.topic}>
                  <h3>{topic.title}</h3>
                  {topic.id === 'wifi' && (
                    <dl className={styles.wifi}>
                      <div><dt>{t('network')}</dt><dd>{content.network}</dd></div>
                      <div><dt>{t('password')}</dt><dd><code>{content.password}</code></dd></div>
                    </dl>
                  )}
                  {topic.id === 'emergencies' && <a className="btn" href="tel:112">{t('call')}</a>}
                  {topic.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
                  {topic.steps && <ul>{topic.steps.map(step => <li key={step}>{step}</li>)}</ul>}
                  {topic.warning && <p className={styles.warning}>{topic.warning}</p>}
                  {topic.caption && (
                    <figure>
                      <PrivateImage name={topic.id} caption={topic.caption} />
                      <figcaption>
                        {topic.caption}
                        {topic.id === 'parking' && <a href="/api/guide/images/parking" target="_blank" rel="noopener noreferrer">{t('map')}</a>}
                      </figcaption>
                    </figure>
                  )}
                  {topic.id === 'arrival' && contactLinks}
                  {topic.id === 'contact' && (
                    <address>
                      Samuel Rodríguez · <a href={`tel:${phone}`}>{phone}</a>
                      {contactLinks}
                    </address>
                  )}
                  {topic.id === 'emergencies' && (
                    <address>
                      <strong>{t('clinic')}</strong><br />
                      Centro de Salud de Los Llanos de Aridane<br />
                      Calle de Angélica Luis Acosta, 2<br />
                      38760 Los Llanos de Aridane<br />
                      <a href="tel:+34922592400">+34 922 592 400</a>
                    </address>
                  )}
                </section>
              ))}
              <a className={styles.top} href="#guide">{t('top')} ↑</a>
            </section>
          ))}
          <footer className={styles.farewell}>
            <PrivateImage name="cover" caption="" />
            <div>
              <h3>{t('return')}</h3>
              <a href={localizePath('/booking', locale)}>{t('book')} →</a>
              <p>{t('registration')} · {content.licence}</p>
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}
