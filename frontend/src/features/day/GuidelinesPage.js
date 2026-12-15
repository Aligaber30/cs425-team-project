import Link from 'next/link';
import Panel from '@/components/ui/Panel';
import styles from './guidelines.module.css';

// Meal and nap guidelines for parents. Plain text that is the same for every visitor and loads
// nothing from a service, so Next.js builds it once when the site is built (SSG).
// The advice is general guidance for healthy young children. It does not replace the advice of
// your child's doctor, and the teachers always follow what a parent tells them about allergies.

const PLATE = [
  ['Vegetables and fruit', 'Half of the plate. Offer a colour of each kind through the week.'],
  ['Grains', 'A quarter. Rice, bread, pasta and oats, wholegrain when your child accepts it.'],
  ['Protein', 'A quarter. Chicken, fish, eggs, lentils, beans and yoghurt.'],
  ['Dairy or an alternative', 'Two small servings a day: milk, yoghurt or cheese.'],
  ['Water', 'The main drink. Offered at every meal and in between.'],
];

const SLEEP = [
  ['1 to 2 years', '11 to 14 hours', 'One or two naps'],
  ['3 to 5 years', '10 to 13 hours', 'One nap, shorter as they grow'],
  ['6 years', '9 to 12 hours', 'Quiet rest, a nap only if needed'],
];

const DAY = [
  ['7:30', 'Doors open, children arrive and are checked in.'],
  ['8:30', 'Breakfast, served until 9:00.'],
  ['10:30', 'Morning snack: fruit and water.'],
  ['12:00', 'Lunch.'],
  ['12:45', 'Quiet time and nap, until about 2:45.'],
  ['3:30', 'Afternoon snack.'],
  ['5:30', 'Pick-up. The doors close.'],
];

export default function GuidelinesPage() {
  return (
    <section className="sec">
      <div className="wrap">
        <h1 className="page-title">Meal and nap guidelines</h1>
        <p className="page-sub">
          Good food and good sleep are the base of a happy day. This is what we aim for at WWS Nursery, and how you can
          help at home.
        </p>

        <div className={styles.grid}>
          <Panel title="Nutrition for young children">
            <p>Small children have small stomachs and big energy needs, so they eat little and often.</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>On the plate</th>
                    <th>How much</th>
                  </tr>
                </thead>
                <tbody>
                  {PLATE.map(([group, advice]) => (
                    <tr key={group}>
                      <td>{group}</td>
                      <td>{advice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="page-sub">A child&apos;s portion is about the size of their own fist, not an adult&apos;s.</p>
          </Panel>

          <Panel title="Healthy meal guidelines">
            <ul>
              <li>
                Three meals a day: <strong>breakfast, lunch and a snack</strong>, at about the same time every day.
              </li>
              <li>
                Keep <strong>sugar, salt and fried food</strong> for rare treats. Fizzy and sweet drinks are not served.
              </li>
              <li>
                A new food may need <strong>8 to 10 tries</strong> before a child accepts it. Offer it again, never force
                it.
              </li>
              <li>Eat together, sitting down, without screens. Children copy what the adults at the table do.</li>
              <li>
                Cut round foods such as grapes and cherry tomatoes lengthwise, and always stay with a child who is eating.
              </li>
              <li>
                Tell us about <strong>allergies and foods your child cannot eat</strong> before the first day, and again if
                anything changes. We never serve nuts.
              </li>
            </ul>
          </Panel>

          <Panel title="Sleeping routines">
            <p>Sleep is when children grow and when their brains store what they learned. Total sleep in 24 hours, naps included:</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Age</th>
                    <th>Total sleep</th>
                    <th>Naps</th>
                  </tr>
                </thead>
                <tbody>
                  {SLEEP.map(([age, total, naps]) => (
                    <tr key={age}>
                      <td>{age}</td>
                      <td>{total}</td>
                      <td>{naps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul>
              <li>Keep the same bedtime and wake-up time, also at weekends, as far as you can.</li>
              <li>Start a calm routine 20 to 30 minutes before bed: bath, pyjamas, a story, lights down.</li>
              <li>Switch screens off an hour before bed. A dark, cool and quiet room helps.</li>
            </ul>
          </Panel>

          <Panel title="Healthy nap habits">
            <ul>
              <li>
                The nap comes <strong>after lunch</strong>, at the same time every day, on the child&apos;s own mat.
              </li>
              <li>A soft toy or blanket from home is welcome. Please put your child&apos;s name on it.</li>
              <li>
                A nap that is too late makes bedtime hard. We wake a child gently around <strong>2:45</strong>, and we
                never wake a child who is ill.
              </li>
              <li>Children who do not sleep rest quietly with a book. Rest still helps.</li>
              <li>If your child slept badly at night, tell the teacher at drop-off so we can plan a longer nap.</li>
            </ul>
          </Panel>

          <Panel title="How a day works at the nursery">
            <ol className={styles.timeline}>
              {DAY.map(([time, text]) => (
                <li key={time}>
                  <time>{time}</time>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
            <p className="page-sub">
              Times can move by a few minutes. After every meal the teacher records what was served and how much your
              child ate. For every nap we record when your child fell asleep, when they woke up and how it went.
            </p>
          </Panel>

          <Panel title="Recommendations for parents">
            <ul>
              <li>Give a good breakfast at home on days your child is hungry when they arrive.</li>
              <li>Tell the teacher about anything that changed: new food, a bad night, a cold, a new medicine.</li>
              <li>Do not send nuts, sweets or fizzy drinks. Ask the office if you want to send a birthday treat.</li>
              <li>Be patient with fussy eating and short naps. Both change a lot between one and six years old.</li>
              <li>If you have a worry about growth, weight, allergies or sleep, speak to your child&apos;s doctor.</li>
            </ul>
          </Panel>

          <div className={styles.wide}>
            <Panel title="Follow your child's day">
              <p>
                Every meal and nap the teacher saves appears on your phone within a few seconds, without refreshing the
                page. Log in as a parent to see them.
              </p>
              <div className={styles.links}>
                <Link href="/parent/day" className="button button-primary button-small">
                  Child&apos;s day (live)
                </Link>
                <Link href="/parent/meals" className="button button-secondary button-small">
                  Meals
                </Link>
                <Link href="/attendance-rules" className="button button-secondary button-small">
                  Attendance rules
                </Link>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </section>
  );
}
