import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { runAIReceptionistTurn } from '../lib/aiClient';
import { NavScreenId } from '../types/hospital';

const SCREEN_LABELS: Partial<Record<NavScreenId, string>> = {
  overview: 'Overview',
  'live-conversations': 'Live AI Conversations',
  emergencies: 'Emergency & Escalations',
  inbox: 'Human Receptionist Inbox',
  'call-history': 'Call History',
  patients: 'Patient Management',
};

function parseAgeAndSex(ageSex?: string, ageStatus?: string): { age: string; gender: string } {
  if (ageSex) {
    const parts = ageSex.split('·').map((s) => s.trim());
    const ageNum = parts[0] ? `${parts[0]} years` : 'Not recorded';
    const rawGender = parts[1];
    const gender =
      rawGender === 'F'
        ? 'Female'
        : rawGender === 'M'
        ? 'Male'
        : rawGender || 'Not specified';
    return { age: ageNum, gender };
  }
  if (ageStatus) {
    const first = ageStatus.split('·')[0]?.trim() || 'Not recorded';
    return { age: first.replace('yrs', 'years'), gender: 'Not specified' };
  }
  return { age: 'Not recorded', gender: 'Not specified' };
}

export const ConversationDetailScreen: React.FC = () => {
  const {
    conversations,
    patients,
    appointments,
    callHistory,
    escalations,
    selectedConversationId,
    setSelectedConversationId,
    previousScreen,
    goBackFromConversation,
    takeOverConversation,
    sendReceptionistMessage,
    updateConversationNotes,
    performConversationAction,
    appendLiveAITurn,
    navigateToPatient,
    setActiveScreen,
  } = useHospital();

  const [replyText, setReplyText] = useState('');
  const [replyMode, setReplyMode] = useState<'receptionist' | 'caller-ai'>('receptionist');
  const [aiBusy, setAiBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const conv =
    conversations.find((c) => c.id === selectedConversationId) ?? conversations[0];

  const patientRecord = useMemo(() => {
    if (!conv) return undefined;
    return patients.find(
      (p) =>
        p.id.toLowerCase() === conv.id.toLowerCase() ||
        p.name.toLowerCase() === conv.name.toLowerCase()
    );
  }, [patients, conv]);

  const patientAppointments = useMemo(() => {
    if (!conv) return [];
    return appointments.filter(
      (a) => a.patientName.toLowerCase() === conv.name.toLowerCase()
    );
  }, [appointments, conv]);

  const patientPastCalls = useMemo(() => {
    if (!conv) return [];
    return callHistory.filter(
      (c) => c.patientName.toLowerCase() === conv.name.toLowerCase()
    );
  }, [callHistory, conv]);

  const activeEscalation = useMemo(() => {
    if (!conv) return undefined;
    return escalations.find(
      (e) =>
        e.patientId.toLowerCase() === conv.id.toLowerCase() ||
        e.patientName.toLowerCase() === conv.name.toLowerCase()
    );
  }, [escalations, conv]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conv?.messages.length, conv?.id]);

  if (!conv) {
    return (
      <div className="bg-surface-card border border-outline-subtle rounded-lg p-8 text-center flex flex-col items-center gap-3">
        <p className="font-title text-[16px] font-semibold text-dark-navy">
          No conversation selected
        </p>
        <button
          type="button"
          onClick={goBackFromConversation}
          className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-dark-navy transition-colors"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isNewPatient =
    patientRecord?.type === 'New' ||
    conv.ageStatus.toLowerCase().includes('new');

  const { age, gender } = parseAgeAndSex(patientRecord?.ageSex, conv.ageStatus);

  const backLabel = SCREEN_LABELS[previousScreen] ?? 'Overview';

  const isEmergency = conv.statusFilter === 'emergency' || conv.queuePriority === 'red';

  const handleSend = async () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;

    if (replyMode === 'receptionist' || conv.isHumanActive) {
      if (!conv.isHumanActive) {
        takeOverConversation(conv.id);
      }
      sendReceptionistMessage(conv.id, trimmed);
      setReplyText('');
      setFeedback('Message sent to patient by human receptionist.');
      return;
    }

    setAiBusy(true);
    setFeedback(null);
    setReplyText('');
    try {
      const result = await runAIReceptionistTurn({
        message: trimmed,
        languageHint: 'Auto-detect (English / Hindi / Kannada)',
        scenarioType: 'live-reception',
        contextSummary: `${conv.department} with ${conv.doctor} (${conv.stage}). ${conv.summary}`,
        patientName: conv.name,
        department: conv.department,
      });
      appendLiveAITurn(conv.id, trimmed, result);
      setFeedback(
        result.emergencyDetected
          ? `RED Safety Escalation triggered (${result.detectedLanguage}).`
          : result.hallucinationBlocked
          ? 'Unverified claim blocked — queued for Human Handover.'
          : `AI replied in ${result.detectedLanguage} grounded in ${result.citedSource}.`
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to reach AI receptionist service.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const todayDateLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Top Navigation Bar & Conversation Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={goBackFromConversation}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-card border border-outline-subtle text-dark-navy font-label text-[13px] font-semibold hover:bg-primary-container transition-colors whitespace-nowrap shrink-0"
          >
            <AppIcon name="arrow_left" className="w-4 h-4 text-primary" />
            <span>Back to {backLabel}</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-[22px] leading-[28px] font-bold tracking-[-0.3px] text-dark-navy truncate">
              Conversation Details — {conv.name}
            </h1>
            <p className="font-mono text-[12px] text-on-surface-muted tabular-nums mt-0.5 truncate">
              {conv.id} · Today, {todayDateLabel} · {conv.startDuration}
            </p>
          </div>
        </div>

        {/* Quick Switcher across today's conversations */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0" role="group" aria-label="Switch conversation">
          {conversations.map((item) => {
            const active = item.id === conv.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedConversationId(item.id);
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-card border border-outline-subtle text-on-surface hover:bg-primary-container'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Side Split: Left = Text of the Day (Transcript) | Right = Patient Details & Summarized Previous Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT SIDE (7 cols): Full Conversation Text of the Day */}
        <section
          aria-label="Conversation Text of the Day"
          className="lg:col-span-7 bg-surface-card border border-outline-subtle rounded-lg shadow-sm flex flex-col h-full overflow-hidden min-w-0"
        >
          {/* Transcript Header */}
          <header className="px-5 py-4 border-b border-outline-subtle flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`inline-flex items-center justify-center w-10 h-10 rounded-lg shrink-0 ${
                  isEmergency
                    ? 'bg-critical-container text-on-critical-container'
                    : 'bg-primary-container text-primary'
                }`}
              >
                <AppIcon name="file_text" className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
                  Conversation Transcript — Today
                </h2>
                <p className="font-mono text-[12px] text-on-surface-muted tabular-nums truncate">
                  {conv.channel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap ${
                  isEmergency
                    ? 'bg-critical text-on-critical'
                    : conv.isHumanActive
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <AppIcon
                  name={isEmergency ? 'emergency' : conv.isHumanActive ? 'support_agent' : 'smart_toy'}
                  className="w-3.5 h-3.5"
                />
                <span>
                  {isEmergency
                    ? 'Emergency Escalated'
                    : conv.isHumanActive
                    ? 'Human Receptionist Active'
                    : 'AI Receptionist Active'}
                </span>
              </span>
            </div>
          </header>

          {/* Workflow Stage Bar */}
          <div className="px-5 py-3 bg-primary-container/50 border-b border-outline-subtle flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-label font-semibold text-dark-navy">
                Today&apos;s Interaction Progress ({conv.messages.length} messages)
              </span>
              <span className="font-label font-semibold text-primary">
                Stage {conv.stageStep}/5 · {conv.stage}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full ${
                    step <= conv.stageStep
                      ? isEmergency
                        ? 'bg-critical'
                        : 'bg-primary'
                      : 'bg-outline-subtle'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Full Text Messages of the Day */}
          <div className="p-5 flex-1 flex flex-col gap-4 min-h-[380px] overflow-y-auto bg-surface/50">
            <div className="flex items-center justify-center">
              <span className="text-[11.5px] font-mono text-on-surface-muted bg-surface-card border border-outline-subtle px-3 py-1 rounded-full">
                {todayDateLabel} · Conversation Started {conv.startDuration.split(' · ')[0]}
              </span>
            </div>

            {conv.messages.map((msg) => {
              if (msg.isSystem) {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-xl text-center px-3.5 py-2 rounded-lg bg-primary-container text-dark-navy text-[12px] font-medium"
                  >
                    {msg.text}
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 max-w-[88%] ${
                    msg.isAI ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div className="flex items-center gap-2 text-[11.5px] text-on-surface-muted px-1">
                    <span className="font-label font-semibold text-dark-navy">
                      {msg.sender}
                    </span>
                    {msg.language && (
                      <span className="font-mono text-[11px] text-secondary">
                        · {msg.language}
                      </span>
                    )}
                  </div>
                  <div
                    className={`rounded-xl px-4 py-3 text-[14px] leading-[22px] shadow-xs ${
                      msg.isAI
                        ? 'bg-primary-container border border-primary/20 text-dark-navy'
                        : 'bg-surface-card border border-outline-subtle text-on-surface'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    {msg.englishSummary && (
                      <p className="mt-2 pt-2 border-t border-outline-subtle text-[12px] text-on-surface-muted">
                        <strong className="text-dark-navy">English Summary:</strong> {msg.englishSummary}
                      </p>
                    )}
                    {msg.citedSource && (
                      <p className="mt-1.5 font-mono text-[11px] text-secondary">
                        Source: {msg.citedSource}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={transcriptEndRef} />
          </div>

          {/* Today's Conversation Quick Brief Strip */}
          <div className="px-5 py-3.5 border-t border-outline-subtle bg-primary-container/35 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
            <div className="min-w-0">
              <span className="text-on-surface-muted block">Today&apos;s Summary</span>
              <span className="font-medium text-dark-navy line-clamp-2">{conv.summary}</span>
            </div>
            <div className="min-w-0">
              <span className="text-on-surface-muted block">AI / Desk Status</span>
              <span className="font-semibold text-dark-navy block truncate">{conv.aiStatusText}</span>
              <span className="font-mono text-[11px] text-secondary">
                Lang: {conv.detectedLanguage ?? 'English'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-on-surface-muted block">Escalation Status</span>
              <span
                className={`font-semibold block truncate ${
                  isEmergency ? 'text-critical' : 'text-dark-navy'
                }`}
              >
                {conv.escalationStatus}
              </span>
              <span className="text-[11px] text-on-surface-muted truncate block">
                {conv.appointmentStatus}
              </span>
            </div>
          </div>

          {/* Action Bar + Direct Reply Composer */}
          <div className="p-4 border-t border-outline-subtle bg-surface-card flex flex-col gap-3">
            {feedback && (
              <p className="text-[12.5px] font-medium text-on-secondary-container bg-secondary-container/70 px-3 py-2 rounded-lg">
                {feedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-outline-subtle">
                <button
                  type="button"
                  onClick={() => setReplyMode('receptionist')}
                  className={`px-3 py-1 rounded-md font-label text-[12px] font-semibold transition-colors ${
                    replyMode === 'receptionist'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-muted hover:text-dark-navy'
                  }`}
                >
                  Reply as Receptionist
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMode('caller-ai')}
                  className={`px-3 py-1 rounded-md font-label text-[12px] font-semibold transition-colors ${
                    replyMode === 'caller-ai'
                      ? 'bg-secondary text-on-secondary'
                      : 'text-on-surface-muted hover:text-dark-navy'
                  }`}
                >
                  Simulate Caller Turn (AI)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!conv.isHumanActive && (
                  <button
                    type="button"
                    onClick={() => {
                      takeOverConversation(conv.id);
                      setReplyMode('receptionist');
                      setFeedback('You have taken over this conversation with full context preserved.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-dark-navy transition-colors whitespace-nowrap"
                  >
                    <AppIcon name="support_agent" className="w-3.5 h-3.5" />
                    <span>Take Over</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    performConversationAction(conv.id, 'flag');
                    setFeedback('Escalated to Emergency Triage queue.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-critical-container text-on-critical-container font-label text-[12px] font-semibold hover:bg-critical hover:text-on-critical transition-colors whitespace-nowrap"
                >
                  <AppIcon name="flag" className="w-3.5 h-3.5" />
                  <span>Flag Emergency</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    performConversationAction(conv.id, 'resolve');
                    setFeedback('Conversation marked as resolved.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container font-label text-[12px] font-semibold hover:bg-secondary hover:text-on-secondary transition-colors whitespace-nowrap"
                >
                  <AppIcon name="check_circle" className="w-3.5 h-3.5" />
                  <span>Resolve</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                disabled={aiBusy}
                placeholder={
                  replyMode === 'receptionist'
                    ? 'Type a direct receptionist reply to the patient...'
                    : 'Type a patient statement to test AI Receptionist response...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-surface border border-outline-subtle text-[13.5px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiBusy || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-on-primary font-label text-[13px] font-semibold hover:bg-dark-navy disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <AppIcon name="send" className="w-4 h-4" />
                <span>{aiBusy ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </div>
        </section>

        {/* RIGHT SIDE (5 cols): Patient Details, Condition/Disease, New/Existing Status & Summarized Previous Information */}
        <aside
          aria-label="Patient Details and Previous Summary"
          className="lg:col-span-5 flex flex-col gap-5 h-full min-w-0"
        >
          {/* Section 1: Patient Details & New/Existing Identification */}
          <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex-1 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-4">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-label text-[11.5px] font-semibold uppercase tracking-wide text-on-surface-muted">
                    Patient Details
                  </p>
                  <h2 className="font-headline text-[20px] font-bold text-dark-navy mt-0.5 truncate">
                    {conv.name}
                  </h2>
                </div>

                {/* Explicit New vs Existing Patient Indicator */}
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold shrink-0 whitespace-nowrap ${
                    isNewPatient
                      ? 'bg-secondary-container text-on-secondary-container border border-secondary/30'
                      : 'bg-primary-container text-dark-navy border border-primary/25'
                  }`}
                >
                  <AppIcon
                    name={isNewPatient ? 'user_plus' : 'user_check'}
                    className={`w-4 h-4 ${isNewPatient ? 'text-secondary' : 'text-primary'}`}
                  />
                  <span>{isNewPatient ? 'New Patient' : 'Existing Patient'}</span>
                </span>
              </header>

              {/* Clear Core Patient Facts */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-primary-container/60 rounded-lg p-3">
                  <span className="text-[11.5px] text-on-surface-muted block">Age &amp; Gender</span>
                  <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                    {age} · {gender}
                  </span>
                </div>
                <div className="bg-primary-container/60 rounded-lg p-3">
                  <span className="text-[11.5px] text-on-surface-muted block">Patient Number</span>
                  <span className="font-mono text-[14px] font-semibold text-dark-navy tabular-nums">
                    {conv.id}
                  </span>
                </div>
                <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                  <span className="text-[11.5px] text-on-surface-muted block">Phone Number</span>
                  <span className="font-mono text-[13px] font-medium text-dark-navy tabular-nums">
                    {conv.phone}
                  </span>
                </div>
                <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                  <span className="text-[11.5px] text-on-surface-muted block">Registration Type</span>
                  <span className="font-title text-[13.5px] font-semibold text-dark-navy">
                    {isNewPatient ? 'First-Time Visitor (New)' : 'Returning Patient (Existing)'}
                  </span>
                </div>
              </div>

              {/* Disease / Symptoms / Condition Suffering From */}
              <div
                className={`rounded-lg p-4 border ${
                  isEmergency
                    ? 'bg-critical-container/60 border-critical/40'
                    : 'bg-surface border-outline-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`font-label text-[12px] font-semibold ${
                      isEmergency ? 'text-on-critical-container' : 'text-dark-navy'
                    }`}
                  >
                    Condition / Symptoms Suffering From
                  </span>
                  <span
                    className={`font-label text-[11.5px] font-semibold ${conv.priorityClass}`}
                  >
                    {conv.priorityLabel}
                  </span>
                </div>
                <p className="text-[14px] leading-[21px] text-on-surface font-medium">
                  {conv.concern}
                </p>
                {activeEscalation?.triggerStatement && (
                  <p className="mt-2 pt-2 border-t border-critical/20 font-mono text-[12px] text-on-critical-container">
                    Reported statement: &ldquo;{activeEscalation.triggerStatement}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {/* Clear Current Visit Information */}
            <div className="flex flex-col gap-2.5 pt-3 border-t border-outline-subtle text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Department</span>
                <span className="font-title font-semibold text-dark-navy text-right">
                  {conv.department}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Assigned Doctor</span>
                <span className="font-title font-semibold text-dark-navy text-right">
                  {conv.doctor}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Preferred Timing</span>
                <span className="font-medium text-dark-navy text-right">{conv.preference}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Appointment Status</span>
                <span className="font-medium text-dark-navy text-right">
                  {conv.appointmentStatus}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Last Interaction</span>
                <span className="font-mono text-[12px] text-dark-navy tabular-nums text-right">
                  {patientRecord?.lastInteraction ?? `Today, ${conv.startDuration.split(' · ')[0]}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Current Call Summary</span>
                <span className="text-right text-on-surface max-w-[65%]">{conv.summary}</span>
              </div>
            </div>
          </section>

          {/* Section 2: Summarized Previous Information */}
          <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex-1 flex flex-col justify-between gap-4">
            <header className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-[17px] font-semibold text-dark-navy">
                  Summarized Previous Information
                </h2>
                <p className="text-[12px] text-on-surface-muted mt-0.5">
                  Prior visit history, past calls, and clinical reception notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateToPatient(conv.id)}
                className="font-label text-[12px] font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
              >
                Full Profile
              </button>
            </header>

            {/* Previous Visit Counts */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11px] text-on-surface-muted block">Previous Visits</span>
                <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                  {patientRecord?.previousAppointments ?? (isNewPatient ? '0 Visits' : '1 Visit')}
                </span>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11px] text-on-surface-muted block">Prior AI Calls</span>
                <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                  {patientRecord?.aiConversations ?? '1 Call'}
                </span>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11px] text-on-surface-muted block">Human Desk</span>
                <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                  {patientRecord?.humanInteractions ?? '0'}
                </span>
              </div>
            </div>

            {/* Previous Summary Text */}
            {isNewPatient && patientPastCalls.length === 0 && patientAppointments.length === 0 ? (
              <div className="rounded-lg bg-secondary-container/50 border border-secondary/25 p-3.5 text-[13px] text-on-secondary-container">
                <p className="font-semibold">New Patient Registration</p>
                <p className="mt-1">
                  {patientRecord?.adminNotes ||
                    'This is a new patient with no previous hospital visits on record. Intake details from today are being saved automatically.'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {patientRecord && (
                  <div className="rounded-lg bg-primary-container/50 p-3.5 flex flex-col gap-2 text-[13px]">
                    <div>
                      <span className="font-label text-[11.5px] font-semibold text-dark-navy block">
                        Previous Requests Summary
                      </span>
                      <p className="text-on-surface mt-0.5">{patientRecord.recentRequests}</p>
                    </div>
                    <div className="pt-2 border-t border-primary/15">
                      <span className="font-label text-[11.5px] font-semibold text-dark-navy block">
                        Patient History &amp; Preferences
                      </span>
                      <p className="text-on-surface mt-0.5">{patientRecord.adminNotes}</p>
                    </div>
                  </div>
                )}

                {patientAppointments.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="font-label text-[12px] font-semibold text-on-surface-muted uppercase tracking-wide">
                      Recorded Appointments ({patientAppointments.length})
                    </h3>
                    <div className="flex flex-col gap-2">
                      {patientAppointments.slice(0, 3).map((appt) => (
                        <div
                          key={appt.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-surface border border-outline-subtle text-[12.5px]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-dark-navy truncate">
                              {appt.department} · {appt.doctor}
                            </p>
                            <p className="font-mono text-[11.5px] text-on-surface-muted tabular-nums">
                              {appt.dateTimeLabel} · {appt.source}
                            </p>
                          </div>
                          <span className="font-label text-[11.5px] font-semibold text-primary shrink-0">
                            {appt.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {patientPastCalls.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="font-label text-[12px] font-semibold text-on-surface-muted uppercase tracking-wide">
                      Previous Call Summaries ({patientPastCalls.length})
                    </h3>
                    <div className="flex flex-col gap-2">
                      {patientPastCalls.slice(0, 2).map((call) => (
                        <div
                          key={call.id}
                          className="p-3 rounded-lg bg-surface border border-outline-subtle text-[12.5px] flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11.5px] font-semibold text-dark-navy tabular-nums">
                              {call.id} · {call.dateTime}
                            </span>
                            <span className="font-label text-[11px] font-semibold text-secondary">
                              {call.outcome}
                            </span>
                          </div>
                          <p className="text-on-surface">{call.aiSummary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Editable Staff Notes */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-subtle">
              <label
                htmlFor="conv-detail-staff-notes"
                className="font-label text-[12px] font-semibold text-dark-navy"
              >
                Receptionist Notes (Saved Automatically)
              </label>
              <textarea
                id="conv-detail-staff-notes"
                rows={2}
                value={conv.staffNotes}
                onChange={(e) => updateConversationNotes(conv.id, e.target.value)}
                placeholder="Add handover or clinical desk notes for this patient..."
                className="w-full rounded-lg bg-surface border border-outline-subtle px-3 py-2 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveScreen('appointments')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-outline-subtle text-dark-navy font-label text-[12px] font-semibold hover:bg-primary-container transition-colors"
              >
                <AppIcon name="calendar_month" className="w-3.5 h-3.5 text-primary" />
                <span>Manage Appointments</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('live-conversations')}
                className="font-label text-[12px] font-semibold text-primary hover:underline"
              >
                Open Live Queue
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
