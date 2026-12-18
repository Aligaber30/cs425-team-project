import Link from 'next/link';
import Panel from '@/components/ui/Panel';
import styles from './help.module.css';

// Help and frequently asked questions. Plain text written into the page, nothing is loaded from a
// service, so it is built once when the site is built (SSG). The answers describe how the website
// really works; the opening hours match the Attendance rules and About pages.
const SECTIONS = [
  {
    title: 'Your account',
    questions: [
      {
        q: 'How do I get an account?',
        a: (
          <>
            Parents and teachers <Link href="/signup">request an account</Link>. An administrator checks every request,
            and you can log in as soon as it is approved.
          </>
        ),
      },
      {
        q: 'My request was rejected. What now?',
        a: (
          <>
            Open <Link href="/resubmit">See why and resubmit</Link>, enter the email and password you signed up with,
            read the reason, correct your details and send the request again.
          </>
        ),
      },
      {
        q: 'Why was I logged out?',
        a: 'For your safety a login lasts one day. Log in again and you are back where you were.',
      },
    ],
  },
  {
    title: 'Messages with the teachers',
    questions: [
      {
        q: 'Who can I write to?',
        a: (
          <>
            Each child has one conversation with the teachers of their class. Open{' '}
            <Link href="/parent/chat">Messages</Link> and choose your child. Every teacher of that class can read and
            answer, so you get an answer even when one teacher is away.
          </>
        ),
      },
      {
        q: 'Do I need to refresh the page to see an answer?',
        a: 'No. While the Messages page is open, new messages appear at once. The badge at the top says "Live" while the connection is open.',
      },
      {
        q: 'The badge says "Reconnecting…". Is my message lost?',
        a: 'No. The page connects again by itself and loads anything you missed. If you press Send while the connection is down, you see an error and your text stays in the box, so you can send it again a moment later.',
      },
      {
        q: 'Who else can read our conversation?',
        a: "Only you, the teachers of your child's class and the nursery's administrators, who may read conversations to keep everyone safe. Other parents never see them.",
      },
      {
        q: 'Is there a limit to how long a message can be?',
        a: 'A message can be up to 1000 characters. Press Enter to send and Shift+Enter to start a new line.',
      },
    ],
  },
  {
    title: "Your child's day",
    questions: [
      {
        q: 'Where do I see check-ins, meals and naps?',
        a: (
          <>
            <Link href="/parent/attendance">Attendance</Link> shows drop-off and pick-up as they happen,{' '}
            <Link href="/parent/day">Child&apos;s day</Link> shows meals and naps, and{' '}
            <Link href="/parent/reports">Daily reports</Link> has the teacher&apos;s note about the whole day.
          </>
        ),
      },
      {
        q: 'Where are the nursery news and holidays?',
        a: (
          <>
            On <Link href="/announcements">Announcements</Link>. Everyone can read it, also without logging in.
          </>
        ),
      },
    ],
  },
  {
    title: 'Teachers',
    questions: [
      {
        q: "Why don't I see any conversations?",
        a: 'You see the conversations of the children in your own class. If your account has no class yet, ask an administrator to set it.',
      },
      {
        q: 'How do I know a parent wrote to me?',
        a: 'A pink number next to a child in Messages shows the new messages. It goes back to zero when you open the conversation.',
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <section className="sec">
      <div className="wrap">
        <h1 className="page-title">Help and questions</h1>
        <p className="page-sub">Quick answers about using the WWS Nursery website.</p>

        <div className={styles.sections}>
          {SECTIONS.map((section) => (
            <Panel key={section.title} title={section.title}>
              <div className={styles.questions}>
                {section.questions.map(({ q, a }) => (
                  <details key={q} className={styles.question}>
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            </Panel>
          ))}

          <Panel title="Still need help?" tone="pink">
            <p className={styles.contact}>
              Parents can write to the class teachers in <Link href="/parent/chat">Messages</Link>. The office is open{' '}
              <strong>Sunday to Thursday, 7:30 AM to 5:30 PM</strong>; see also the{' '}
              <Link href="/attendance-rules">Attendance rules</Link>.
            </p>
          </Panel>
        </div>
      </div>
    </section>
  );
}
