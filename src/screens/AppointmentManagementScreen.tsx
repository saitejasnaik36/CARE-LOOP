import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useHospital } from '../context/HospitalContext';
import { AppointmentStatus } from '../types/hospital';

const SCHEDULE_DAYS = [
  { key: '2026-12-11', label: 'Fri · Dec 11', slots: 38 },
  { key: '2026-12-12', label: 'Sat · Dec 12', slots: 24 },
  { key: '2026-12-13', label: 'Sun · Dec 13', slots: 8 },
  { key: '2026-12-14', label: 'Mon · Dec 14', slots: 44 },
  { key: '2026-12-15', label: 'Tue · Dec 15', slots: 41 },
  { key: '2026-12-16', label: 'Wed · Dec 16', slots: 39 },
  { key: '2026-12-17', label: 'Thu · Dec 17', slots: 35 },
];

export const AppointmentManagementScreen: React.FC = () => {
  const {
    appointments,
    doctors,
    waitlist,
    rescheduleProposals,
    searchQuery,
    addAppointment,
    updateAppointmentStatus,
    triggerDoctorUnavailableRecovery,
    confirmRescheduleProposal,
    claimWaitlistOffer,
  } = useHospital();

  const [viewMode, setViewMode] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [statusTab, setStatusTab] = useState<'all' | AppointmentStatus>('all');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [queueFeedback, setQueueFeedback] = useState<string | null>(null);

  const [formPatient, setFormPatient] = useState('');
  const [formDept, setFormDept] = useState('Cardiology');
  const [formDoctor, setFormDoctor] = useState('Dr. Sanjay Mehta');
  const [formSlot, setFormSlot] = useState('Dec 12 · 10:30 AM');
  const [formError, setFormError] = useState<string | null>(null);

  const deptDoctors = doctors.filter((d) => d.department === formDept);
  const availableDoctors = deptDoctors.length > 0 ? deptDoctors : doctors;

  const handleDepartmentChange = (dept: string) => {
    setFormDept(dept);
    const matching = doctors.filter((d) => d.department === dept);
    if (matching.length > 0) {
      setFormDoctor(matching[0].name);
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusTab === 'all' || appt.filterStatus === statusTab;
    const matchesDay = selectedDay === 'all' || appt.dateKey === selectedDay;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      appt.id.toLowerCase().includes(q) ||
      appt.patientName.toLowerCase().includes(q) ||
      appt.doctor.toLowerCase().includes(q) ||
      appt.department.toLowerCase().includes(q);
    return matchesStatus && matchesDay && matchesQuery;
  });

  const handleConfirmBooking = () => {
    if (!formPatient.trim()) {
      setFormError('Please enter a patient name before confirming.');
      return;
    }
    const dateKey = formSlot.startsWith('Dec 15') ? '2026-12-15' : '2026-12-12';
    addAppointment({
      patientName: formPatient.trim(),
      department: formDept,
      doctor: formDoctor,
      dateTimeLabel: formSlot,
      dateKey,
    });
    setFormPatient('');
    setFormError(null);
    setBookingOpen(false);
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Confirmed':
        return 'bg-success-container text-on-success-container';
      case 'Pending':
        return 'bg-warning-container text-on-warning-container';
      case 'Completed':
        return 'bg-secondary-container text-on-secondary-container';
      default:
        return 'bg-critical-container text-on-critical-container';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Appointment Management
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Manage AI-booked and receptionist-scheduled appointments across all hospital departments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setBookingOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy transition-colors whitespace-nowrap shrink-0"
        >
          <AppIcon name="add" className="w-[18px] h-[18px]" />
          <span>Book New Appointment</span>
        </button>
      </section>

      {/* Calendar Strip & View Switcher */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
              December 2026 Schedule
            </h2>
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                selectedDay === 'all'
                  ? 'bg-primary-container text-on-primary-container border border-primary/30'
                  : 'bg-surface text-on-surface-muted hover:text-dark-navy hover:bg-surface-subtle'
              }`}
            >
              {selectedDay === 'all' ? 'All Dates' : 'Show All Dates'}
            </button>
          </div>
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg">
            {(['Daily', 'Weekly', 'Monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded font-label text-[12px] font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-surface-card text-dark-navy shadow-sm'
                    : 'text-on-surface-muted hover:text-dark-navy'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {SCHEDULE_DAYS.map((day, idx) => {
            const isSelected = selectedDay === day.key;
            const isToday = idx === 0;
            return (
              <button
                key={day.key}
                type="button"
                onClick={() =>
                  setSelectedDay((prev) => (prev === day.key ? 'all' : day.key))
                }
                aria-pressed={isSelected}
                className={`p-3 rounded-lg text-left transition-colors border ${
                  isSelected
                    ? 'bg-primary-container border-primary text-on-primary-container'
                    : isToday
                    ? 'bg-surface border-primary/30 hover:bg-surface-subtle'
                    : 'bg-surface border-transparent hover:bg-surface-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-label text-[12px] font-semibold block truncate ${
                      isSelected ? 'text-on-primary-container' : 'text-on-surface-muted'
                    }`}
                  >
                    {day.label}
                  </span>
                  {isToday && (
                    <span
                      className={`font-label text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        isSelected
                          ? 'bg-primary text-on-primary'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      Today
                    </span>
                  )}
                </div>
                <span
                  className={`font-title text-[16px] font-semibold tabular-nums mt-1 block ${
                    isSelected ? 'text-on-primary-container' : 'text-dark-navy'
                  }`}
                >
                  {viewMode === 'Monthly' ? `${day.slots * 4} slots` : `${day.slots} slots`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Appointment Table */}
      <section className="bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden">
        <div className="p-5 border-b border-outline-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All (${appointments.length})` },
                { id: 'Upcoming', label: 'Upcoming' },
                { id: 'Pending', label: 'Pending Requests' },
                { id: 'Completed', label: 'Completed' },
                { id: 'Cancelled', label: 'Cancelled' },
              ] as { id: 'all' | AppointmentStatus; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  statusTab === tab.id
                    ? 'bg-dark-navy text-on-dark-navy'
                    : 'bg-surface text-on-surface hover:bg-surface-subtle'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface border-b border-outline-subtle">
              <tr>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Appt ID
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Patient
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Contact
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Department
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Doctor
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Date &amp; Time
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Source
                </th>
                <th className="px-3 py-3 font-label text-[11.5px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[14px] text-on-surface-muted">
                    No appointments match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-surface transition-colors">
                    <td className="px-3 py-3 font-mono text-[12px] text-dark-navy tabular-nums whitespace-nowrap">
                      {appt.id}
                    </td>
                    <td className="px-3 py-3 font-title text-[13.5px] font-semibold text-dark-navy whitespace-nowrap">
                      {appt.patientName}
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                      {appt.contact}
                    </td>
                    <td className="px-3 py-3 text-[13px] whitespace-nowrap">{appt.department}</td>
                    <td className="px-3 py-3 text-[13px] whitespace-nowrap">{appt.doctor}</td>
                    <td className="px-3 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {appt.dateTimeLabel}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded font-label text-[11px] font-semibold whitespace-nowrap ${
                          appt.source === 'AI Receptionist'
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-subtle text-on-surface-subtle'
                        }`}
                      >
                        {appt.source}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <select
                        aria-label={`Change status for ${appt.id}`}
                        value={appt.status}
                        onChange={(e) =>
                          updateAppointmentStatus(
                            appt.id,
                            e.target.value as typeof appt.status
                          )
                        }
                        className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary ${statusBadge(
                          appt.status
                        )}`}
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Pending">Pending</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Autonomous Appointment Recovery & Intelligent Waiting List */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Autonomous Appointment Recovery */}
        <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
                Autonomous Appointment Recovery
              </h2>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                Auto-detects affected patients when a doctor goes unavailable and offers verified alternatives.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = doctors.find((d) => d.name === 'Dr. Sanjay Mehta') ?? doctors[0];
                if (target) {
                  const proposals = triggerDoctorUnavailableRecovery(target.id);
                  setQueueFeedback(
                    `Marked ${target.name} unavailable and generated ${proposals.length} autonomous reschedule offer(s).`
                  );
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-warning-container text-on-warning-container font-label text-[12px] font-semibold hover:bg-warning/30 transition-colors whitespace-nowrap"
            >
              Simulate Doctor Unavailable
            </button>
          </div>

          {rescheduleProposals.length === 0 ? (
            <p className="text-[13px] text-on-surface-muted bg-surface p-4 rounded-lg border border-outline-subtle">
              All scheduled doctors are currently active. Click <strong>Simulate Doctor Unavailable</strong> (or deactivate a doctor in Doctor Management) to watch autonomous slot recovery run.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {rescheduleProposals.map((prop) => (
                <div
                  key={prop.id}
                  className="p-3.5 rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-title text-[14px] font-semibold text-dark-navy">
                      {prop.patientName} · {prop.appointmentId}
                    </p>
                    <p className="text-[12px] text-on-surface-muted">
                      {prop.originalDoctor} ({prop.originalSlot}) →{' '}
                      <strong className="text-primary">
                        {prop.suggestedDoctor} ({prop.suggestedSlot})
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={prop.status === 'confirmed'}
                    onClick={() => confirmRescheduleProposal(prop.id)}
                    className={`px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold whitespace-nowrap ${
                      prop.status === 'confirmed'
                        ? 'bg-success-container text-on-success-container cursor-default'
                        : 'bg-primary text-on-primary hover:bg-dark-navy'
                    }`}
                  >
                    {prop.status === 'confirmed' ? 'Confirmed ✓' : 'Confirm Reschedule'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Intelligent Waiting List */}
        <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
                Intelligent Waiting List
              </h2>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                Setting any appointment above to <strong>Cancelled</strong> offers the vacant slot to the top eligible patient with double-booking lock.
              </p>
            </div>
          </div>

          {queueFeedback && (
            <div className="p-3 rounded-lg bg-secondary-container/50 text-on-secondary-container text-[12.5px] font-medium">
              {queueFeedback}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {waitlist.map((w) => (
              <div
                key={w.id}
                className="p-3.5 rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-title text-[14px] font-semibold text-dark-navy">
                      {w.patientName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${
                        w.priority === 'High'
                          ? 'bg-critical-container text-on-critical-container'
                          : 'bg-surface-card border border-outline-subtle text-on-surface-muted'
                      }`}
                    >
                      {w.priority}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-primary-container/60 text-on-primary-container font-mono text-[10px] font-semibold">
                      {w.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-muted mt-0.5">
                    {w.department} · {w.doctor} · {w.offeredSlot || w.preferredSlot}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={w.status === 'booked'}
                  onClick={async () => {
                    const res = await claimWaitlistOffer(w.id);
                    setQueueFeedback(res.message);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold whitespace-nowrap ${
                    w.status === 'booked'
                      ? 'bg-success-container text-on-success-container cursor-default'
                      : 'bg-primary text-on-primary hover:bg-dark-navy'
                  }`}
                >
                  {w.status === 'booked' ? 'Booked ✓' : 'Book Slot (Locked)'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Booking Workflow Modal */}
      {bookingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark-navy/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-title"
          onClick={() => setBookingOpen(false)}
        >
          <div
            className="bg-surface-card border border-outline-subtle rounded-xl shadow-xl max-w-xl w-full p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between">
              <h2 id="booking-title" className="font-headline text-[20px] font-semibold text-dark-navy">
                New Appointment Booking
              </h2>
              <button
                type="button"
                onClick={() => setBookingOpen(false)}
                aria-label="Close booking dialog"
                className="p-1 rounded hover:bg-surface"
              >
                <AppIcon name="close" className="w-5 h-5" />
              </button>
            </header>
            <p className="text-[12px] text-on-surface-muted">
              Workflow: Patient Enquiry → Department → Doctor → Availability → Confirmation
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-label text-[12px] font-semibold text-dark-navy block mb-1">
                  Patient Name <span className="text-critical">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formPatient}
                  onChange={(e) => {
                    setFormPatient(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Elena Vance"
                  className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2"
                />
                {formError && <p className="text-[11.5px] text-critical mt-1">{formError}</p>}
              </div>
              <div>
                <label className="font-label text-[12px] font-semibold text-dark-navy block mb-1">
                  Department
                </label>
                <select
                  value={formDept}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2"
                >
                  <option>Cardiology</option>
                  <option>Neurology</option>
                  <option>Orthopaedics</option>
                  <option>Paediatrics</option>
                  <option>General Medicine</option>
                </select>
              </div>
              <div>
                <label className="font-label text-[12px] font-semibold text-dark-navy block mb-1">
                  Doctor
                </label>
                <select
                  value={formDoctor}
                  onChange={(e) => setFormDoctor(e.target.value)}
                  className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2"
                >
                  {availableDoctors.map((doc) => (
                    <option key={doc.id} value={doc.name}>
                      {doc.name}
                      {!doc.active ? ' (On Leave)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-label text-[12px] font-semibold text-dark-navy block mb-1">
                  Available Slot
                </label>
                <select
                  value={formSlot}
                  onChange={(e) => setFormSlot(e.target.value)}
                  className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2"
                >
                  <option>Dec 12 · 10:30 AM</option>
                  <option>Dec 12 · 02:15 PM</option>
                  <option>Dec 15 · 09:00 AM</option>
                </select>
              </div>
            </div>
            <footer className="flex justify-end gap-3 pt-3 border-t border-outline-subtle">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setBookingOpen(false);
                }}
                className="px-4 py-2 rounded bg-surface-card border border-outline font-label text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!formPatient.trim()}
                onClick={handleConfirmBooking}
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Confirm &amp; Send SMS
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
