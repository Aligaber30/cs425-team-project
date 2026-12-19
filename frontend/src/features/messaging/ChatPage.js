'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import { EmptyState } from '@/components/ui/States';
import { apiFetch } from '@/lib/api';
import { getSession } from '@/lib/auth';
import { addOnce, dayLabel, formatWhen, friendlyError, MESSAGE_MAX_LENGTH } from './format';
import { useChatSocket } from './useChatSocket';
import styles from './chat.module.css';

const TEXT = {
  parent: {
    subtitle: "Talk with the teachers of your child's class. New messages appear at once.",
    emptyTitle: 'No children yet',
    emptyText: 'When the nursery adds your child, their conversation with the class teachers appears here.',
    pick: 'Choose a child to read and write messages.',
    other: 'the teachers',
  },
  teacher: {
    subtitle: 'Messages with the parents of your class. New messages appear at once.',
    emptyTitle: 'No children in your class yet',
    emptyText: 'When an admin adds children to your class, their parents can write to you here.',
    pick: "Choose a child to read and write to their parent.",
    other: 'the parent',
  },
};

// Parent and teacher chat (CSR): everything here depends on who is logged in and changes live.
// Loading and sending use the normal HTTP routes; new messages arrive over the live socket.
export default function ChatPage({ role }) {
  const text = TEXT[role];
  const [me] = useState(() => getSession());
  const [threads, setThreads] = useState({ rows: [], loading: true, error: '' });
  const [selectedId, setSelectedId] = useState('');
  const [conv, setConv] = useState(null); // { childId, childName, classroom, messages, hasMore, loading, error }
  // The socket handlers run outside React's render, so they read the latest values from refs.
  const selectedRef = useRef('');
  const rowsRef = useRef([]);
  useEffect(() => {
    rowsRef.current = threads.rows;
  }, [threads.rows]);

  const loadThreads = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setThreads((t) => ({ ...t, loading: true, error: '' }));
    try {
      const rows = await apiFetch('messaging', '/messages/threads');
      setThreads({ rows: Array.isArray(rows) ? rows : [], loading: false, error: '' });
    } catch (err) {
      // A quiet refresh keeps the list on screen; only the first load shows the error.
      setThreads((t) => (quiet && t.rows.length ? t : { rows: [], loading: false, error: friendlyError(err) }));
    }
  }, []);

  const markRead = useCallback(async (childId) => {
    setThreads((t) => ({ ...t, rows: t.rows.map((r) => (r.childId === childId ? { ...r, unread: 0 } : r)) }));
    await apiFetch('messaging', `/messages/child/${childId}/read`, { method: 'PATCH' }).catch(() => {});
  }, []);

  const openConversation = useCallback(
    async (childId) => {
      selectedRef.current = childId;
      setSelectedId(childId);
      setConv({ childId, messages: [], hasMore: false, loading: true, error: '' });
      try {
        const page = await apiFetch('messaging', `/messages/child/${childId}`);
        if (selectedRef.current !== childId) return; // another child was chosen meanwhile
        setConv({ ...page, loading: false, error: '' });
        markRead(childId);
      } catch (err) {
        if (selectedRef.current === childId) setConv({ childId, messages: [], hasMore: false, loading: false, error: friendlyError(err) });
      }
    },
    [markRead],
  );

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  // With only one child the conversation opens by itself, once: "All conversations" must still go back to the list.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || threads.rows.length !== 1) return;
    autoOpened.current = true;
    openConversation(threads.rows[0].childId);
  }, [threads.rows, openConversation]);

  // ---- live updates ----
  const onMessage = useCallback(
    ({ childId, message }) => {
      const mine = message.senderId === me?.userId;
      const watching = childId === selectedRef.current && document.visibilityState === 'visible';
      const known = rowsRef.current.some((r) => r.childId === childId);
      setThreads((t) => ({
        ...t,
        rows: t.rows
          .map((r) => {
            if (r.childId !== childId) return r;
            return {
              ...r,
              lastMessageAt: message.createdAt,
              lastMessageText: message.text.slice(0, 80),
              lastSenderName: message.senderName,
              unread: mine || watching ? r.unread : r.unread + 1,
            };
          })
          .sort((a, b) => Date.parse(b.lastMessageAt || 0) - Date.parse(a.lastMessageAt || 0)),
      }));
      if (!known) loadThreads({ quiet: true });
      if (childId === selectedRef.current) {
        setConv((c) => (c && c.childId === childId ? { ...c, messages: addOnce(c.messages, message) } : c));
        if (!mine && watching) markRead(childId);
      }
    },
    [me, loadThreads, markRead],
  );

  const onRead = useCallback(
    ({ childId, by }) => {
      // I read it in another tab: clear the badge here too.
      if (by === role) setThreads((t) => ({ ...t, rows: t.rows.map((r) => (r.childId === childId ? { ...r, unread: 0 } : r)) }));
    },
    [role],
  );

  const onReconnect = useCallback(() => {
    loadThreads({ quiet: true });
    if (selectedRef.current) openConversation(selectedRef.current);
  }, [loadThreads, openConversation]);

  const { status, problem } = useChatSocket({ onMessage, onRead, onReconnect });

  // Coming back to the tab with the conversation open counts as reading it.
  useEffect(() => {
    const onVisible = () => {
      const open = rowsRef.current.find((r) => r.childId === selectedRef.current);
      if (document.visibilityState === 'visible' && open?.unread) markRead(open.childId);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  const totalUnread = threads.rows.reduce((sum, r) => sum + (r.unread || 0), 0);

  return (
    <>
      <PageHeader title="Messages" subtitle={text.subtitle}>
        <span className={`pill ${status === 'live' ? 'green' : 'pink'}`} role="status">
          {status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
        </span>
      </PageHeader>
      {problem ? <p className="form-error-box">{problem}</p> : null}

      <AsyncView
        loading={threads.loading}
        error={threads.error}
        onRetry={() => loadThreads()}
        isEmpty={threads.rows.length === 0}
        emptyTitle={text.emptyTitle}
        emptyText={text.emptyText}
      >
        <div className={styles.layout} data-open={selectedId ? 'conversation' : 'list'}>
          <Panel title={totalUnread ? `Conversations (${totalUnread} new)` : 'Conversations'}>
            <ThreadList rows={threads.rows} selectedId={selectedId} onOpen={openConversation} />
          </Panel>
          <div className={styles.conversationColumn}>
            {conv ? (
              <Conversation
                conv={conv}
                setConv={setConv}
                me={me}
                other={text.other}
                onBack={() => {
                  selectedRef.current = '';
                  setSelectedId('');
                  setConv(null);
                }}
                onSent={(message) =>
                  onMessage({ childId: conv.childId, message }) // same path as a message from the socket
                }
                onRetry={() => openConversation(conv.childId)}
              />
            ) : (
              <Panel>
                <EmptyState title="No conversation open" text={text.pick} />
              </Panel>
            )}
          </div>
        </div>
      </AsyncView>
    </>
  );
}

function ThreadList({ rows, selectedId, onOpen }) {
  return (
    <ul className={styles.threads}>
      {rows.map((r) => (
        <li key={r.childId}>
          <button
            type="button"
            className={styles.thread}
            aria-current={r.childId === selectedId ? 'true' : undefined}
            onClick={() => onOpen(r.childId)}
          >
            <span className={styles.threadTop}>
              <strong>{r.childName}</strong>
              {r.unread ? (
                <span className="pill pink" aria-label={`${r.unread} new messages`}>
                  {r.unread}
                </span>
              ) : null}
            </span>
            <span className={styles.threadPreview}>
              {r.lastMessageAt ? `${r.lastSenderName}: ${r.lastMessageText}` : 'No messages yet'}
            </span>
            <span className={styles.threadMeta}>
              {r.classroom}
              {r.lastMessageAt ? ` · ${formatWhen(r.lastMessageAt)}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Conversation({ conv, setConv, me, other, onBack, onSent, onRetry }) {
  const scroller = useRef(null);
  const keepFromBottom = useRef(null); // set while older messages load, so the view does not jump
  const [olderError, setOlderError] = useState('');

  // New messages: stay at the bottom. Older messages: keep what was on screen in place.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    if (keepFromBottom.current !== null) {
      box.scrollTop = box.scrollHeight - keepFromBottom.current;
      keepFromBottom.current = null;
    } else {
      box.scrollTop = box.scrollHeight;
    }
  }, [conv.messages]);

  const loadOlder = async () => {
    const first = conv.messages[0];
    if (!first) return;
    setOlderError('');
    try {
      const page = await apiFetch('messaging', `/messages/child/${conv.childId}?before=${encodeURIComponent(first.createdAt)}`);
      keepFromBottom.current = scroller.current ? scroller.current.scrollHeight - scroller.current.scrollTop : null;
      setConv((c) => (c.childId === conv.childId ? { ...c, messages: [...page.messages, ...c.messages], hasMore: page.hasMore } : c));
    } catch (err) {
      setOlderError(friendlyError(err));
    }
  };

  return (
    <Panel
      title={conv.childName ? `${conv.childName} · ${conv.classroom}` : 'Conversation'}
      actions={
        <button type="button" className={`button button-secondary button-small ${styles.back}`} onClick={onBack}>
          All conversations
        </button>
      }
    >
      <AsyncView loading={conv.loading} error={conv.error} onRetry={onRetry}>
        <div ref={scroller} className={styles.messages} role="log" aria-live="polite" aria-label="Messages">
          {conv.hasMore ? (
            <div className={styles.older}>
              <button type="button" className="button button-secondary button-small" onClick={loadOlder}>
                Load older messages
              </button>
              {olderError ? <p className="form-error">{olderError}</p> : null}
            </div>
          ) : null}
          {conv.messages.length === 0 ? (
            <p className={styles.firstHint}>No messages yet. Write the first one to {other}.</p>
          ) : (
            conv.messages.map((m, i) => {
              const prev = conv.messages[i - 1];
              const newDay = !prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt);
              const mine = m.senderId === me?.userId;
              return (
                <div key={m._id} className={styles.row}>
                  {newDay ? <p className={styles.day}>{dayLabel(m.createdAt)}</p> : null}
                  <div className={`${styles.bubble} ${mine ? styles.mine : ''}`} data-role={m.senderRole}>
                    {mine ? null : <span className={styles.sender}>{m.senderName}</span>}
                    <p className={styles.text}>{m.text}</p>
                    <time className={styles.time} dateTime={m.createdAt}>
                      {formatWhen(m.createdAt)}
                    </time>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <Composer childId={conv.childId} onSent={onSent} />
      </AsyncView>
    </Panel>
  );
}

function Composer({ childId, onSent }) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const left = MESSAGE_MAX_LENGTH - draft.length;

  const send = async (e) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      const message = await apiFetch('messaging', `/messages/child/${childId}`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setDraft('');
      onSent(message);
    } catch (err) {
      setError(friendlyError(err)); // the draft stays, so nothing is lost
    } finally {
      setSending(false);
    }
  };

  return (
    <form className={styles.composer} onSubmit={send}>
      {error ? <p className="form-error-box">{error}</p> : null}
      <label htmlFor={`msg-${childId}`} className={styles.srOnly}>
        Your message
      </label>
      <textarea
        id={`msg-${childId}`}
        className="field"
        rows={2}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder="Write a message…  (Enter sends, Shift+Enter starts a new line)"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) send(e);
        }}
      />
      <div className={styles.composerFoot}>
        <span className={styles.counter} aria-live="polite">
          {left < 100 ? `${left} characters left` : ''}
        </span>
        <button type="submit" className="button button-primary button-small" disabled={sending || !draft.trim()}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </div>
    </form>
  );
}
