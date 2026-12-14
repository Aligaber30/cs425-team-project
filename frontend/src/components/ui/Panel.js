// A rounded box that groups related content. tone: 'soft' (default), 'pink' or 'plain'.
export default function Panel({ title, tone = 'soft', actions, children }) {
  return (
    <section className={`panel panel-${tone}`}>
      {title || actions ? (
        <div className="panel-head">
          {title ? <h2>{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}
