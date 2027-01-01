import { readAccess } from '@/lib/guide/access';
import { getSupabaseAdmin } from '@/lib/supabase';
import { signOut } from '@/app/components/guide/actions';
import Expiry from '@/app/components/guide/expiry';
import styles from '@/app/components/guide/guide.module.css';
import { CreateStay, EditStay, Login } from './forms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Manage stays | Casa Atlante', robots: { index: false, follow: false } };

type Stay = { id: string; arrival: string; departure: string; starts_at: string };

function formatTime(local: string) {
  return local.slice(0, 16).replace('T', ' ');
}

async function Stays() {
  const now = new Date();
  const { data, error } = await getSupabaseAdmin().from('guide_stays')
    .select('id,arrival,departure,starts_at').eq('revoked', false)
    .gt('ends_at', now.toISOString()).order('arrival').returns<Stay[]>();
  if (error) return <p role="alert">Could not load stays. Check the guide configuration.</p>;
  return (
    <>
      <CreateStay />
      <section>
        <h2>Active and upcoming stays</h2>
        {!data.length && <p>No active or upcoming codes.</p>}
        {data.map(stay => (
          <details key={stay.id}>
            <summary>
              <strong>{Date.parse(stay.starts_at) <= now.getTime() ? 'Active' : 'Upcoming'}</strong>
              {' · '}{formatTime(stay.arrival)} → {formatTime(stay.departure)}
            </summary>
            <EditStay id={stay.id} departure={stay.departure} />
          </details>
        ))}
      </section>
    </>
  );
}

export default async function AdminPage() {
  const access = await readAccess().catch(() => {
    console.error('Guide admin session unavailable');
    return null;
  });
  return (
    <main className={styles.admin}>
      <p className={styles.eyebrow}>Casa Atlante &nbsp; / &nbsp; Owner</p>
      <h1>Guide access</h1>
      {access?.role === 'owner' ? (
        <>
          <Expiry remainingMs={access.remainingMs} />
          <div className={styles.bar}>
            <a href="/guide" className={styles.link}>Open house guide</a>
            <form action={signOut}>
              <input type="hidden" name="path" value="/admin" />
              <button className={styles.link}>Sign out</button>
            </form>
          </div>
          <Stays />
        </>
      ) : <Login />}
    </main>
  );
}
