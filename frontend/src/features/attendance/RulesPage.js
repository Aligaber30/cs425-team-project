import Link from 'next/link';
import Panel from '@/components/ui/Panel';
import styles from './attendance.module.css';

// The nursery's attendance rules. Plain text, no data from a service, so the page is
// built once (SSG). The opening hours match the About page.
// The rules about scanning are the ones attendance-service applies.
export default function RulesPage() {
  return (
    <section className="sec">
      <div className="wrap">
        <h1 className="page-title">Attendance rules</h1>
        <p className="page-sub">How drop-off, pick-up and absences work at WWS Nursery.</p>

        <div className={styles.rules}>
          <Panel title="Opening hours">
            <ul>
              <li>
                The nursery is open <strong>Sunday to Thursday, 7:30 AM to 5:30 PM</strong>.
              </li>
              <li>
                Please arrive <strong>by 9:00 AM</strong>, when the morning circle starts. If you will be later, let the
                teacher know.
              </li>
              <li>
                Please pick up <strong>by 5:30 PM</strong>. After 5:30 PM a teacher stays with your child and the office
                calls you.
              </li>
            </ul>
          </Panel>

          <Panel title="Checking in and out with the QR card">
            <p className="page-sub">
              Every child has a personal QR card. You can see it on the <Link href="/parent/children">My children</Link>{' '}
              page.
            </p>
            <ol>
              <li>
                <strong>At drop-off</strong> the teacher scans the card: your child is checked in.
              </li>
              <li>
                <strong>At pick-up</strong> the teacher scans it again: your child is checked out.
              </li>
              <li>A third scan on the same day changes nothing, so a card scanned twice by mistake is safe.</li>
              <li>If your child was marked absent but comes in after all, the scan marks them present.</li>
              <li>
                You see each check-in and pick-up on the <Link href="/parent/attendance">Attendance</Link> page the
                moment it happens.
              </li>
            </ol>
          </Panel>

          <Panel title="Absences">
            <ul>
              <li>
                If your child will not come, tell the nursery <strong>before 8:30 AM</strong> through the parent chat or
                by phone.
              </li>
              <li>
                A child with a fever, vomiting or a contagious illness stays home until they have been well for{' '}
                <strong>24 hours</strong>.
              </li>
              <li>For planned absences (travel, appointments), tell the teacher a few days ahead.</li>
            </ul>
          </Panel>

          <Panel title="Who can pick up">
            <ul>
              <li>Only parents and adults the parent has named to the nursery can pick up a child.</li>
              <li>Someone new must show an ID, and the office confirms with the parent first.</li>
              <li>Lost or damaged QR card? Ask the office for a new one; the old code keeps working until then.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </section>
  );
}
