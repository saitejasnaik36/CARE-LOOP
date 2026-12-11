import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';

export const PatientManagementScreen: React.FC = () => {
  const {
    patients,
    selectedPatientId,
    setSelectedPatientId,
    searchQuery,
    updatePatientNotes,
  } = useHospital();

  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');

  const filteredPatients = patients.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q)
    );
  });

  const activePatient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0];

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Escalated':
        return 'bg-critical-container text-on-critical-container';
      case 'Handover':
        return 'bg-warning-container text-on-warning-container';
      case 'Active':
        return 'bg-success-container text-on-success-container';
      default:
        return 'bg-primary-container text-on-primary-container';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
          Patient Directory
        </h1>
        <p className="text-[14px] text-on-surface-muted mt-1">
          Administrative patient records, appointment history, and AI/human interaction logs. Sensitive clinical notes are restricted.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Patient Directory Table (8 cols) */}
        <section className="xl:col-span-8 bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface border-b border-outline-subtle">
                <tr>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Patient ID
                  </th>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Name
                  </th>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Age / Sex
                  </th>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Type
                  </th>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Last Interaction
                  </th>
                  <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-subtle">
                {filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[14px] text-on-surface-muted">
                      No patients match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map((p) => {
                    const isSelected = activePatient?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => {
                          setSelectedPatientId(p.id);
                          setEditingNotes(false);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-primary-container/30' : 'hover:bg-primary-container/20'
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-[12px] text-dark-navy tabular-nums whitespace-nowrap">
                          {p.id}
                        </td>
                        <td className="px-4 py-3 font-title text-[14px] font-semibold text-dark-navy whitespace-nowrap">
                          {p.name}
                        </td>
                        <td className="px-4 py-3 text-[14px] tabular-nums whitespace-nowrap">{p.ageSex}</td>
                        <td className="px-4 py-3 text-[14px] whitespace-nowrap">{p.type}</td>
                        <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                          {p.lastInteraction}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold whitespace-nowrap ${statusBadge(
                              p.status
                            )}`}
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Patient Profile Panel (4 cols) */}
        <aside className="xl:col-span-4 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
                {activePatient.name}
              </h2>
              <p className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                {activePatient.id} · {activePatient.phone}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-surface text-dark-navy font-label text-[12px] font-semibold whitespace-nowrap">
              {activePatient.type}
            </span>
          </div>

          <div className="bg-surface rounded-lg p-4 flex flex-col gap-2">
            <div className="flex justify-between">
              <span className="text-[12px] text-on-surface-muted">Previous Appointments</span>
              <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                {activePatient.previousAppointments}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[12px] text-on-surface-muted">AI Conversations</span>
              <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                {activePatient.aiConversations}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[12px] text-on-surface-muted">Human Interactions</span>
              <span className="font-title text-[14px] font-semibold text-dark-navy tabular-nums">
                {activePatient.humanInteractions}
              </span>
            </div>
          </div>

          <div>
            <h3 className="font-title text-[14px] font-semibold text-dark-navy mb-1.5">
              Recent Requests
            </h3>
            <p className="text-[14px] text-on-surface">{activePatient.recentRequests}</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="font-title text-[14px] font-semibold text-dark-navy">
                Internal Administrative Notes
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (editingNotes) {
                    updatePatientNotes(activePatient.id, notesDraft);
                    setEditingNotes(false);
                  } else {
                    setNotesDraft(activePatient.adminNotes);
                    setEditingNotes(true);
                  }
                }}
                className="text-[12px] font-semibold text-primary hover:underline"
              >
                {editingNotes ? 'Save' : 'Edit'}
              </button>
            </div>
            {editingNotes ? (
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full text-[13px] text-on-surface bg-surface p-3 rounded border border-outline-subtle"
              />
            ) : (
              <p className="text-[12px] text-on-surface-muted bg-surface p-3 rounded">
                {activePatient.adminNotes}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-outline-subtle text-[12px] text-on-surface-muted">
            <AppIcon name="lock" className="w-4 h-4 text-secondary shrink-0" />
            <span>Clinical records hidden per administrative role permissions.</span>
          </div>
        </aside>
      </div>
    </div>
  );
};
