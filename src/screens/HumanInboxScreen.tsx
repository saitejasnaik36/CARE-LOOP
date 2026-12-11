import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { InboxState } from '../types/hospital';

export const HumanInboxScreen: React.FC = () => {
  const {
    inboxTasks,
    searchQuery,
    acceptInboxTask,
    resolveInboxTask,
    addInboxNote,
    navigateToConversation,
  } = useHospital();

  const [activeTab, setActiveTab] = useState<InboxState>('Pending');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [callbackFeedbackId, setCallbackFeedbackId] = useState<string | null>(null);

  const countByState = (state: InboxState) =>
    inboxTasks.filter((t) => t.state === state).length;

  const filteredTasks = inboxTasks.filter((t) => {
    const matchesState = t.state === activeTab;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.patientName.toLowerCase().includes(q) ||
      t.patientId.toLowerCase().includes(q) ||
      t.reason.toLowerCase().includes(q) ||
      (t.assignedTo && t.assignedTo.toLowerCase().includes(q));
    return matchesState && matchesSearch;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Human Receptionist Inbox
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Centralized queue for AI-transferred requests with full conversation context preserved.
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(['Pending', 'Assigned', 'Completed'] as InboxState[]).map((state) => {
            const active = activeTab === state;
            return (
              <button
                key={state}
                type="button"
                onClick={() => setActiveTab(state)}
                className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-dark-navy text-on-dark-navy'
                    : 'bg-surface-card border border-outline-subtle text-on-surface hover:bg-surface-subtle'
                }`}
              >
                {state} ({countByState(state)})
              </button>
            );
          })}
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="bg-surface-card border border-outline-subtle rounded-lg p-8 text-center">
          <p className="font-title text-[16px] font-semibold text-dark-navy">
            No {activeTab.toLowerCase()} requests
          </p>
          <p className="text-[13px] text-on-surface-muted mt-1">
            All matching tasks in this queue have been processed.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTasks.map((task) => {
            const badgeStyle =
              task.priorityVariant === 'warning'
                ? 'bg-warning-container text-on-warning-container'
                : task.priorityVariant === 'success'
                ? 'bg-success-container text-on-success-container'
                : 'bg-primary-container text-on-primary-container';

            return (
              <article
                key={task.id}
                className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <header className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-title text-[16px] font-semibold text-dark-navy">
                        {task.patientName} · {task.patientId}
                      </h2>
                      <p className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                        {task.meta}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap ${badgeStyle}`}
                    >
                      {task.priorityBadge}
                    </span>
                  </header>

                  <p className="text-[14px] text-on-surface">{task.reason}</p>

                  {task.aiSummary && (
                    <p className="text-[12px] text-on-surface-muted bg-surface p-3 rounded">
                      {task.aiSummary}
                    </p>
                  )}

                  {task.notes && (
                    <p className="text-[12px] text-on-primary-container bg-primary-container/50 p-3 rounded">
                      Staff Note: {task.notes}
                    </p>
                  )}

                  {callbackFeedbackId === task.id && (
                    <p className="text-[12px] text-on-success-container font-medium">
                      Outbound callback initiated via Desk 2 SIP line.
                    </p>
                  )}

                  {editingNoteId === task.id && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add receptionist note..."
                        className="flex-1 px-3 py-1.5 rounded bg-surface border border-outline-subtle text-[13px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addInboxNote(task.id, noteDraft);
                          setEditingNoteId(null);
                          setNoteDraft('');
                        }}
                        className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-[12px] font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>

                {task.state !== 'Completed' && (
                  <footer className="flex flex-wrap gap-2 pt-3 border-t border-outline-subtle">
                    {task.state === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => acceptInboxTask(task.id)}
                        className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-dark-navy transition-colors"
                      >
                        Accept Request
                      </button>
                    )}

                    {task.state === 'Assigned' && (
                      <button
                        type="button"
                        onClick={() => resolveInboxTask(task.id)}
                        className="px-3 py-1.5 rounded bg-success-container text-on-success-container font-label text-[12px] font-semibold hover:bg-success/20 transition-colors"
                      >
                        Mark Resolved
                      </button>
                    )}

                    {task.hasLiveCall && (
                      <button
                        type="button"
                        onClick={() => navigateToConversation(task.patientId)}
                        className="px-3 py-1.5 rounded bg-surface-card border border-outline font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors"
                      >
                        Take Over Live Call
                      </button>
                    )}

                    {task.state === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setCallbackFeedbackId(task.id)}
                          className="px-3 py-1.5 rounded bg-surface-card border border-outline font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors"
                        >
                          Call Back
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(editingNoteId === task.id ? null : task.id);
                            setNoteDraft(task.notes ?? '');
                          }}
                          className="px-3 py-1.5 rounded bg-surface-card border border-outline font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors"
                        >
                          Add Note
                        </button>
                      </>
                    )}
                  </footer>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
