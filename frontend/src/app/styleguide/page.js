import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import FormField from '@/components/ui/FormField';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';

export const metadata = { title: 'Style guide · WWS Nursery' };

// A live catalogue of every shared building block. Open http://localhost:3000/styleguide
// to copy what you need. Delete this folder before the final submission if you want.
export default function StyleGuide() {
  return (
    <div className="sec">
      <div className="wrap">
        <PageHeader title="Style guide" subtitle="Everything you need to build a page that matches the rest of the site.">
          <span className="pill">Shared by all members</span>
        </PageHeader>

        <Panel title="Buttons and tags">
          <div className="page-actions">
            <button type="button" className="button button-primary">Primary</button>
            <button type="button" className="button button-secondary">Secondary</button>
            <button type="button" className="button button-primary button-small">Small</button>
            <button type="button" className="button button-primary" disabled>Disabled</button>
          </div>
          <p style={{ margin: '1rem 0 0.4rem' }}>
            <span className="pill">Plain</span> <span className="pill pink">Pink</span> <span className="pill green">Success</span>
          </p>
        </Panel>

        <div className="stat-tiles">
          <StatTile value="08:12" label="Checked in" />
          <StatTile value="2" label="Meals logged" />
          <StatTile value="5" label="Updates today" />
        </div>

        <Panel title="Table">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Class</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>Lina</td><td>Butterflies</td><td><span className="pill green">Here</span></td></tr>
                <tr><td>Youssef</td><td>Butterflies</td><td><span className="pill">Not yet</span></td></tr>
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Form" tone="pink">
          <div style={{ display: 'grid', gap: '1rem', maxWidth: 420 }}>
            <FormField label="Full name" placeholder="Mona Hassan" />
            <FormField label="Email" type="email" defaultValue="mona@example" error="Enter a full email address." />
            <FormField label="I am a" as="select"><option>Parent</option><option>Teacher</option></FormField>
            <div className="form-success-box">Request sent. An admin will review it.</div>
          </div>
        </Panel>

        <Panel title="Loading, empty and error">
          <LoadingState />
          <EmptyState title="No children yet" text="When an admin adds a child, they will show up here." />
          <ErrorState message="Request failed (500)" />
        </Panel>
      </div>
    </div>
  );
}
