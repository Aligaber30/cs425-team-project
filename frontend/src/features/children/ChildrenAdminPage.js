'use client';

import { useMemo, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { friendlyError } from '@/features/attendance/format';
import styles from '@/features/attendance/attendance.module.css';
import ChildForm from './ChildForm';
import ChildQrDialog from './ChildQrDialog';

// Admin: every child in the nursery (children-service). Add, edit and delete children,
// filter by classroom, and print each child's QR card for the teacher to scan.
export default function ChildrenAdminPage() {
  const { data, loading, error, reload } = useFetch('children', '/children');
  // Parent accounts, for the "Parent" list in the form and the Parent column.
  const parentsFetch = useFetch('users', '/users?role=parent');

  const [search, setSearch] = useState('');
  const [classroom, setClassroom] = useState('all');
  const [editing, setEditing] = useState(null); // null = closed, 'new' or a child
  const [confirmId, setConfirmId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rowError, setRowError] = useState({});
  const [qrChild, setQrChild] = useState(null);
  const [notice, setNotice] = useState('');

  const children = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const parents = Array.isArray(parentsFetch.data) ? parentsFetch.data : [];
  const parentName = useMemo(() => new Map(parents.map((p) => [p.id, p.name])), [parents]);
  const classrooms = useMemo(() => [...new Set(children.map((c) => c.classroom))].sort(), [children]);

  const shown = children.filter((c) => {
    if (classroom !== 'all' && c.classroom !== classroom) return false;
    const q = search.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  });

  async function save(body) {
    try {
      if (editing === 'new') {
        await apiFetch('children', '/children', { method: 'POST', body: JSON.stringify(body) });
        setNotice(`${body.name} was added.`);
      } else {
        await apiFetch('children', `/children/${editing._id}`, { method: 'PATCH', body: JSON.stringify(body) });
        setNotice(`${body.name} was updated.`);
      }
    } catch (err) {
      throw new Error(friendlyError(err, 'children-service'));
    }
    setEditing(null);
    reload();
  }

  async function remove(child) {
    setBusyId(child._id);
    setRowError((e) => ({ ...e, [child._id]: '' }));
    try {
      await apiFetch('children', `/children/${child._id}`, { method: 'DELETE' });
      setNotice(`${child.name} was deleted.`);
      setConfirmId('');
      reload();
    } catch (err) {
      setRowError((e) => ({ ...e, [child._id]: friendlyError(err, 'children-service') }));
    } finally {
      setBusyId('');
    }
  }

  const openForm = (value) => {
    setNotice('');
    setEditing(value);
  };

  return (
    <>
      <PageHeader title="Children" subtitle="Everyone enrolled at the nursery">
        <button type="button" className="button button-primary button-small" onClick={() => openForm('new')}>
          Add child
        </button>
      </PageHeader>

      <div className="stat-tiles">
        <StatTile value={children.length} label="Children" />
        <StatTile value={classrooms.length} label="Classrooms" />
        <StatTile value={parents.length} label="Parent accounts" />
      </div>

      {notice ? (
        <p className="form-success-box" role="status">
          {notice}
        </p>
      ) : null}

      {editing ? (
        <Panel title={editing === 'new' ? 'Add a child' : `Edit ${editing.name}`}>
          <ChildForm
            key={editing === 'new' ? 'new' : editing._id}
            child={editing === 'new' ? null : editing}
            parents={parents}
            parentsError={parentsFetch.error}
            classrooms={classrooms}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        </Panel>
      ) : null}

      <Panel tone="plain">
        <div className={styles.toolbar}>
          <input
            className="field field-small"
            type="search"
            aria-label="Search by name or code"
            placeholder="Search name or code"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {classrooms.length > 1 ? (
          <div className="filter-chips" role="group" aria-label="Filter by classroom">
            {['all', ...classrooms].map((c) => (
              <button key={c} type="button" className="day-chip" aria-pressed={classroom === c} onClick={() => setClassroom(c)}>
                {c === 'all' ? 'All classes' : c}
              </button>
            ))}
          </div>
        ) : null}

        <AsyncView
          loading={loading}
          error={error ? friendlyError({ message: error }, 'children-service') : ''}
          onRetry={reload}
          isEmpty={shown.length === 0}
          emptyTitle={children.length === 0 ? 'No children yet' : 'No child matches'}
          emptyText={children.length === 0 ? 'Add the first child to give them a QR card.' : 'Try another name, code or classroom.'}
          emptyAction={
            children.length === 0 ? (
              <button type="button" className="button button-primary button-small" onClick={() => openForm('new')}>
                Add child
              </button>
            ) : null
          }
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Age</th>
                  <th>Class</th>
                  <th>Parent</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c._id}>
                    <td>{c.name}</td>
                    <td>
                      <span className={`pill ${styles.nowrap}`}>{c.code}</span>
                    </td>
                    <td>{c.age}</td>
                    <td>{c.classroom}</td>
                    <td>{parentName.get(c.parentId) || <span title={c.parentId}>Unknown parent</span>}</td>
                    <td>
                      <div className={`row-actions ${styles.nowrap}`}>
                        <button type="button" className="button button-secondary button-small" onClick={() => setQrChild(c)}>
                          QR card
                        </button>
                        <button type="button" className="button button-secondary button-small" onClick={() => openForm(c)}>
                          Edit
                        </button>
                        {confirmId === c._id ? (
                          <>
                            <button type="button" className="button button-primary button-small" disabled={busyId === c._id} onClick={() => remove(c)}>
                              Yes, delete
                            </button>
                            <button type="button" className="button button-secondary button-small" onClick={() => setConfirmId('')}>
                              Keep
                            </button>
                          </>
                        ) : (
                          <button type="button" className="button button-secondary button-small" onClick={() => setConfirmId(c._id)}>
                            Delete
                          </button>
                        )}
                      </div>
                      {rowError[c._id] ? <p className="form-error">{rowError[c._id]}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>

      {qrChild ? <ChildQrDialog child={qrChild} onClose={() => setQrChild(null)} /> : null}
    </>
  );
}
