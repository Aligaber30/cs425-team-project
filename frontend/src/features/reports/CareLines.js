import { careLines } from './format';
import styles from './reports.module.css';

// What the child ate and how they slept that day (Ali's meals-service and naps-service, through
// reports-service). No hooks, so it renders on the server (parent page) and in the browser (teacher page).
export default function CareLines({ mealsAndNaps }) {
  const lines = careLines(mealsAndNaps);
  if (lines.length === 0) return null;
  return (
    <dl className={styles.care}>
      {lines.map((line) => (
        <div key={line.key} className={line.muted ? styles.careOff : undefined}>
          <dt>{line.label}:</dt> <dd>{line.text}</dd>
        </div>
      ))}
    </dl>
  );
}
