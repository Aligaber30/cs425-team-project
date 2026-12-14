// Title of a page, with an optional subtitle and buttons on the right.
// <PageHeader title="Meals" subtitle="What each child ate today"><Button .../></PageHeader>
export default function PageHeader({ title, subtitle, children }) {
  return (
    <header className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-sub">{subtitle}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </header>
  );
}
