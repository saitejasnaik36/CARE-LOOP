import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';

interface DeptEnquiryRow {
  name: string;
  count: number;
  voiceCount: number;
  chatCount: number;
  aiHandledPct: number;
  extension: string;
  hours: string;
  assignedDoctors: string;
  color: string;
  track: string;
  isEmergency?: boolean;
}

type DeptFilter = 'all' | 'standard' | 'emergency';

const BASE_DEPT_ENQUIRIES: Omit<DeptEnquiryRow, 'extension' | 'hours' | 'assignedDoctors'>[] = [
  {
    name: 'Cardiology',
    count: 58,
    voiceCount: 44,
    chatCount: 14,
    aiHandledPct: 91,
    color: 'bg-primary',
    track: 'bg-surface',
  },
  {
    name: 'General Medicine',
    count: 52,
    voiceCount: 38,
    chatCount: 14,
    aiHandledPct: 94,
    color: 'bg-primary',
    track: 'bg-surface',
  },
  {
    name: 'Orthopaedics',
    count: 43,
    voiceCount: 32,
    chatCount: 11,
    aiHandledPct: 86,
    color: 'bg-secondary',
    track: 'bg-surface',
  },
  {
    name: 'Paediatrics',
    count: 37,
    voiceCount: 25,
    chatCount: 12,
    aiHandledPct: 92,
    color: 'bg-secondary',
    track: 'bg-surface',
  },
  {
    name: 'Neurology',
    count: 31,
    voiceCount: 24,
    chatCount: 7,
    aiHandledPct: 84,
    color: 'bg-primary',
    track: 'bg-surface',
  },
  {
    name: 'Dermatology',
    count: 26,
    voiceCount: 17,
    chatCount: 9,
    aiHandledPct: 96,
    color: 'bg-secondary',
    track: 'bg-surface',
  },
  {
    name: 'Gynaecology',
    count: 23,
    voiceCount: 16,
    chatCount: 7,
    aiHandledPct: 90,
    color: 'bg-primary',
    track: 'bg-surface',
  },
  {
    name: 'Emergency Dept',
    count: 14,
    voiceCount: 13,
    chatCount: 1,
    aiHandledPct: 100,
    color: 'bg-critical',
    track: 'bg-critical-container',
    isEmergency: true,
  },
];

