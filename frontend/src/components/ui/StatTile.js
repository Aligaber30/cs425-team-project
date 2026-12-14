// A big number with a label. Put several inside <div className="stat-tiles">.
export default function StatTile({ value, label }) {
  return (
    <div className="stat-tile">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
