import { EmptyState, ErrorState } from '@/components/ui/States';

const COLORS = ['door-pink', 'door-sky', 'door-sun'];

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
}

// Public page: the teachers and their classrooms. The data comes from users-service
// (GET /users/public/teachers), which sends only names and classrooms.
export default function StaffPage({ teachers, failed, builtAt }) {
  return (
    <section className="sec">
      <div className="wrap">
        <h1 className="page-title">Our staff</h1>
        <p className="page-sub">Meet the teachers who look after our little friends every day.</p>

        {failed ? (
          <ErrorState message="Our staff list is not available right now. Please check again in a minute." />
        ) : teachers.length === 0 ? (
          <EmptyState title="No teachers yet" text="Our teachers will appear here soon." />
        ) : (
          <ul className="staff-grid">
            {teachers.map((t, i) => (
              <li key={`${t.name}-${i}`} className={`info-card staff-card ${COLORS[i % COLORS.length]}`}>
                <span className="staff-initials" aria-hidden="true">{initials(t.name)}</span>
                <h2 className="staff-name">{t.name}</h2>
                {t.classroom ? <p className="staff-class">Classroom: {t.classroom}</p> : <p className="staff-class">Classroom to be announced</p>}
              </li>
            ))}
          </ul>
        )}

        <p className="staff-built">List updated at {builtAt}. It refreshes itself about once a minute.</p>
      </div>
    </section>
  );
}
