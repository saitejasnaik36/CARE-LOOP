import React from 'react';
import { useHospital } from '../context/HospitalContext';

export const DepartmentManagementScreen: React.FC = () => {
  const { departments, searchQuery } = useHospital();

  const filteredDepts = departments.filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.services.toLowerCase().includes(q) ||
      d.assignedDoctors.toLowerCase().includes(q) ||
      d.extension.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
          Department Management
        </h1>
        <p className="text-[14px] text-on-surface-muted mt-1">
          Hospital clinical departments, working hours, assigned doctors, and AI routing contacts.
        </p>
      </div>

      {filteredDepts.length === 0 ? (
        <div className="bg-surface-card border border-outline-subtle rounded-lg p-8 text-center">
          <p className="font-title text-[15px] font-semibold text-dark-navy">
            No departments match your search
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredDepts.map((dept) => (
            <article
              key={dept.id}
              className={`bg-surface-card border rounded-lg p-5 shadow-sm flex flex-col justify-between gap-3 h-full ${
                dept.isEmergency ? 'border-critical' : 'border-outline-subtle'
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className={`font-title text-[16px] font-semibold ${
                      dept.isEmergency ? 'text-on-critical-container' : 'text-dark-navy'
                    }`}
                  >
                    {dept.name}
                  </h2>
                  <span
                    className={`font-mono text-[12px] ${
                      dept.isEmergency ? 'text-on-critical-container' : 'text-on-surface-muted'
                    }`}
                  >
                    {dept.extension}
                  </span>
                </div>
                <p className="text-[12px] text-on-surface-muted">{dept.assignedDoctors}</p>
                <p className="text-[14px] text-on-surface">{dept.services}</p>
              </div>
              <p
                className={`font-mono text-[12px] pt-3 border-t border-outline-subtle ${
                  dept.isEmergency ? 'text-on-critical-container' : 'text-dark-navy'
                }`}
              >
                {dept.hours}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};
