import React from 'react';
import { useHospital } from '../context/HospitalContext';

export const DoctorManagementScreen: React.FC = () => {
  const { doctors, searchQuery, toggleDoctorStatus, setActiveScreen } = useHospital();

  const filteredDoctors = doctors.filter((doc) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      doc.name.toLowerCase().includes(q) ||
      doc.specialization.toLowerCase().includes(q) ||
      doc.department.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Doctor Management
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Manage physician schedules, daily appointment capacity, and AI slot booking availability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveScreen('departments')}
          className="px-4 py-2 rounded bg-surface-card border border-outline font-label text-[14px] font-medium hover:bg-surface-subtle transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          View Departments
        </button>
      </div>

      <section className="bg-surface-card border border-outline-subtle rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface border-b border-outline-subtle">
              <tr>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Doctor
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Specialization
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Department
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Available Timings
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Capacity
                </th>
                <th className="px-4 py-3 font-label text-[12px] font-semibold text-on-surface-muted uppercase whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {filteredDoctors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[14px] text-on-surface-muted">
                    No doctors match your search.
                  </td>
                </tr>
              ) : (
                filteredDoctors.map((doc) => (
                  <tr key={doc.id} className="hover:bg-surface transition-colors">
                    <td className="px-4 py-3 font-title text-[14px] font-semibold text-dark-navy whitespace-nowrap">
                      {doc.name}
                    </td>
                    <td className="px-4 py-3 text-[14px] whitespace-nowrap">{doc.specialization}</td>
                    <td className="px-4 py-3 text-[14px] whitespace-nowrap">{doc.department}</td>
                    <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {doc.timings}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {doc.capacityBooked} / {doc.capacityTotal} booked
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleDoctorStatus(doc.id)}
                        className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                          doc.active
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-surface-subtle text-on-surface-muted'
                        }`}
                      >
                        {doc.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
