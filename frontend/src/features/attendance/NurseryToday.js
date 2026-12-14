import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';

// The nursery-wide numbers for today, the ISR part of parent/attendance.
// summary is GET /attendance/summary, or null when attendance-service could not be reached.
export default function NurseryToday({ summary }) {
  return (
    <Panel
      title="The nursery today"
      actions={
        summary ? (
          <span className="pill">
            Updated {new Date(summary.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        ) : null
      }
    >
      {summary ? (
        <div className="stat-tiles">
          <StatTile value={summary.atNursery} label="Children here now" />
          <StatTile value={summary.pickedUp} label="Already picked up" />
          <StatTile value={summary.absent} label="Absent today" />
        </div>
      ) : (
        <p className="page-sub">Today&apos;s numbers are not available right now. They refresh every minute.</p>
      )}
      <p className="page-sub">These numbers are the same for every family and refresh every minute.</p>
    </Panel>
  );
}
