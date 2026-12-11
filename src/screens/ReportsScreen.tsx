import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';

export const ReportsScreen: React.FC = () => {
  const { callHistory, appointments, escalations, auditLogs, overrideAuditLog, searchQuery } =
    useHospital();
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [overrideTargetId, setOverrideTargetId] = useState<string | null>(null);
  const [overrideText, setOverrideText] = useState('');

  const steps = [
    { step: 'Step 1', title: 'Incoming Call', active: '3 active', highlight: false },
    { step: 'Step 2', title: 'AI Greets Patient', active: '2 active', highlight: false },
    { step: 'Step 3', title: 'Understands Need', active: '4 active', highlight: false },
    { step: 'Step 4', title: 'Identifies Intent', active: '2 active', highlight: false },
    { step: 'Step 5', title: 'Collects Info', active: '3 active', highlight: false },
    { step: 'Step 6', title: 'Classifies Request', active: '4 active', highlight: true },
  ];

  const paths = [
    {
      title: 'PATH A — Appointment Booking',
      desc: 'Department Identification → Doctor Selection → Availability Check → Appointment Confirmation → Completed',
      boxClass: 'bg-primary-container/40 border-primary/20',
      titleClass: 'text-on-primary-container',
      textClass: 'text-on-surface',
    },
    {
      title: 'PATH B — General Enquiry',
      desc: 'Identify Question → Retrieve Verified Hospital Information → Respond to Patient → Completed',
      boxClass: 'bg-secondary-container/50 border-secondary/20',
      titleClass: 'text-on-secondary-container',
      textClass: 'text-on-surface',
    },
    {
      title: 'PATH C — Human Assistance',
      desc: 'Identify Assistance Need → Create Escalation → Transfer Context → Receptionist Takes Over → Resolution',
      boxClass: 'bg-warning-container/60 border-warning/30',
      titleClass: 'text-on-warning-container',
      textClass: 'text-on-surface',
    },
    {
      title: 'PATH D — Potential Emergency',
      desc: 'Detect Emergency Indicators → Immediate Safety Guidance → High-Priority Escalation → Notify ER Team → Follow-up',
      boxClass: 'bg-critical-container border-critical',
      titleClass: 'text-on-critical-container',
      textClass: 'text-on-critical-container',
    },
  ];

  const q = searchQuery.trim().toLowerCase();
  const filteredSteps = steps.filter(
    (s) => !q || s.title.toLowerCase().includes(q) || s.step.toLowerCase().includes(q)
  );
  const filteredPaths = paths.filter(
    (p) => !q || p.title.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)
  );

  const handleDownloadCsv = () => {
    const rows = [
      ['Call ID', 'Patient', 'Date & Time', 'Duration', 'Call Type', 'Outcome', 'Escalation'],
      ...callHistory.map((c) => [
        c.id,
        c.patientName,
        c.dateTime,
        c.duration,
        c.callType,
        c.outcome,
        c.escalation,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'medcore-operations-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    setExportStatus(
      `Exported operational summary (${callHistory.length} calls, ${appointments.length} appointments, ${escalations.length} escalations).`
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            AI Receptionist Workflow &amp; Reports
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            End-to-end AI conversation state machine with live active session counts and context-preserving handover paths.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <AppIcon name="download" className="w-4 h-4" />
          <span>Download CSV Report</span>
        </button>
      </div>

      {exportStatus && (
        <div className="p-3 rounded-lg bg-success-container text-on-success-container text-[13px] font-medium">
          {exportStatus}
        </div>
      )}

      {/* Complete AI Workflow Visualization */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-5">
        <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
          Core Intake Pipeline (Context Preserved)
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {filteredSteps.map((s) => (
            <div
              key={s.step}
              className={`p-3 rounded-lg border ${
                s.highlight
                  ? 'bg-primary-container border-primary'
                  : 'bg-surface border-outline-subtle'
              }`}
            >
              <span
                className={`font-label text-[11px] font-semibold block ${
                  s.highlight ? 'text-on-primary-container' : 'text-on-surface-muted'
                }`}
              >
                {s.step}
              </span>
              <span className="font-title text-[14px] font-semibold text-dark-navy block mt-0.5">
                {s.title}
              </span>
              <span
                className={`font-mono text-[12px] block mt-1 tabular-nums ${
                  s.highlight ? 'text-on-primary-container' : 'text-primary'
                }`}
              >
                {s.active}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-outline-subtle">
          {filteredPaths.map((p) => (
            <div key={p.title} className={`p-4 rounded-lg border ${p.boxClass}`}>
              <h3 className={`font-title text-[14px] font-semibold ${p.titleClass}`}>{p.title}</h3>
              <p className={`text-[12px] leading-[18px] mt-1 ${p.textClass}`}>{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* AI Decision Audit Trail */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden">
        <div className="p-5 border-b border-outline-subtle flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
              AI Decision Audit Trail
            </h2>
            <p className="text-[12px] text-on-surface-muted mt-0.5">
              Immutable decision log with timestamp, rationale, verified information source, execution state, and authorized human override.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface font-mono text-[12px] font-semibold text-dark-navy tabular-nums">
            {auditLogs.length} logged decisions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface border-b border-outline-subtle">
              <tr>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Time / ID
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Action
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Patient
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase">
                  Decision Reason &amp; Source
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Status
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Oversight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {auditLogs
                .filter(
                  (log) =>
                    !q ||
                    log.actionType.toLowerCase().includes(q) ||
                    log.reason.toLowerCase().includes(q) ||
                    log.patientId.toLowerCase().includes(q) ||
                    log.source.toLowerCase().includes(q)
                )
                .map((log) => {
                  const statusClass =
                    log.executionStatus === 'escalated'
                      ? 'bg-critical-container text-on-critical-container'
                      : log.executionStatus === 'blocked'
                      ? 'bg-warning-container text-on-warning-container'
                      : log.executionStatus === 'overridden'
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-success-container text-on-success-container';

                  return (
                    <tr key={log.id} className="hover:bg-surface transition-colors align-top">
                      <td className="px-4 py-3 font-mono text-[12px] text-dark-navy whitespace-nowrap tabular-nums">
                        <div>{log.timestamp}</div>
                        <div className="text-[11px] text-on-surface-muted">{log.id}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] font-semibold text-dark-navy whitespace-nowrap">
                        {log.actionType}
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted whitespace-nowrap">
                        {log.patientId}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-on-surface max-w-md">
                        <p>{log.reason}</p>
                        <span className="inline-block font-mono text-[11px] text-primary mt-1">
                          Source: {log.source}
                        </span>
                        {log.overrideReason && (
                          <p className="text-[12px] text-on-secondary-container font-medium mt-1">
                            Human Override: {log.overrideReason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold capitalize ${statusClass}`}
                        >
                          {log.executionStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {log.executionStatus === 'overridden' ? (
                          <span className="text-[12px] text-on-surface-muted font-medium">
                            Overridden
                          </span>
                        ) : overrideTargetId === log.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={overrideText}
                              onChange={(e) => setOverrideText(e.target.value)}
                              placeholder="Override reason..."
                              className="w-40 px-2 py-1 rounded bg-surface border border-outline-subtle text-[12px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                overrideAuditLog(
                                  log.id,
                                  overrideText || 'Supervisor manual review override'
                                );
                                setOverrideTargetId(null);
                                setOverrideText('');
                              }}
                              className="px-2.5 py-1 rounded bg-dark-navy text-on-dark-navy font-label text-[11px] font-semibold"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setOverrideTargetId(log.id);
                              setOverrideText('');
                            }}
                            className="px-3 py-1 rounded bg-surface-card border border-outline text-dark-navy font-label text-[12px] font-semibold hover:bg-surface-subtle transition-colors"
                          >
                            Human Override
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
