import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { ConversationStatusFilter, LiveConversation } from '../types/hospital';

export const OverviewScreen: React.FC = () => {
  const {
    conversations,
    activities,
    searchQuery,
    totalCallsToday,
    activeLiveCount,
    appointmentsBookedToday,
    pendingRequestsCount,
    pendingInboxCount,
    humanEscalationsCount,
    activeEmergencyCount,
    openConversationDetail,
    setActiveScreen,
  } = useHospital();

  const [statusFilter, setStatusFilter] = useState<ConversationStatusFilter>('all');
  const openMonitorCount = conversations.filter((c) => !c.isResolved).length;
  const generalEnquiryCount = 99;
  const followUpCount = 38;
  const humanAssistCount = 19;
  const urgentCount = 14;
  const classifiedTotal =
    appointmentsBookedToday +
    generalEnquiryCount +
    followUpCount +
    humanAssistCount +
    urgentCount +
    activeEmergencyCount;

  const filteredConversations = conversations.filter((conv) => {
    const matchesStatus = statusFilter === 'all' || conv.statusFilter === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      conv.name.toLowerCase().includes(q) ||
      conv.id.toLowerCase().includes(q) ||
      conv.department.toLowerCase().includes(q) ||
      conv.doctor.toLowerCase().includes(q) ||
      conv.concern.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const badgeStyle = (variant: LiveConversation['badgeVariant']) => {
    switch (variant) {
      case 'critical':
        return 'bg-critical-container text-on-critical-container';
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      case 'success':
        return 'bg-success-container text-on-success-container';
      default:
        return 'bg-primary-container text-on-primary-container';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Heading & Quick Actions */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Hospital Operations Overview
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Real-time monitoring of AI receptionist calls, patient triage classifications, and department demand.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveScreen('emergencies')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-critical text-on-critical font-label text-[14px] font-medium hover:bg-on-critical-container transition-colors whitespace-nowrap shrink-0"
          >
            <AppIcon name="warning" className="w-4 h-4" />
            <span>Review {activeEmergencyCount} Emergencies</span>
          </button>
        </div>
      </section>

      {/* 6 KPI Cards */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch"
      >
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0">
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-surface-muted">
              Total Calls Today
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-primary-container text-on-primary-container shrink-0">
              <AppIcon name="call" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {totalCallsToday}
            </p>
            <p className="text-[12px] text-on-success-container mt-1">+12% vs yesterday</p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0">
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-surface-muted">
              Active AI Conversations
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-secondary-container text-on-secondary-container shrink-0">
              <AppIcon name="smart_toy" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {activeLiveCount}
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1">
              {openMonitorCount} active in live monitor
            </p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0">
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-surface-muted">
              Appointments Booked
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-success-container text-on-success-container shrink-0">
              <AppIcon name="event_available" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {appointmentsBookedToday}
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1">89% completed by AI</p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0">
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-surface-muted">
              Pending Requests
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-info-container text-on-info-container shrink-0">
              <AppIcon name="pending_actions" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {pendingRequestsCount}
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1">Awaiting slot confirmation</p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0">
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-surface-muted">
              Human Escalations
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-warning-container text-on-warning-container shrink-0">
              <AppIcon name="support_agent" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {humanEscalationsCount}
            </p>
            <p className="text-[12px] text-on-warning-container mt-1">
              {pendingInboxCount} pending in receptionist inbox
            </p>
          </div>
        </article>

        <article
          onClick={() => setActiveScreen('emergencies')}
          className="bg-surface-card border border-critical rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 min-w-0 cursor-pointer hover:bg-critical-container/20 transition-colors"
        >
          <header className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] leading-snug font-semibold text-on-critical-container">
              Emergency Flagged
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-critical text-on-critical shrink-0">
              <AppIcon name="emergency" className="w-4 h-4" />
            </span>
          </header>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-critical tabular-nums">
              {activeEmergencyCount}
            </p>
            <p className="text-[12px] text-on-critical-container mt-1">Immediate triage active</p>
          </div>
        </article>
      </section>

      {/* Main Grid: Live Conversation Monitor + Request Classification */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Section A: Live Conversation Monitor */}
        <section className="xl:col-span-8 flex flex-col gap-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
                Live Conversation Monitor
              </h2>
              <p className="text-[12px] text-on-surface-muted">
                Active AI receptionist voice and chat sessions with live workflow stages.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter active conversations">
              {(
                [
                  { id: 'all', label: `All (${conversations.length})` },
                  { id: 'ai', label: 'AI Handling' },
                  { id: 'handover', label: 'Handover' },
                  { id: 'emergency', label: 'Emergency' },
                ] as { id: ConversationStatusFilter; label: string }[]
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-dark-navy text-on-dark-navy'
                        : tab.id === 'emergency'
                        ? 'bg-surface-card border border-outline-subtle text-on-critical-container hover:bg-critical-container'
                        : 'bg-surface-card border border-outline-subtle text-on-surface hover:bg-surface-subtle'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredConversations.length === 0 ? (
            <div className="bg-surface-card border border-outline-subtle rounded-lg p-8 text-center">
              <p className="font-title text-[15px] font-semibold text-dark-navy">
                No conversations match your filter
              </p>
              <p className="text-[13px] text-on-surface-muted mt-1">
                Adjust the status filter or clear your search query to view active sessions.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {filteredConversations.map((conv) => {
                const isEmergency = conv.statusFilter === 'emergency';
                return (
                  <article
                    key={conv.id}
                    onClick={() => openConversationDetail(conv.id)}
                    className={`bg-surface-card border rounded-lg p-5 shadow-sm flex flex-col justify-between gap-4 min-w-0 cursor-pointer hover:border-primary/60 transition-colors ${
                      isEmergency ? 'border-critical' : 'border-outline-subtle'
                    }`}
                  >
                    <div className="flex flex-col gap-3">
                      <header className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-title text-[16px] font-semibold text-dark-navy leading-snug">
                            {conv.name}
                          </h3>
                          <p className="font-mono text-[12px] text-on-surface-muted tabular-nums mt-0.5 whitespace-nowrap">
                            {conv.id} · {conv.phone}
                          </p>
                        </div>
                        <span
                          role="status"
                          className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-[11.5px] font-semibold shrink-0 whitespace-nowrap ${badgeStyle(
                            conv.badgeVariant
                          )}`}
                        >
                          {conv.badgeLabel}
                        </span>
                      </header>

                      <div className="grid grid-cols-2 gap-2 text-[12px] bg-primary-container/60 rounded-lg p-3">
                        <div className="min-w-0">
                          <span className="text-on-surface-muted block">Start / Duration</span>
                          <span className="font-mono text-[12px] text-dark-navy tabular-nums whitespace-nowrap">
                            {conv.startDuration}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-on-surface-muted block">AI Status</span>
                          <span
                            className={`font-label text-[12px] font-semibold block truncate ${
                              isEmergency
                                ? 'text-on-critical-container'
                                : conv.badgeVariant === 'warning'
                                ? 'text-on-warning-container'
                                : conv.badgeVariant === 'success'
                                ? 'text-on-secondary-container'
                                : 'text-on-primary-container'
                            }`}
                          >
                            {conv.aiStatusText}
                          </span>
                        </div>
                      </div>

                      <p className="text-[14px] leading-[20px] text-on-surface">{conv.summary}</p>
                    </div>

                    <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-subtle">
                      <span
                        className={`text-[12px] ${
                          isEmergency ? 'text-on-critical-container font-medium' : 'text-on-surface-muted'
                        }`}
                      >
                        Stage: {conv.stage}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openConversationDetail(conv.id);
                        }}
                        className={`inline-flex items-center justify-center px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isEmergency
                            ? 'bg-critical text-on-critical hover:bg-on-critical-container'
                            : 'bg-primary text-on-primary hover:bg-dark-navy'
                        }`}
                      >
                        View Conversation
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section B: Patient Request Classification */}
        <section className="xl:col-span-4 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4 min-w-0">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
              Patient Request Classification
            </h2>
            <p className="text-[12px] text-on-surface-muted mt-1">
              Automated AI intent categorization across today&apos;s {classifiedTotal} interactions.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {[
              {
                label: 'Appointment Booking',
                sub: 'New & rescheduled visits',
                count: appointmentsBookedToday,
                dot: 'bg-primary',
                bg: 'bg-surface',
                text: 'text-dark-navy',
                subText: 'text-on-surface-muted',
              },
              {
                label: 'General Enquiry',
                sub: 'Timings, doctors & facilities',
                count: generalEnquiryCount,
                dot: 'bg-secondary',
                bg: 'bg-surface',
                text: 'text-dark-navy',
                subText: 'text-on-surface-muted',
              },
              {
                label: 'Follow-up Requests',
                sub: 'Existing appointment status',
                count: followUpCount,
                dot: 'bg-info',
                bg: 'bg-surface',
                text: 'text-dark-navy',
                subText: 'text-on-surface-muted',
              },
              {
                label: 'Human Assistance Required',
                sub: 'Requested live receptionist',
                count: humanAssistCount,
                dot: 'bg-warning',
                bg: 'bg-surface',
                text: 'text-dark-navy',
                subText: 'text-on-surface-muted',
              },
              {
                label: 'Urgent Attention',
                sub: 'Concerning symptoms reported',
                count: urgentCount,
                dot: 'bg-urgent',
                bg: 'bg-urgent-container/70',
                text: 'text-on-urgent-container',
                subText: 'text-on-urgent-container',
              },
              {
                label: 'Emergency Escalation',
                sub: 'Immediate clinical intervention',
                count: activeEmergencyCount,
                dot: 'bg-critical',
                bg: 'bg-critical-container',
                text: 'text-on-critical-container',
                subText: 'text-on-critical-container',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center justify-between gap-3 p-3 rounded-lg ${item.bg}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full ${item.dot} shrink-0`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className={`font-title text-[14px] font-semibold ${item.text}`}>
                      {item.label}
                    </p>
                    <p className={`text-[12px] ${item.subText}`}>{item.sub}</p>
                  </div>
                </div>
                <span className={`font-title text-[16px] font-semibold ${item.text} tabular-nums shrink-0`}>
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Activities */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
              Recent Activities
            </h2>
            <p className="text-[12px] text-on-surface-muted mt-1">
              Live operational feed across AI and human receptionist desks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveScreen('department-enquiries')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-outline-subtle text-dark-navy font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <AppIcon name="assessment" className="w-3.5 h-3.5 text-primary" />
            <span>Department Enquiries</span>
          </button>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.slice(0, 6).map((act) => {
            const iconBg =
              act.variant === 'critical'
                ? 'bg-critical-container text-on-critical-container'
                : act.variant === 'success'
                ? 'bg-success-container text-on-success-container'
                : act.variant === 'warning'
                ? 'bg-warning-container text-on-warning-container'
                : act.variant === 'secondary'
                ? 'bg-secondary-container text-on-secondary-container'
                : act.variant === 'subtle'
                ? 'bg-surface-subtle text-on-surface-subtle'
                : 'bg-primary-container text-on-primary-container';

            return (
              <li
                key={act.id}
                className="flex items-start gap-3 p-3 rounded-lg bg-surface/60 border border-outline-subtle/60"
              >
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}
                >
                  <AppIcon name={act.icon} className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-title text-[14px] font-semibold text-dark-navy leading-snug">
                    {act.title}
                  </p>
                  <p className="text-[12px] text-on-surface-muted mt-0.5">{act.description}</p>
                </div>
                <span className="font-mono text-[11.5px] text-on-surface-muted tabular-nums whitespace-nowrap shrink-0">
                  {act.time}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

    </div>
  );
};
