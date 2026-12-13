import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { EscalationTier } from '../types/hospital';

export const EmergencyEscalationsScreen: React.FC = () => {
  const {
    escalations,
    searchQuery,
    resolveEscalation,
    acknowledgeEscalation,
    navigateToConversation,
    setActiveScreen,
  } = useHospital();

  const [tierFilter, setTierFilter] = useState<'all' | EscalationTier>('all');
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  const countByTier = (tier: EscalationTier) =>
    escalations.filter((e) => e.tier === tier).length;

  const filteredEscalations = escalations.filter((item) => {
    const matchesTier = tierFilter === 'all' || item.tier === tierFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.patientName.toLowerCase().includes(q) ||
      item.patientId.toLowerCase().includes(q) ||
      (item.department && item.department.toLowerCase().includes(q)) ||
      item.summary.toLowerCase().includes(q);
    return matchesTier && matchesSearch;
  });

  const handleSubAction = (id: string, statusText: string, feedback: string) => {
    resolveEscalation(id, statusText);
    setFeedbackMap((prev) => ({ ...prev, [id]: feedback }));
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Emergency &amp; Escalation Management
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Priority-sorted triage queue for cases requiring immediate clinical or human receptionist intervention.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTierFilter('all')}
            className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              tierFilter === 'all'
                ? 'bg-dark-navy text-on-dark-navy'
                : 'bg-surface-card border border-outline text-on-surface'
            }`}
          >
            All ({escalations.length})
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('RED')}
            className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              tierFilter === 'RED'
                ? 'bg-critical text-on-critical'
                : 'bg-critical-container text-on-critical-container'
            }`}
          >
            RED · Critical ({countByTier('RED')})
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('ORANGE')}
            className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              tierFilter === 'ORANGE'
                ? 'bg-urgent text-on-urgent'
                : 'bg-urgent-container text-on-urgent-container'
            }`}
          >
            ORANGE · Urgent ({countByTier('ORANGE')})
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('YELLOW')}
            className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              tierFilter === 'YELLOW'
                ? 'bg-warning text-on-warning'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            YELLOW · Assistance ({countByTier('YELLOW')})
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('GREEN')}
            className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              tierFilter === 'GREEN'
                ? 'bg-success text-on-success'
                : 'bg-success-container text-on-success-container'
            }`}
          >
            GREEN · Normal ({countByTier('GREEN')})
          </button>
        </div>
      </section>

      {/* Clinical Safety Policy Notice */}
      <section className="bg-critical-container border border-critical rounded-lg p-4 flex items-start gap-3">
        <AppIcon name="policy" className="w-5 h-5 text-critical shrink-0 mt-0.5" />
        <div>
          <h2 className="font-title text-[14px] font-semibold text-on-critical-container">
            Hospital Escalation &amp; Safety Protocol
          </h2>
          <p className="text-[12px] leading-[18px] text-on-critical-container mt-1">
            The AI Receptionist never diagnoses patients or clears symptoms as medically safe. Potential emergencies trigger immediate emergency guidance (Call 911 / ER) and bypass standard receptionist queues.
          </p>
        </div>
      </section>

      {/* Escalation Cards List */}
      <section className="flex flex-col gap-4">
        {filteredEscalations.map((esc) => {
          const borderClass =
            esc.tier === 'RED'
              ? 'border-critical'
              : esc.tier === 'ORANGE'
              ? 'border-urgent'
              : esc.tier === 'YELLOW'
              ? 'border-warning'
              : 'border-outline-subtle';

          const tierBadgeClass =
            esc.tier === 'RED'
              ? 'bg-critical text-on-critical'
              : esc.tier === 'ORANGE'
              ? 'bg-urgent text-on-urgent'
              : esc.tier === 'YELLOW'
              ? 'bg-warning-container text-on-warning-container'
              : 'bg-success-container text-on-success-container';

          const statusPillClass =
            esc.resolved
              ? 'bg-success-container text-on-success-container'
              : esc.tier === 'RED'
              ? 'bg-critical-container text-on-critical-container'
              : esc.tier === 'ORANGE'
              ? 'bg-urgent-container text-on-urgent-container'
              : esc.tier === 'YELLOW'
              ? 'bg-warning-container text-on-warning-container'
              : 'bg-success-container text-on-success-container';

          return (
            <article
              key={esc.id}
              className={`bg-surface-card border ${borderClass} rounded-lg p-5 shadow-sm flex flex-col gap-4`}
            >
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap min-w-0">
                  <span
                    className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap shrink-0 ${tierBadgeClass}`}
                  >
                    {esc.tierBadge}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-title text-[16px] font-semibold text-dark-navy truncate">
                      {esc.patientName}
                    </h3>
                    <p className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                      {esc.patientId} · {esc.phone} · {esc.escalatedAt}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap shrink-0 ${statusPillClass}`}
                >
                  {esc.statusBadge}
                </span>
              </header>

              {esc.department ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 flex flex-col gap-2.5">
                    {esc.reason && (
                      <p className="font-title text-[14px] font-semibold text-dark-navy">
                        {esc.reason}
                      </p>
                    )}
                    <p className="text-[14px] text-on-surface">{esc.summary}</p>
                    {(esc.triggerStatement || esc.quote) && (
                      <div className="p-3 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-1">
                        <span className="font-label text-[11px] font-semibold uppercase tracking-wide text-critical">
                          Exact Patient Trigger Statement (Explainable AI)
                        </span>
                        <blockquote className="font-mono text-[12.5px] text-dark-navy">
                          {esc.triggerStatement ? `“${esc.triggerStatement}”` : esc.quote}
                        </blockquote>
                        {esc.safetyRuleMatched && (
                          <span className="text-[11.5px] text-on-surface-muted mt-0.5">
                            Rule Matched: {esc.safetyRuleMatched}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="bg-surface rounded-lg p-4 flex flex-col gap-2">
                    <div className="flex justify-between gap-2">
                      <span className="text-[12px] text-on-surface-muted">Department</span>
                      <span className="font-title text-[14px] font-semibold text-dark-navy text-right">
                        {esc.department}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[12px] text-on-surface-muted">Assigned Staff</span>
                      <span className="font-title text-[14px] font-semibold text-dark-navy text-right">
                        {esc.assignedStaff}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[12px] text-on-surface-muted">Response Status</span>
                      <span
                        className={`font-label text-[12px] font-semibold text-right ${
                          esc.resolved || esc.acknowledgedBy
                            ? 'text-on-success-container'
                            : esc.tier === 'RED'
                            ? 'text-on-critical-container'
                            : esc.tier === 'ORANGE'
                            ? 'text-on-urgent-container'
                            : 'text-on-warning-container'
                        }`}
                      >
                        {esc.responseStatus || esc.statusText}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1.5 border-t border-outline-subtle">
                      <span className="text-[12px] text-on-surface-muted">Staff Acknowledgment</span>
                      <span className="font-mono text-[11.5px] text-dark-navy text-right">
                        {esc.acknowledgedBy
                          ? `${esc.acknowledgedBy} · ${esc.acknowledgedAt}`
                          : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[14px] text-on-surface">{esc.summary}</p>
              )}

              {feedbackMap[esc.id] && (
                <p className="text-[12px] text-on-secondary-container font-medium">
                  {feedbackMap[esc.id]}
                </p>
              )}

              <footer className="flex flex-wrap items-center gap-2 pt-3 border-t border-outline-subtle">
                {!esc.acknowledgedBy && !esc.resolved && (esc.tier === 'RED' || esc.tier === 'ORANGE') && (
                  <button
                    type="button"
                    onClick={() => {
                      acknowledgeEscalation(esc.id);
                      setFeedbackMap((prev) => ({
                        ...prev,
                        [esc.id]: 'Staff acknowledgment recorded in AI Decision Audit Trail.',
                      }));
                    }}
                    className="px-3 py-1.5 rounded bg-dark-navy text-on-dark-navy font-label text-[12px] font-semibold hover:bg-primary transition-colors whitespace-nowrap"
                  >
                    Acknowledge Alert
                  </button>
                )}

                {esc.hasConversation && (
                  <button
                    type="button"
                    onClick={() => navigateToConversation(esc.patientId)}
                    className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      esc.tier === 'RED'
                        ? 'bg-critical text-on-critical hover:bg-on-critical-container'
                        : 'bg-primary text-on-primary hover:bg-dark-navy'
                    }`}
                  >
                    Take Over Call
                  </button>
                )}

                {esc.tier === 'ORANGE' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSubAction(
                        esc.id,
                        'Clinical Callback Initiated',
                        'Clinical team alerted in Live Monitor.'
                      )
                    }
                    className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-dark-navy transition-colors whitespace-nowrap"
                  >
                    Take Over Call
                  </button>
                )}

                {(esc.tier === 'RED' || esc.tier === 'ORANGE') && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleSubAction(
                          esc.id,
                          'Forwarded to Clinical Staff',
                          'Escalation package forwarded to clinical duty pager.'
                        )
                      }
                      className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        esc.tier === 'RED'
                          ? 'bg-primary text-on-primary hover:bg-dark-navy'
                          : 'bg-surface-card border border-outline text-on-surface hover:bg-surface-subtle'
                      }`}
                    >
                      Forward to Clinical Staff
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSubAction(
                          esc.id,
                          'Patient Contact Initiated',
                          `Outbound call logged to ${esc.phone}.`
                        )
                      }
                      className="px-3 py-1.5 rounded bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                    >
                      Contact Patient
                    </button>
                  </>
                )}

                {esc.tier === 'RED' && (
                  <button
                    type="button"
                    onClick={() => setActiveScreen('inbox')}
                    className="px-3 py-1.5 rounded bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                  >
                    Assign Receptionist
                  </button>
                )}

                {esc.hasInboxLink && (
                  <button
                    type="button"
                    onClick={() => setActiveScreen('inbox')}
                    className="px-3 py-1.5 rounded bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                  >
                    Assign Receptionist
                  </button>
                )}

                {esc.tier === 'RED' && esc.hasConversation && (
                  <button
                    type="button"
                    onClick={() => navigateToConversation(esc.patientId)}
                    className="px-3 py-1.5 rounded bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                  >
                    View Full Conversation
                  </button>
                )}

                {esc.tier === 'GREEN' && (
                  <button
                    type="button"
                    onClick={() => setActiveScreen('call-history')}
                    className="px-3 py-1.5 rounded bg-surface-card border border-outline text-on-surface font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                  >
                    View Full Conversation
                  </button>
                )}

                <button
                  type="button"
                  disabled={esc.resolved}
                  onClick={() => resolveEscalation(esc.id, 'Resolved')}
                  className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold ml-auto transition-colors whitespace-nowrap ${
                    esc.resolved
                      ? 'bg-surface text-on-surface-muted cursor-default'
                      : 'bg-success-container text-on-success-container hover:bg-success/20'
                  }`}
                >
                  {esc.resolved ? 'Resolved' : 'Mark as Resolved'}
                </button>
              </footer>
            </article>
          );
        })}
      </section>
    </div>
  );
};
