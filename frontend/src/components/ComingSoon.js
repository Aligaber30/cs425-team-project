// Temporary page body. The owner replaces the whole page file with the real page.
export default function ComingSoon({ title, owner, service, mode }) {
  return (
    <div className="coming-soon">
      <h1>{title}</h1>
      <p>This page is not built yet. The owner replaces this file with the real page.</p>
      <div className="chip-row">
        <span className="chip pink">Owner: {owner}</span>
        <span className="chip">Service: {service}</span>
        <span className="chip green">Rendering: {mode}</span>
      </div>
    </div>
  );
}
