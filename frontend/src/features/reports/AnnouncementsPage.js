import { EmptyState, ErrorState } from '@/components/ui/States';
import { cairoDate } from './format';
import styles from './announcements.module.css';

// Public page: the nursery's news, pinned first, then newest first. The data comes from reports-service
// (GET /announcements), which anyone may read without logging in.
export default function AnnouncementsPage({ announcements, failed, builtAt }) {
  return (
    <section className="sec">
      <div className="wrap">
        <h1 className="page-title">Announcements</h1>
        <p className="page-sub">News from the nursery: holidays, events and reminders for every family.</p>

        {failed ? (
          <ErrorState message="Announcements are not available right now. Please check again in a minute." />
        ) : announcements.length === 0 ? (
          <EmptyState title="No announcements yet" text="News from the nursery will appear here." />
        ) : (
          <ul className={styles.list}>
            {announcements.map((a) => (
              <li key={a._id} className={a.pinned ? `${styles.item} ${styles.pinned}` : styles.item}>
                <div className={styles.head}>
                  <h2 className={styles.title}>{a.title}</h2>
                  {a.pinned ? <span className="pill">Pinned</span> : null}
                </div>
                <p className={styles.date}>{cairoDate(a.createdAt)}</p>
                <p className={styles.body}>{a.body}</p>
              </li>
            ))}
          </ul>
        )}

        <p className={styles.built}>List updated at {builtAt}</p>
      </div>
    </section>
  );
}
