import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { CallHistoryRecord, CallType } from '../types/hospital';

export const CallHistoryScreen: React.FC = () => {
  const { callHistory, conversations, searchQuery, openConversationDetail } = useHospital();

  const [typeFilter, setTypeFilter] = useState<'all' | CallType>('all');
  const [selectedCall, setSelectedCall] = useState<CallHistoryRecord | null>(null);

  const filteredCalls = callHistory.filter((c) => {
    const matchesType = typeFilter === 'all' || c.callType === typeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.patientName.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.outcome.toLowerCase().includes(q) ||
      c.callType.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const outcomeBadge = (variant: CallHistoryRecord['outcomeVariant']) => {
    switch (variant) {
      case 'success':
        return 'bg-success-container text-on-success-container';
      case 'secondary':
        return 'bg-secondary-container text-on-secondary-container';
      case 'critical':
        return 'bg-critical-container text-on-critical-container';
      default:
        return 'bg-warning-container text-on-warning-container';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
          Call History &amp; Conversation Catalog
        </h1>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Today' },
              { id: 'Appointment Booked', label: 'Appointment Booked' },
              { id: 'General Enquiry', label: 'General Enquiry' },
              { id: 'Emergency', label: 'Emergency' },
              { id: 'Human Handover', label: 'Human Handover' },
            ] as { id: 'all' | CallType; label: string }[]
          ).map((pill) => {
            const active = typeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-dark-navy text-on-dark-navy'
                    : 'bg-surface-card border border-outline-subtle text-on-surface hover:bg-surface-subtle'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface border-b border-outline-subtle">
              <tr>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Call ID
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Patient
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Date &amp; Time
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Duration
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Call Type
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Outcome
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Escalation
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {filteredCalls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[14px] text-on-surface-muted">
                    No calls match this filter.
                  </td>
                </tr>
              ) : (
                filteredCalls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => {
                      const hasConv = conversations.some(
                        (c) => c.name.toLowerCase() === call.patientName.toLowerCase()
                      );
                      if (hasConv) {
                        openConversationDetail(call.patientName);
                      } else {
                        setSelectedCall(call);
                      }
                    }}
                    className="hover:bg-primary-container/30 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-[12px] text-dark-navy tabular-nums whitespace-nowrap">
                      {call.id}
                    </td>
                    <td className="px-4 py-3 font-title text-[14px] font-semibold text-dark-navy whitespace-nowrap">
                      {call.patientName}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                      {call.dateTime}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {call.duration}
                    </td>
                    <td className="px-4 py-3 text-[14px] whitespace-nowrap">{call.callType}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap ${outcomeBadge(
                          call.outcomeVariant
                        )}`}
                      >
                        {call.outcome}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 whitespace-nowrap ${
                        call.escalationVariant === 'critical'
                          ? 'font-label text-[12px] font-semibold text-on-critical-container'
                          : call.escalationVariant === 'warning'
                          ? 'font-label text-[12px] font-semibold text-on-warning-container'
                          : 'text-[12px] text-on-surface-muted'
                      }`}
                    >
                      {call.escalation}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Call Detail Modal */}
      {selectedCall && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark-navy/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="call-modal-title"
          onClick={() => setSelectedCall(null)}
        >
          <div
            className="bg-surface-card border border-outline-subtle rounded-xl shadow-xl max-w-2xl w-full p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-3">
              <div>
                <h2 id="call-modal-title" className="font-headline text-[20px] font-semibold text-dark-navy">
                  {selectedCall.id} · {selectedCall.patientName}
                </h2>
                <p className="text-[12px] text-on-surface-muted mt-1">
                  AI Summary: {selectedCall.aiSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCall(null)}
                aria-label="Close call detail"
                className="p-1.5 rounded hover:bg-surface"
              >
                <AppIcon name="close" className="w-5 h-5" />
              </button>
            </header>
            <div className="bg-surface rounded-lg p-4 flex flex-col gap-2">
              <p className="font-title text-[14px] font-semibold text-dark-navy">
                Detected Intent: {selectedCall.detectedIntent}
              </p>
              <p className="text-[14px] text-on-surface">
                Timeline: {selectedCall.timeline}
              </p>
            </div>
            <footer className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCall(null)}
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy"
              >
                Close
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
