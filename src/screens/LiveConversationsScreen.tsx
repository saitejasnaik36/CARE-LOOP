import React, { useEffect, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { runAIReceptionistTurn } from '../lib/aiClient';
import { QueuePriority } from '../types/hospital';

export const LiveConversationsScreen: React.FC = () => {
  const {
    conversations,
    recoverySessions,
    selectedConversationId,
    setSelectedConversationId,
    searchQuery,
    activeLiveCount,
    pendingInboxCount,
    takeOverConversation,
    sendReceptionistMessage,
    updateConversationNotes,
    performConversationAction,
    disconnectConversation,
    resumeRecoverySession,
    appendLiveAITurn,
    openConversationDetail,
    navigateToPatient,
    setActiveScreen,
  } = useHospital();

  const [prioFilter, setPrioFilter] = useState<'all' | QueuePriority>('all');
  const [replyText, setReplyText] = useState('');
  const [inputMode, setInputMode] = useState<'receptionist' | 'caller-ai'>('caller-ai');
  const [aiBusy, setAiBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const disconnectedSessions = recoverySessions.filter((s) => s.status === 'disconnected');

  const filteredQueue = conversations.filter((c) => {
    const matchesPrio = prioFilter === 'all' || c.queuePriority === prioFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.department.toLowerCase().includes(q) ||
      c.doctor.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q);
    return matchesPrio && matchesSearch;
  });

  const activeConv =
    conversations.find((c) => c.id === selectedConversationId) ?? conversations[0];

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, activeConv?.id]);

  if (!activeConv) {
    return (
      <div className="bg-surface-card border border-outline-subtle rounded-lg p-8 text-center">
        <p className="font-title text-[16px] font-semibold text-dark-navy">
          No live conversations currently active
        </p>
      </div>
    );
  }

  const handleSend = async () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    if (inputMode === 'receptionist' || activeConv.isHumanActive) {
      sendReceptionistMessage(activeConv.id, trimmed);
      setReplyText('');
      return;
    }

    setAiBusy(true);
    setActionFeedback(null);
    setReplyText('');
    try {
      const result = await runAIReceptionistTurn({
        message: trimmed,
        languageHint: 'Auto-detect (English / Hindi / Kannada)',
        scenarioType: 'live-reception',
        contextSummary: `${activeConv.department} with ${activeConv.doctor} (${activeConv.stage}). ${activeConv.summary}`,
        patientName: activeConv.name,
        department: activeConv.department,
      });
      appendLiveAITurn(activeConv.id, trimmed, result);
      setActionFeedback(
        result.emergencyDetected
          ? `RED Safety Escalation triggered (${result.detectedLanguage}).`
          : result.hallucinationBlocked
          ? `Hallucination Guard blocked unverified claim and queued Human Handover.`
          : `AI replied in ${result.detectedLanguage} grounded in ${result.citedSource}.`
      );
    } catch (err) {
      setActionFeedback(
        err instanceof Error ? `AI error: ${err.message}` : 'Unable to reach AI receptionist service.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleAction = (action: 'transfer' | 'flag' | 'resolve', msg: string) => {
    performConversationAction(activeConv.id, action);
    setActionFeedback(msg);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Live AI Conversations
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Monitor real-time voice &amp; chat interactions, inspect extracted patient context, or take over seamlessly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveScreen('simulation-lab')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-primary hover:text-on-primary transition-colors whitespace-nowrap"
          >
            <AppIcon name="science" className="w-4 h-4" />
            <span>Open Simulation Lab</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveScreen('inbox')}
            className="px-4 py-2 rounded-lg bg-surface-card border border-outline text-on-surface font-label text-[14px] font-medium hover:bg-surface-subtle transition-colors whitespace-nowrap"
          >
            Open Receptionist Inbox ({pendingInboxCount})
          </button>
        </div>
      </div>

      {/* AI Context Recovery Engine Strip */}
      {disconnectedSessions.length > 0 && (
        <section className="bg-warning-container/40 border border-warning/40 rounded-lg p-4 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="refresh" className="w-4 h-4 text-on-warning-container shrink-0" />
              <h2 className="font-title text-[14px] font-semibold text-dark-navy">
                AI Context Recovery Engine — {disconnectedSessions.length} Saved Disconnected Session(s)
              </h2>
            </div>
            <span className="font-mono text-[11px] text-on-surface-muted">
              Verified callers resume from exact checkpoint without repeating intake
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {disconnectedSessions.slice(0, 2).map((sess) => (
              <div
                key={sess.id}
                className="p-3 rounded-lg bg-surface-card border border-outline-subtle flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-title text-[13px] font-semibold text-dark-navy truncate">
                      {sess.patientName} ({sess.patientId})
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface font-mono text-[10px] text-on-surface-muted">
                      {sess.language}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted truncate mt-0.5">
                    {sess.department} · {sess.stage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resumeRecoverySession(sess.id);
                    setSelectedConversationId(sess.patientId);
                    setActionFeedback(`Restored context checkpoint ${sess.id} for ${sess.patientName}.`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-dark-navy transition-colors whitespace-nowrap shrink-0"
                >
                  Resume Call
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Responsive 3-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Ongoing Conversations List */}
        <section
          aria-label="Ongoing Conversations"
          className="lg:col-span-4 xl:col-span-3 bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden flex flex-col min-w-0"
        >
          <div className="p-4 border-b border-outline-subtle flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-dark-navy">Active Queue</h2>
              <span className="font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                {activeLiveCount} live
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'red', label: 'Emergency' },
                  { id: 'ai', label: 'AI Active' },
                ] as { id: 'all' | QueuePriority; label: string }[]
              ).map((pill) => {
                const active = prioFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setPrioFilter(pill.id)}
                    className={`px-3 py-1 rounded-full font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-dark-navy text-on-dark-navy'
                        : pill.id === 'red'
                        ? 'bg-critical-container text-on-critical-container'
                        : 'bg-surface text-on-surface'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-outline-subtle">
            {filteredQueue.length === 0 ? (
              <div className="p-4 text-[13px] text-on-surface-muted">
                No active calls match this filter.
              </div>
            ) : (
              filteredQueue.map((item) => {
                const isSelected = activeConv.id === item.id;
                const badgeClass =
                  item.queuePriority === 'red'
                    ? 'bg-critical-container text-on-critical-container'
                    : item.queuePriority === 'yellow'
                    ? 'bg-warning-container text-on-warning-container'
                    : item.badgeVariant === 'success'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-primary-container text-on-primary-container';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedConversationId(item.id);
                      setActionFeedback(null);
                    }}
                    className={`w-full text-left p-4 hover:bg-surface transition-colors flex flex-col gap-1 ${
                      isSelected ? 'bg-primary-container/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-[14px] font-semibold text-dark-navy truncate">
                        {item.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold whitespace-nowrap shrink-0 ${badgeClass}`}
                      >
                        {item.queuePriority === 'red'
                          ? 'RED · Urgent'
                          : item.isHumanActive
                          ? 'Human Active'
                          : item.badgeLabel}
                      </span>
                    </div>
                    <span className="font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                      {item.phone} · {item.startDuration.split(' · ')[1]}
                    </span>
                    <span
                      className={`text-[12px] truncate ${
                        item.queuePriority === 'red'
                          ? 'text-on-critical-container'
                          : 'text-on-surface'
                      }`}
                    >
                      {item.department} · {item.doctor}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* CENTER PANEL: Live Conversation & Transcription */}
        <section
          aria-label="Live Conversation Transcript"
          className="lg:col-span-8 xl:col-span-5 bg-surface-card border border-outline-subtle rounded-lg shadow-sm flex flex-col overflow-hidden min-w-0"
        >
          <header className="p-4 border-b border-outline-subtle flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-container text-on-primary-container shrink-0">
                <AppIcon name="mic" className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-title text-[16px] font-semibold text-dark-navy truncate">
                  {activeConv.name}
                </h2>
                <p className="font-mono text-[12px] text-on-surface-muted tabular-nums truncate">
                  {activeConv.channel}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openConversationDetail(activeConv.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container text-dark-navy hover:bg-primary hover:text-on-primary font-label text-[11px] font-semibold transition-colors whitespace-nowrap"
              >
                <AppIcon name="expand" className="w-3.5 h-3.5" />
                <span>Open Full Page</span>
              </button>
              {!activeConv.disconnected && (
                <button
                  type="button"
                  onClick={() => {
                    const saved = disconnectConversation(activeConv.id);
                    if (saved) {
                      setActionFeedback(`Simulated call drop — context saved under ${saved.id}.`);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-outline text-on-surface-subtle hover:bg-warning-container/50 font-label text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  <AppIcon name="phone_off" className="w-3.5 h-3.5" />
                  <span>Simulate Drop</span>
                </button>
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap shrink-0 ${
                  activeConv.isHumanActive
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <AppIcon
                  name={activeConv.isHumanActive ? 'support_agent' : 'graphic_eq'}
                  className="w-4 h-4"
                />
                <span>{activeConv.isHumanActive ? 'Human Active' : 'AI Processing'}</span>
              </span>
            </div>
          </header>

          {/* Workflow Stage Progress Bar */}
          <div className="px-4 py-3 bg-surface border-b border-outline-subtle flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-[12px] font-semibold text-dark-navy">
                Workflow Stage
              </span>
              <span className="font-label text-[12px] font-semibold text-primary text-right">
                {activeConv.stage}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full ${
                    step <= activeConv.stageStep ? 'bg-primary' : 'bg-outline-subtle'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Live Transcript Feed */}
          <div className="p-4 flex flex-col gap-3 bg-surface/50 min-h-[360px] max-h-[480px] overflow-y-auto">
            {activeConv.messages.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-lg max-w-[90%] ${
                  m.isAI
                    ? 'bg-primary-container/60 border border-primary/20 self-start'
                    : 'bg-surface-card border border-outline-subtle self-end'
                }`}
              >
                <span
                  className={`font-label text-[12px] font-semibold block mb-1 ${
                    m.isAI ? 'text-on-primary-container' : 'text-dark-navy'
                  }`}
                >
                  {m.sender}
                </span>
                <p className="text-[14px] leading-[20px] text-on-surface break-words">{m.text}</p>
                {m.englishSummary && (
                  <div className="mt-2 pt-2 border-t border-primary/15 text-[11.5px] text-on-surface-subtle">
                    <strong className="font-semibold text-dark-navy">English Summary:</strong>{' '}
                    {m.englishSummary}
                  </div>
                )}
                {m.citedSource && (
                  <span className="mt-1 inline-block font-mono text-[10.5px] text-primary">
                    Source: {m.citedSource}
                  </span>
                )}
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>

          {/* Interactive Multilingual Caller Simulator / Receptionist Reply Bar */}
          <footer className="p-3.5 border-t border-outline-subtle bg-surface-card flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-surface p-0.5 border border-outline-subtle">
                <button
                  type="button"
                  onClick={() => setInputMode('caller-ai')}
                  className={`px-2.5 py-1 rounded font-label text-[11px] font-semibold transition-colors ${
                    inputMode === 'caller-ai' && !activeConv.isHumanActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-muted hover:text-dark-navy'
                  }`}
                >
                  Test Multilingual Caller (EN / HI / KN)
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('receptionist')}
                  className={`px-2.5 py-1 rounded font-label text-[11px] font-semibold transition-colors ${
                    inputMode === 'receptionist' || activeConv.isHumanActive
                      ? 'bg-dark-navy text-on-dark-navy'
                      : 'text-on-surface-muted hover:text-dark-navy'
                  }`}
                >
                  Send as Receptionist
                </button>
              </div>
              {inputMode === 'caller-ai' && !activeConv.isHumanActive && (
                <button
                  type="button"
                  onClick={() =>
                    setReplyText('ನಮಸ್ಕಾರ, मुझे Dr. Mehta से कल मिलना है — is fasting required for ECG?')
                  }
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Insert KN/HI/EN Sample
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSend();
                }}
                placeholder={
                  inputMode === 'receptionist' || activeConv.isHumanActive
                    ? 'Type message to send as receptionist...'
                    : 'Type patient message in English, Hindi, or Kannada to test live Gemini AI...'
                }
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-surface border border-outline-subtle text-[14px] text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button
                type="button"
                disabled={aiBusy || !replyText.trim()}
                onClick={() => void handleSend()}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {aiBusy ? 'AI Thinking...' : 'Send'}
              </button>
            </div>
          </footer>
        </section>

        {/* RIGHT PANEL: Extracted Patient Info & Take Over Controls */}
        <section
          aria-label="Extracted Patient Information"
          className="lg:col-span-12 xl:col-span-4 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4 min-w-0"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
                Extracted Patient Context
              </h2>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                Auto-structured by AI Receptionist
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToPatient(activeConv.id)}
              className="font-label text-[12px] font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
            >
              View Patient History
            </button>
          </div>

          {/* Primary Take Over CTA */}
          <button
            type="button"
            onClick={() => {
              takeOverConversation(activeConv.id);
              setActionFeedback('You have taken over this conversation. AI responses are paused.');
            }}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-label text-[14px] font-medium transition-colors ${
              activeConv.isHumanActive
                ? 'bg-dark-navy text-on-dark-navy'
                : 'bg-primary text-on-primary hover:bg-dark-navy'
            }`}
          >
            <AppIcon name="support_agent" className="w-4 h-4" />
            <span>
              {activeConv.isHumanActive ? 'Receptionist Control Active' : 'Take Over Conversation'}
            </span>
          </button>

          {/* Structured Fields */}
          <dl className="grid grid-cols-2 gap-3 bg-surface rounded-lg p-4">
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Patient Name</dt>
              <dd className="font-title text-[14px] font-semibold text-dark-navy mt-0.5">
                {activeConv.name}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Age / Status</dt>
              <dd className="font-title text-[14px] font-semibold text-dark-navy mt-0.5">
                {activeConv.ageStatus}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Contact Number</dt>
              <dd className="font-mono text-[12px] text-dark-navy tabular-nums mt-0.5 whitespace-nowrap">
                {activeConv.phone}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Department</dt>
              <dd className="font-title text-[14px] font-semibold text-dark-navy mt-0.5">
                {activeConv.department}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Preferred Doctor</dt>
              <dd className="font-title text-[14px] font-semibold text-dark-navy mt-0.5">
                {activeConv.doctor}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Preference</dt>
              <dd className="font-title text-[14px] font-semibold text-dark-navy mt-0.5">
                {activeConv.preference}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[12px] text-on-surface-muted">Primary Concern</dt>
              <dd className="text-[14px] text-on-surface mt-0.5">{activeConv.concern}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Appointment Status</dt>
              <dd className="font-label text-[12px] font-semibold text-on-primary-container mt-0.5">
                {activeConv.appointmentStatus}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-on-surface-muted">Escalation Status</dt>
              <dd
                className={`font-label text-[12px] font-semibold mt-0.5 ${
                  activeConv.queuePriority === 'red'
                    ? 'text-critical'
                    : activeConv.queuePriority === 'yellow'
                    ? 'text-on-warning-container'
                    : 'text-on-success-container'
                }`}
              >
                {activeConv.escalationStatus}
              </dd>
            </div>
          </dl>

          {/* Internal Notes */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="internal-notes" className="font-title text-[14px] font-semibold text-dark-navy">
              Internal Staff Notes
            </label>
            <textarea
              id="internal-notes"
              rows={2}
              value={activeConv.staffNotes}
              onChange={(e) => updateConversationNotes(activeConv.id, e.target.value)}
              placeholder="Add administrative handover notes..."
              className="w-full rounded-lg bg-surface border border-outline-subtle text-[14px] text-on-surface p-3 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          {/* Secondary Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleAction('transfer', 'Transferred to Desk 2')}
              className="px-3 py-2 rounded-lg bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
            >
              Transfer
            </button>
            <button
              type="button"
              onClick={() => handleAction('flag', 'Conversation flagged for review')}
              className="px-3 py-2 rounded-lg bg-warning-container text-on-warning-container font-label text-[12px] font-semibold hover:bg-warning/30 transition-colors whitespace-nowrap"
            >
              Flag Case
            </button>
            <button
              type="button"
              onClick={() => handleAction('resolve', 'Marked as Resolved')}
              className="px-3 py-2 rounded-lg bg-success-container text-on-success-container font-label text-[12px] font-semibold hover:bg-success/20 transition-colors whitespace-nowrap"
            >
              Resolve
            </button>
          </div>
          {actionFeedback && (
            <div
              role="status"
              className="px-3 py-2 rounded-lg bg-secondary-container/70 border border-secondary/30 text-[12.5px] text-on-secondary-container font-medium"
            >
              {actionFeedback}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
