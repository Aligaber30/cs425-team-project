import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import MyMeals from './MyMeals';

// parent/meals. The top part is the same for everybody (nursery-wide numbers from the open
// GET /meals/summary), so it is built once and rebuilt every 60 seconds (ISR).
// `summary` is null when meals-service could not be reached at build time.
export default function MealsToday({ summary }) {
  return (
    <>
      <PageHeader title="Meals" subtitle="What your child ate at the nursery." />
      <Panel title="Across the nursery today">
        {summary ? (
          <div className="stat-tiles">
            <StatTile value={summary.breakfast} label="Breakfasts served" />
            <StatTile value={summary.lunch} label="Lunches served" />
            <StatTile value={summary.snack} label="Snacks served" />
          </div>
        ) : (
          <p>Today's numbers are not available right now.</p>
        )}
      </Panel>
      <MyMeals />
    </>
  );
}
