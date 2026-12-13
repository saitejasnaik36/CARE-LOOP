import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { SystemSettings } from '../types/hospital';

export const SettingsScreen: React.FC = () => {
  const { settings, searchQuery, updateSettings, resetDemoData } = useHospital();
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const q = searchQuery.trim().toLowerCase();
  const matchesSetting = (...terms: string[]) =>
    !q || terms.some((t) => t.toLowerCase().includes(q));

  const handleSave = () => {
    updateSettings(draft);
    setSavedNotice('Settings saved and applied across AI reception routing.');
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1040px] mx-auto w-full">
      <div>
        <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
          AI Receptionist &amp; System Settings
        </h1>
        <p className="text-[14px] text-on-surface-muted mt-1">
          Configure escalation thresholds, emergency safety phrasing, and receptionist desk routing.
        </p>
      </div>

      <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
          Escalation &amp; Safety Rules
        </h2>

        {matchesSetting('immediate emergency bypass', 'chest pain', 'dyspnea', 'stroke', 'er triage') && (
        <div className="flex items-center justify-between py-2 border-b border-outline-subtle gap-4">
          <div>
            <p className="font-title text-[14px] font-semibold text-dark-navy">
              Immediate Emergency Bypass
            </p>
            <p className="text-[12px] text-on-surface-muted">
              Route chest pain, dyspnea, or stroke keywords directly to ER Triage.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.immediateEmergencyBypass}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, immediateEmergencyBypass: e.target.checked }))
            }
            aria-label="Immediate Emergency Bypass"
            className="rounded border-outline text-primary focus:ring-primary h-5 w-5 shrink-0"
          />
        </div>
        )}

        {matchesSetting('auto-preserve context on handover', 'transcript', 'human inbox') && (
        <div className="flex items-center justify-between py-2 border-b border-outline-subtle gap-4">
          <div>
            <p className="font-title text-[14px] font-semibold text-dark-navy">
              Auto-Preserve Context on Handover
            </p>
            <p className="text-[12px] text-on-surface-muted">
              Attach full transcript and extracted patient fields to Human Inbox tasks.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.autoPreserveContext}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, autoPreserveContext: e.target.checked }))
            }
            aria-label="Auto-Preserve Context"
            className="rounded border-outline text-primary focus:ring-primary h-5 w-5 shrink-0"
          />
        </div>
        )}

        {matchesSetting('sms appointment confirmations', 'booking', 'reminders') && (
        <div className="flex items-center justify-between py-2 border-b border-outline-subtle gap-4">
          <div>
            <p className="font-title text-[14px] font-semibold text-dark-navy">
              SMS Appointment Confirmations
            </p>
            <p className="text-[12px] text-on-surface-muted">
              Automatically send SMS booking details and clinic preparation reminders upon slot confirmation.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.smsConfirmationEnabled}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, smsConfirmationEnabled: e.target.checked }))
            }
            aria-label="SMS Appointment Confirmations"
            className="rounded border-outline text-primary focus:ring-primary h-5 w-5 shrink-0"
          />
        </div>
        )}

        {(matchesSetting('default human handover desk', 'desk', 'billing') ||
          matchesSetting('target ai voice response latency', 'latency', 'ms')) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-1">
          {matchesSetting('default human handover desk', 'desk', 'billing') && (
          <div>
            <label htmlFor="handover-desk" className="font-title text-[14px] font-semibold text-dark-navy block mb-1">
              Default Human Handover Desk
            </label>
            <select
              id="handover-desk"
              value={draft.defaultHandoverDesk}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, defaultHandoverDesk: e.target.value }))
              }
              className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2.5"
            >
              <option>Desk 1 — General Reception</option>
              <option>Desk 2 — Billing &amp; Scheduling</option>
              <option>ER Triage Direct</option>
            </select>
          </div>
          )}
          {matchesSetting('target ai voice response latency', 'latency', 'ms') && (
          <div>
            <label htmlFor="latency-target" className="font-title text-[14px] font-semibold text-dark-navy block mb-1">
              Target AI Voice Response Latency (ms)
            </label>
            <input
              id="latency-target"
              type="number"
              min={300}
              max={2500}
              step={100}
              value={draft.voiceResponseLatencyMs}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  voiceResponseLatencyMs: Number(e.target.value) || 800,
                }))
              }
              className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-2.5 font-mono tabular-nums"
            />
          </div>
          )}
        </div>
        )}

        {matchesSetting('mandatory emergency guidance script', '911', 'script') && (
        <div className="flex flex-col gap-2">
          <label htmlFor="er-msg" className="font-title text-[14px] font-semibold text-dark-navy">
            Mandatory Emergency Guidance Script
          </label>
          <textarea
            id="er-msg"
            rows={2}
            value={draft.emergencyGuidanceScript}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, emergencyGuidanceScript: e.target.value }))
            }
            className="w-full rounded bg-surface border border-outline-subtle text-[14px] p-3 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
        )}

        {savedNotice && (
          <p className="text-[13px] font-medium text-on-success-container bg-success-container px-3 py-2 rounded">
            {savedNotice}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              setSavedNotice('Operational data restored to initial baseline.');
            }}
            className="px-4 py-2 rounded bg-surface-card border border-outline text-on-surface font-label text-[13px] font-medium hover:bg-surface-subtle transition-colors"
          >
            Reset Demo Data
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy transition-colors"
          >
            Save Settings
          </button>
        </div>
      </section>
    </div>
  );
};
