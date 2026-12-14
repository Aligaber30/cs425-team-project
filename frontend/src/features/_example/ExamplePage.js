'use client';

// COPY THIS FILE into src/features/<your-service>/ and change it. It is a client (CSR) page
// that loads a list from a service and handles loading, empty and error states.
// It is not used by any route, so it never shows up on the website.

import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import { useFetch } from '@/lib/useFetch';

export default function ExamplePage() {
  const { data, loading, error, reload } = useFetch('children', '/children');
  const children = Array.isArray(data) ? data : [];

  return (
    <>
      <PageHeader title="Children" subtitle="Everyone enrolled at the nursery">
        <button type="button" className="button button-primary button-small">Add child</button>
      </PageHeader>

      <Panel>
        <AsyncView
          loading={loading}
          error={error}
          onRetry={reload}
          isEmpty={children.length === 0}
          emptyTitle="No children yet"
          emptyText="When an admin adds a child, they will show up here."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Class</th></tr>
              </thead>
              <tbody>
                {children.map((c) => (
                  <tr key={c.id}><td>{c.name}</td><td>{c.className}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>
    </>
  );
}