export const DepartmentEnquiriesScreen: React.FC = () => {
  const { departments, searchQuery, totalCallsToday, setActiveScreen } = useHospital();
  const [filter, setFilter] = useState<DeptFilter>('all');
  const [selectedDeptName, setSelectedDeptName] = useState<string>('Cardiology');

  const enquiryRows: DeptEnquiryRow[] = useMemo(() => {
    const matchedIds = new Set<string>();
    const rows: DeptEnquiryRow[] = BASE_DEPT_ENQUIRIES.map((base) => {
      const deptMatch = departments.find((d) => {
        const dn = d.name.toLowerCase();
        const bn = base.name.toLowerCase();
        return dn === bn || (base.isEmergency && d.isEmergency);
      });
      if (deptMatch) {
        matchedIds.add(deptMatch.id);
      }
      const liveCount = deptMatch ? deptMatch.enquiriesToday : base.count;
      const extraCount = Math.max(0, liveCount - base.count);
      return {
        ...base,
        count: liveCount,
        voiceCount: base.voiceCount + extraCount,
        extension: deptMatch?.extension ?? 'Ext. 4500',
        hours: deptMatch?.hours ?? 'Hours: Mon–Sat · 09:00 AM – 05:30 PM',
        assignedDoctors: deptMatch?.assignedDoctors ?? 'Assigned Staff: Outpatient Clinic Desk',
      };
    });

    // Include any newly added departments from Department Management
    departments.forEach((d) => {
      if (!matchedIds.has(d.id)) {
        const count = d.enquiriesToday;
        const voiceCount = Math.round(count * 0.7);
        rows.push({
          name: d.name,
          count,
          voiceCount,
          chatCount: Math.max(0, count - voiceCount),
          aiHandledPct: 88,
          extension: d.extension,
          hours: d.hours,
          assignedDoctors: d.assignedDoctors,
          color: d.isEmergency ? 'bg-critical' : 'bg-primary',
          track: d.isEmergency ? 'bg-critical-container' : 'bg-surface',
          isEmergency: d.isEmergency,
        });
      }
    });

    return rows;
  }, [departments]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enquiryRows.filter((row) => {
      const matchesTab =
        filter === 'all' ||
        (filter === 'emergency' ? Boolean(row.isEmergency) : !row.isEmergency);
      const matchesQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.extension.toLowerCase().includes(q) ||
        row.assignedDoctors.toLowerCase().includes(q);
      return matchesTab && matchesQuery;
    });
  }, [enquiryRows, filter, searchQuery]);

  const totalEnquiries = useMemo(
    () => enquiryRows.reduce((sum, r) => sum + r.count, 0),
    [enquiryRows]
  );
  const maxCount = useMemo(
    () => Math.max(1, ...enquiryRows.map((r) => r.count)),
    [enquiryRows]
  );
  const topDept = useMemo(
    () => enquiryRows.reduce((best, r) => (r.count > best.count ? r : best), enquiryRows[0]),
    [enquiryRows]
  );
  const emergencyCount = useMemo(
    () => enquiryRows.filter((r) => r.isEmergency).reduce((sum, r) => sum + r.count, 0),
    [enquiryRows]
  );
  const totalVoice = useMemo(
    () => enquiryRows.reduce((sum, r) => sum + r.voiceCount, 0),
    [enquiryRows]
  );

  const selectedDept =
    enquiryRows.find((r) => r.name === selectedDeptName) ?? filteredRows[0] ?? enquiryRows[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Department-wise Enquiries
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Patient call and chat volume routed across clinical departments today.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveScreen('departments')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-card border border-outline-subtle text-dark-navy font-label text-[13px] font-medium hover:bg-surface-subtle transition-colors whitespace-nowrap"
          >
            <AppIcon name="domain" className="w-4 h-4 text-primary" />
            <span>Manage Departments</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveScreen('appointments')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-dark-navy transition-colors whitespace-nowrap"
          >
            <AppIcon name="calendar_month" className="w-4 h-4" />
            <span>View Appointments</span>
          </button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section
        aria-label="Department Enquiry Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] font-semibold text-on-surface-muted">
              Total Routed Enquiries
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-primary-container text-on-primary-container shrink-0">
              <AppIcon name="call" className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {totalCallsToday}
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1">
              Across {enquiryRows.length} clinical departments
            </p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] font-semibold text-on-surface-muted">
              Highest Demand Clinic
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-secondary-container text-on-secondary-container shrink-0">
              <AppIcon name="monitoring" className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-headline text-[22px] leading-[30px] font-bold text-dark-navy truncate">
              {topDept?.name ?? 'Cardiology'}
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1 tabular-nums">
              {topDept?.count ?? 0} enquiries ({Math.round(((topDept?.count ?? 0) / Math.max(1, totalEnquiries)) * 100)}% share)
            </p>
          </div>
        </article>

        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] font-semibold text-on-surface-muted">
              Voice vs. Chat Split
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-info-container text-on-info-container shrink-0">
              <AppIcon name="forum" className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums">
              {Math.round((totalVoice / Math.max(1, totalEnquiries)) * 100)}%
            </p>
            <p className="text-[12px] text-on-surface-muted mt-1 tabular-nums">
              {totalVoice} Voice · {Math.max(0, totalEnquiries - totalVoice)} Web Chat
            </p>
          </div>
        </article>

        <article
          onClick={() => setActiveScreen('emergencies')}
          className="bg-surface-card border border-critical rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 cursor-pointer hover:bg-critical-container/20 transition-colors"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-title text-[13.5px] font-semibold text-on-critical-container">
              Emergency Dept Volume
            </h2>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-critical text-on-critical shrink-0">
              <AppIcon name="emergency" className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-critical tabular-nums">
              {emergencyCount}
            </p>
            <p className="text-[12px] text-on-critical-container mt-1">
              Direct ER triage routing active
            </p>
          </div>
        </article>
      </section>

      {/* Main Content Grid: Department-wise Enquiries Distribution + Selected Department Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
                Department-wise Enquiries
              </h2>
              <p className="text-[12px] text-on-surface-muted mt-1">
                Patient call &amp; chat volume routed by clinical department today. Select a department to inspect routing details.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'standard', label: 'Clinics' },
                  { id: 'emergency', label: 'Emergency' },
                ] as { id: DeptFilter; label: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-dark-navy text-on-dark-navy'
                        : tab.id === 'emergency'
                        ? 'bg-surface border border-outline-subtle text-on-critical-container hover:bg-critical-container'
                        : 'bg-surface border border-outline-subtle text-on-surface hover:bg-surface-subtle'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredRows.length === 0 ? (
            <div className="bg-surface border border-outline-subtle rounded-lg p-8 text-center">
              <p className="font-title text-[15px] font-semibold text-dark-navy">
                No matching departments
              </p>
              <p className="text-[13px] text-on-surface-muted mt-1">
                Adjust the filter or clear your search query to view all department enquiry volumes.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredRows.map((dept) => {
                const widthPct = Math.max(8, Math.round((dept.count / maxCount) * 88));
                const sharePct = Math.round((dept.count / Math.max(1, totalEnquiries)) * 100);
                const isSelected = selectedDept?.name === dept.name;

                return (
                  <button
                    key={dept.name}
                    type="button"
                    onClick={() => setSelectedDeptName(dept.name)}
                    className={`w-full text-left grid grid-cols-12 items-center gap-3 px-3 py-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? dept.isEmergency
                          ? 'bg-critical-container/40 border-critical/50'
                          : 'bg-primary-container/35 border-primary/40'
                        : 'bg-transparent border-transparent hover:bg-surface'
                    }`}
                  >
                    <span
                      className={`col-span-5 sm:col-span-4 font-body text-[13.5px] whitespace-nowrap truncate ${
                        dept.isEmergency
                          ? 'text-on-critical-container font-semibold'
                          : isSelected
                          ? 'text-dark-navy font-semibold'
                          : 'text-dark-navy'
                      }`}
                    >
                      {dept.name}
                    </span>
                    <div className={`col-span-5 sm:col-span-5 h-3 rounded-full ${dept.track} overflow-hidden`}>
                      <div
                        className={`h-full rounded-full ${dept.color} transition-all duration-300`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3 flex items-center justify-end gap-2 tabular-nums">
                      <span className="hidden sm:inline font-mono text-[11.5px] text-on-surface-muted">
                        {sharePct}%
                      </span>
                      <span
                        className={`font-mono text-[13px] ${
                          dept.isEmergency ? 'text-critical font-semibold' : 'text-dark-navy font-semibold'
                        }`}
                      >
                        {dept.count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-outline-subtle flex items-center justify-between text-[12px] text-on-surface-muted">
            <span>Showing {filteredRows.length} of {enquiryRows.length} departments</span>
            <span className="font-label font-semibold text-dark-navy tabular-nums">
              Total: {totalCallsToday}
            </span>
          </div>
        </section>

        {/* Companion Routing & Demand Detail Card */}
        {selectedDept && (
          <section className="xl:col-span-5 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-5 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-[20px] font-semibold text-dark-navy truncate">
                    {selectedDept.name}
                  </h2>
                  {selectedDept.isEmergency && (
                    <span className="px-2 py-0.5 rounded-full bg-critical-container text-on-critical-container font-label text-[11px] font-semibold shrink-0">
                      Priority ER
                    </span>
                  )}
                </div>
                <p className="font-mono text-[12px] text-on-surface-muted mt-1">
                  {selectedDept.extension} · Live AI Routing Profile
                </p>
              </div>
              <span
                className={`inline-flex items-center justify-center w-10 h-10 rounded-lg shrink-0 ${
                  selectedDept.isEmergency
                    ? 'bg-critical-container text-on-critical-container'
                    : 'bg-primary-container text-on-primary-container'
                }`}
              >
                <AppIcon
                  name={selectedDept.isEmergency ? 'emergency' : 'domain'}
                  className="w-5 h-5"
                />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11.5px] text-on-surface-muted block">Today&apos;s Volume</span>
                <span className="font-display text-[22px] font-bold text-dark-navy tabular-nums">
                  {selectedDept.count}
                </span>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11.5px] text-on-surface-muted block">Voice / Chat</span>
                <span className="font-title text-[16px] font-semibold text-dark-navy tabular-nums">
                  {selectedDept.voiceCount} / {selectedDept.chatCount}
                </span>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-outline-subtle">
                <span className="text-[11.5px] text-on-surface-muted block">
                  {selectedDept.isEmergency ? 'Triage Speed' : 'AI Handled'}
                </span>
                <span className="font-title text-[16px] font-semibold text-on-success-container tabular-nums">
                  {selectedDept.isEmergency ? 'Instant' : `${selectedDept.aiHandledPct}%`}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 bg-surface rounded-lg p-4 border border-outline-subtle text-[13px]">
              <div className="flex items-start gap-2.5">
                <AppIcon name="stethoscope" className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <p className="text-on-surface">{selectedDept.assignedDoctors}</p>
              </div>
              <div className="flex items-start gap-2.5">
                <AppIcon name="pending_actions" className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                <p className="text-on-surface">{selectedDept.hours}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-outline-subtle">
              <button
                type="button"
                onClick={() => setActiveScreen('live-conversations')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-dark-navy transition-colors whitespace-nowrap"
              >
                <AppIcon name="forum" className="w-4 h-4" />
                <span>Open Live Queue</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('departments')}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-surface border border-outline-subtle text-dark-navy font-label text-[13px] font-medium hover:bg-surface-subtle transition-colors whitespace-nowrap"
              >
                <span>Department Config</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
