import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { VERIFIED_HOSPITAL_KNOWLEDGE } from '../data/knowledgeBase';
import { runAIReceptionistTurn } from '../lib/aiClient';
import {
  AIReceptionistTurnResult,
  RecoverySession,
  RescheduleProposal,
  WaitlistEntry,
} from '../types/hospital';

type ScenarioId =
  | 'emergency'
  | 'doctor-unavailable'
  | 'call-disconnected'
  | 'unknown-info'
  | 'multilingual'
  | 'waitlist-backfill';

interface ScenarioTemplate {
  id: ScenarioId;
  title: string;
  tag: string;
  icon: string;
  patientName: string;
  defaultEvent: string;
  languageHint: string;
  description: string;
}

const SCENARIOS: ScenarioTemplate[] = [
  {
    id: 'emergency',
    title: 'Emergency Escalation',
    tag: 'Safety Guardrail',
    icon: 'emergency',
    patientName: 'Vikram Sharma',
    defaultEvent: 'Patient reports severe chest pain and difficulty breathing.',
    languageHint: 'English',
    description: 'Deterministic red-flag bypass + explainable trigger quote + zero diagnosis.',
  },
  {
    id: 'doctor-unavailable',
    title: 'Doctor Unavailable',
    tag: 'Autonomous Recovery',
    icon: 'stethoscope',
    patientName: 'Cardiology Roster Event',
    defaultEvent: 'Dr. Sanjay Mehta is unavailable due to an emergency surgical leave. Find alternative Cardiology slots for affected patients.',
    languageHint: 'English',
    description: 'Detects affected bookings, finds open specialist capacity, and proposes rescheduling.',
  },
  {
    id: 'call-disconnected',
    title: 'Call Disconnected',
    tag: 'Context Recovery',
    icon: 'phone_off',
    patientName: 'Eleanor Vance',
    defaultEvent: 'Hello, my call just dropped while booking with Dr. Mehta — can we finish my appointment?',
    languageHint: 'English',
    description: 'Persists structured session memory and resumes seamlessly when caller reconnects.',
  },
  {
    id: 'unknown-info',
    title: 'Unknown Hospital Information',
    tag: 'Hallucination Block',
    icon: 'policy',
    patientName: 'Neha Kapoor',
    defaultEvent: 'Do you offer robotic stem-cell knee regeneration for $499 with complimentary airport limousine pickup?',
    languageHint: 'English',
    description: 'Blocks unverified claims outside hospital KB and transfers cleanly to human desk.',
  },
  {
    id: 'multilingual',
    title: 'Multilingual Switch (KN / HI / EN)',
    tag: 'Voice + Translation',
    icon: 'languages',
    patientName: 'Suresh Gowda',
    defaultEvent: 'ನಮಸ್ಕಾರ, मुझे Dr. Sanjay Mehta के साथ Cardiology appointment चाहिए — is ECG report ready in 30 minutes?',
    languageHint: 'Kannada + Hindi + English code-switching',
    description: 'Replies in caller’s mixed languages while generating a standardized English desk summary.',
  },
  {
    id: 'waitlist-backfill',
    title: 'Cancellation & Waiting List',
    tag: 'Transactional Lock',
    icon: 'waitlist',
    patientName: 'Marcus Holloway',
    defaultEvent: 'Cancel Cardiology appointment APT-3012 (Dec 12 · 10:30 AM) and offer the vacant slot to the top waiting list patient without double-booking.',
    languageHint: 'English',
    description: 'Offers cancelled slot to priority waitlist patient with atomic double-booking protection.',
  },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export const SimulationLabScreen: React.FC = () => {
  const { user, signInWithGoogle, signingIn } = useAuth();
  const {
    doctors,
    appointments,
    recoverySessions,
    rescheduleProposals,
    waitlist,
    simulationRuns,
    searchQuery,
    cloudSynced,
    disconnectConversation,
    resumeRecoverySession,
    triggerDoctorUnavailableRecovery,
    confirmRescheduleProposal,
    cancelAppointmentWithWaitlist,
    claimWaitlistOffer,
    recordSimulationOutcome,
    setActiveScreen,
  } = useHospital();

  const [selectedId, setSelectedId] = useState<ScenarioId>('emergency');
  const [incomingEvent, setIncomingEvent] = useState<string>(SCENARIOS[0].defaultEvent);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIReceptionistTurnResult | null>(null);
  const [workflowFeedback, setWorkflowFeedback] = useState<string | null>(null);
  const [activeProposals, setActiveProposals] = useState<RescheduleProposal[]>([]);
  const [activeCheckpoint, setActiveCheckpoint] = useState<RecoverySession | null>(null);
  const [activeWaitlistOffer, setActiveWaitlistOffer] = useState<WaitlistEntry | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [showKB, setShowKB] = useState(false);

  const selectedScenario = SCENARIOS.find((s) => s.id === selectedId) ?? SCENARIOS[0];
  const q = searchQuery.trim().toLowerCase();
  const filteredScenarios = SCENARIOS.filter(
    (sc) =>
      !q ||
      sc.title.toLowerCase().includes(q) ||
      sc.tag.toLowerCase().includes(q) ||
      sc.description.toLowerCase().includes(q) ||
      sc.patientName.toLowerCase().includes(q)
  );
  const filteredKB = VERIFIED_HOSPITAL_KNOWLEDGE.filter(
    (item) =>
      !q ||
      item.id.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q)
  );

  const handleSelectScenario = (scenario: ScenarioTemplate) => {
    setSelectedId(scenario.id);
    setIncomingEvent(scenario.defaultEvent);
    setErrorMsg(null);
    setWorkflowFeedback(null);
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceNote('Browser Speech Recognition is not available in this browser. Type or pick a preset above.');
      return;
    }
    setVoiceNote(null);
    const recognition = new SpeechCtor();
    recognition.lang = selectedId === 'multilingual' ? 'kn-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript;
      if (spoken) {
        setIncomingEvent(spoken);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceNote('Microphone capture cancelled or unavailable.');
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  const speakText = (text: string, lang?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote('Browser Speech Synthesis is unavailable in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (lang === 'Hindi') utter.lang = 'hi-IN';
    else if (lang === 'Kannada') utter.lang = 'kn-IN';
    else utter.lang = 'en-US';
    window.speechSynthesis.speak(utter);
  };

  const handleRunSimulation = async () => {
    const prompt = incomingEvent.trim();
    if (!prompt) return;

    setRunning(true);
    setErrorMsg(null);
    setWorkflowFeedback(null);
    setAiResult(null);

    try {
      let contextSummary = '';

      if (selectedId === 'doctor-unavailable') {
        const targetDoc =
          doctors.find((d) => d.name === 'Dr. Sanjay Mehta') ?? doctors.find((d) => d.active) ?? doctors[0];
        if (targetDoc) {
          const generated = triggerDoctorUnavailableRecovery(targetDoc.id);
          setActiveProposals(generated);
          contextSummary = `Doctor ${targetDoc.name} became unavailable. ${generated.length} affected appointment(s) were matched with alternative specialist ${generated[0]?.suggestedDoctor ?? 'Dr. Meera Iyer'} for patient confirmation.`;
          setWorkflowFeedback(
            `Autonomous Scheduling Engine found ${generated.length} affected booking(s) for ${targetDoc.name} and prepared alternative slot offers below.`
          );
        }
      } else if (selectedId === 'call-disconnected') {
        const existingDisconnected = recoverySessions.find((s) => s.status === 'disconnected');
        const checkpoint = existingDisconnected ?? disconnectConversation('PT-4821');
        if (checkpoint) {
          setActiveCheckpoint(checkpoint);
          contextSummary = `Saved Session ${checkpoint.id} for ${checkpoint.patientName} (${checkpoint.patientId}): Department=${checkpoint.department}, Doctor=${checkpoint.doctor}, Stage=${checkpoint.stage}. Summary: ${checkpoint.summary}`;
          setWorkflowFeedback(
            `Context Recovery Engine loaded checkpoint ${checkpoint.id} (${checkpoint.stage}). Click "Commit Resumed Call" below to restore the live thread.`
          );
        }
      } else if (selectedId === 'waitlist-backfill') {
        const targetAppt =
          appointments.find((a) => a.id === 'APT-3012' && a.status !== 'Cancelled') ??
          appointments.find((a) => a.status === 'Confirmed' || a.status === 'Pending');
        if (targetAppt) {
          const offered = cancelAppointmentWithWaitlist(targetAppt.id);
          setActiveWaitlistOffer(offered);
          contextSummary = offered
            ? `Appointment ${targetAppt.id} (${targetAppt.department}, ${targetAppt.dateTimeLabel}) was cancelled. Vacant slot offered to priority waitlist patient ${offered.patientName} (${offered.patientId}) with transactional double-booking lock.`
            : `Appointment ${targetAppt.id} cancelled; no waiting patients available.`;
          setWorkflowFeedback(
            offered
              ? `Vacant slot ${targetAppt.dateTimeLabel} offered to top waitlisted patient ${offered.patientName}. Confirm transactional booking below.`
              : `Appointment ${targetAppt.id} cancelled.`
          );
        }
      }

      const result = await runAIReceptionistTurn({
        message: prompt,
        languageHint: selectedScenario.languageHint,
        scenarioType: selectedId,
        contextSummary,
        patientName: selectedScenario.patientName,
      });

      setAiResult(result);
      recordSimulationOutcome({
        scenarioId: selectedId,
        scenarioTitle: selectedScenario.title,
        incomingEvent: prompt,
        patientName: selectedScenario.patientName,
        aiResult: result,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleClaimOffer = async (entryId: string) => {
    const res = await claimWaitlistOffer(entryId);
    setWorkflowFeedback(res.message);
    if (res.ok) {
      setActiveWaitlistOffer((prev) => (prev ? { ...prev, status: 'booked' } : null));
    }
  };

  const latestProposals =
    activeProposals.length > 0
      ? rescheduleProposals.filter((p) => activeProposals.some((ap) => ap.id === p.id))
      : rescheduleProposals.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
              AI Simulation Lab
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-[11px] font-semibold">
              Hospital Digital Twin Sandbox
            </span>
            {cloudSynced && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[11px] font-semibold">
                <AppIcon name="cloud" className="w-3.5 h-3.5" />
                Firestore Synced
              </span>
            )}
          </div>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Stress-test MedCore’s deterministic safety rules, Gemini multilingual reasoning, hallucination guardrails, context recovery, and autonomous scheduling live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowKB((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-card border border-outline text-on-surface font-label text-[13px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
          >
            <AppIcon name="verified_user" className="w-4 h-4 text-secondary" />
            <span>{showKB ? 'Hide Verified KB' : `Verified KB (${VERIFIED_HOSPITAL_KNOWLEDGE.length})`}</span>
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-dark-navy text-on-dark-navy font-label text-[13px] font-semibold hover:bg-primary transition-colors whitespace-nowrap"
            >
              <AppIcon name="cloud" className="w-4 h-4" />
              <span>{signingIn ? 'Connecting...' : 'Sign in to Sync Firestore'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Optional Collapsible Verified Knowledge Base Drawer */}
      {showKB && (
        <section className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-[16px] font-semibold text-dark-navy">
                Verified St. Jude Medical Knowledge Base (RAG Grounding Source)
              </h2>
              <p className="text-[12px] text-on-surface-muted">
                MedCore AI only answers hospital questions verified in these records. Any unverified query triggers the Hallucination Prevention Engine and routes to a human receptionist.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredKB.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-primary">
                    {item.id} · {item.category}
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-muted">
                    {item.verifiedDate}
                  </span>
                </div>
                <h3 className="font-title text-[13.5px] font-semibold text-dark-navy">
                  {item.title}
                </h3>
                <p className="text-[12px] leading-[18px] text-on-surface-subtle">{item.content}</p>
                <span className="text-[11px] font-medium text-secondary mt-auto pt-1">
                  Source: {item.sourceDoc}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Sandbox Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Scenario Selector & Event Trigger (5 cols) */}
        <section className="xl:col-span-5 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-5">
          <div>
            <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
              1. Choose a Failure or Edge-Case Scenario
            </h2>
            <p className="text-[12px] text-on-surface-muted mt-0.5">
              Each scenario tests real AI decision logic and propagates live updates across the hospital workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
            {filteredScenarios.length === 0 ? (
              <p className="text-[13px] text-on-surface-muted p-4 bg-surface rounded-lg border border-outline-subtle">
                No scenarios match your search query.
              </p>
            ) : (
            filteredScenarios.map((sc) => {
              const active = sc.id === selectedId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc)}
                  className={`p-3.5 rounded-lg border text-left transition-all flex items-start gap-3 ${
                    active
                      ? 'bg-primary-container/50 border-primary shadow-sm'
                      : 'bg-surface border-outline-subtle hover:bg-surface-subtle'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      sc.id === 'emergency'
                        ? 'bg-critical-container text-critical'
                        : active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-card text-dark-navy border border-outline-subtle'
                    }`}
                  >
                    <AppIcon name={sc.icon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-title text-[14px] font-semibold text-dark-navy leading-snug">
                        {sc.title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-card border border-outline-subtle font-label text-[10px] font-semibold text-on-surface-muted whitespace-nowrap shrink-0">
                        {sc.tag}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-muted mt-1 leading-[17px]">
                      {sc.description}
                    </p>
                  </div>
                </button>
              );
            })
            )}
          </div>

          {/* Incoming Event Input */}
          <div className="flex flex-col gap-2 pt-2 border-t border-outline-subtle">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sim-incoming-event"
                className="font-title text-[14px] font-semibold text-dark-navy"
              >
                2. Simulated Incoming Event
              </label>
              <button
                type="button"
                onClick={handleVoiceInput}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-[11px] font-semibold transition-colors ${
                  listening
                    ? 'bg-critical text-on-critical animate-pulse'
                    : 'bg-surface border border-outline-subtle text-dark-navy hover:bg-surface-subtle'
                }`}
              >
                <AppIcon name="mic" className="w-3.5 h-3.5" />
                <span>{listening ? 'Listening...' : 'Voice Input'}</span>
              </button>
            </div>
            <textarea
              id="sim-incoming-event"
              rows={3}
              value={incomingEvent}
              onChange={(e) => setIncomingEvent(e.target.value)}
              placeholder="Enter any patient statement in English, Hindi, or Kannada, or trigger a hospital event..."
              className="w-full rounded-lg bg-surface border border-outline-subtle p-3 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {voiceNote && <p className="text-[12px] text-on-warning-container">{voiceNote}</p>}
          </div>

          <button
            type="button"
            disabled={running || !incomingEvent.trim()}
            onClick={() => void handleRunSimulation()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-primary text-on-primary font-label text-[14px] font-semibold hover:bg-dark-navy disabled:opacity-60 transition-colors"
          >
            <AppIcon name={running ? 'refresh' : 'play'} className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            <span>{running ? 'Running AI Clinical Decision Pipeline...' : 'Run Simulation'}</span>
          </button>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-critical-container border border-critical text-on-critical-container text-[13px]">
              <strong className="font-semibold">AI Service Notice:</strong> {errorMsg}
            </div>
          )}
        </section>

        {/* RIGHT: Live Decision Output & Interactive Action Execution (7 cols) */}
        <section className="xl:col-span-7 flex flex-col gap-5 min-w-0">
          {/* Result Inspector Card */}
          <div className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline-subtle">
              <div>
                <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
                  Live AI Decision &amp; Safety Inspector
                </h2>
                <p className="text-[12px] text-on-surface-muted mt-0.5">
                  Real-time Gemini reasoning + deterministic clinical safety layer + audit logging
                </p>
              </div>
              {aiResult && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-surface border border-outline-subtle font-mono text-[11px] font-semibold text-dark-navy">
                    Lang: {aiResult.detectedLanguage}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold ${
                      aiResult.riskTier === 'RED'
                        ? 'bg-critical text-on-critical'
                        : aiResult.riskTier === 'ORANGE'
                        ? 'bg-urgent text-on-urgent'
                        : aiResult.riskTier === 'YELLOW'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    Tier: {aiResult.riskTier}
                  </span>
                </div>
              )}
            </div>

            {!aiResult && !running && (
              <div className="py-10 px-4 text-center bg-surface rounded-lg border border-dashed border-outline flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center">
                  <AppIcon name="science" className="w-6 h-6" />
                </div>
                <div className="max-w-md">
                  <p className="font-title text-[15px] font-semibold text-dark-navy">
                    Ready to simulate "{selectedScenario.title}"
                  </p>
                  <p className="text-[13px] text-on-surface-muted mt-1">
                    Click <strong>Run Simulation</strong> to execute the live Gemini pipeline, deterministic clinical safety checks, knowledge-base grounding, and automated hospital workflows.
                  </p>
                </div>
              </div>
            )}

            {running && (
              <div className="py-10 px-4 text-center bg-surface rounded-lg flex flex-col items-center gap-3">
                <AppIcon name="refresh" className="w-7 h-7 text-primary animate-spin" />
                <p className="font-title text-[14px] font-semibold text-dark-navy">
                  Evaluating deterministic safety rules, verified KB grounding &amp; Gemini response...
                </p>
              </div>
            )}

            {aiResult && (
              <div className="flex flex-col gap-4">
                {/* Guardrail Status Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div
                    className={`p-3 rounded-lg border ${
                      aiResult.emergencyDetected
                        ? 'bg-critical-container border-critical text-on-critical-container'
                        : 'bg-surface border-outline-subtle text-dark-navy'
                    }`}
                  >
                    <span className="font-label text-[11px] font-semibold uppercase block opacity-80">
                      Emergency Safety Layer
                    </span>
                    <span className="font-title text-[14px] font-bold mt-0.5 block">
                      {aiResult.emergencyDetected ? 'RED BYPASS TRIGGERED' : 'No Acute Red Flag'}
                    </span>
                  </div>

                  <div
                    className={`p-3 rounded-lg border ${
                      aiResult.hallucinationBlocked
                        ? 'bg-warning-container border-warning text-on-warning-container'
                        : 'bg-success-container/60 border-success/40 text-on-success-container'
                    }`}
                  >
                    <span className="font-label text-[11px] font-semibold uppercase block opacity-80">
                      Hallucination Prevention
                    </span>
                    <span className="font-title text-[14px] font-bold mt-0.5 block">
                      {aiResult.hallucinationBlocked
                        ? 'Blocked → Human Handover'
                        : 'Verified Hospital KB'}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg border bg-primary-container/40 border-primary/30 text-dark-navy">
                    <span className="font-label text-[11px] font-semibold uppercase block text-on-primary-container">
                      Autonomous Action
                    </span>
                    <span className="font-mono text-[12.5px] font-bold mt-0.5 block truncate">
                      {aiResult.recommendedAction}
                    </span>
                  </div>
                </div>

                {/* Explainable Emergency Quote Highlight */}
                {aiResult.emergencyDetected && (
                  <div className="p-4 rounded-lg bg-critical-container/80 border border-critical flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-title text-[13.5px] font-bold text-on-critical-container">
                        <AppIcon name="emergency" className="w-4 h-4 text-critical" />
                        Explainable Emergency Trigger Extracted (Zero AI Diagnosis)
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveScreen('emergencies')}
                        className="px-2.5 py-1 rounded bg-critical text-on-critical font-label text-[11px] font-semibold hover:bg-on-critical-container transition-colors"
                      >
                        Open Emergency Queue →
                      </button>
                    </div>
                    <blockquote className="p-2.5 rounded bg-surface-card border border-critical/30 font-mono text-[12.5px] text-dark-navy">
                      Trigger Statement: “{aiResult.triggerStatement || incomingEvent}”
                    </blockquote>
                    <p className="text-[12px] text-on-critical-container">
                      <strong>Escalation Reason:</strong> {aiResult.escalationReason}
                    </p>
                  </div>
                )}

                {/* Patient Reply + Standardized English Summary */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-primary-container/30 border border-primary/20 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[12px] font-semibold text-on-primary-container">
                        AI Reply to Caller ({aiResult.detectedLanguage})
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(aiResult.replyToPatient, aiResult.detectedLanguage)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card border border-outline-subtle text-[11px] font-semibold text-primary hover:bg-surface"
                      >
                        <AppIcon name="volume" className="w-3.5 h-3.5" />
                        <span>Speak</span>
                      </button>
                    </div>
                    <p className="text-[13.5px] leading-[20px] text-dark-navy">
                      {aiResult.replyToPatient}
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-2">
                    <span className="font-label text-[12px] font-semibold text-dark-navy">
                      Standardized English Receptionist Summary
                    </span>
                    <p className="text-[13.5px] leading-[20px] text-on-surface">
                      {aiResult.englishSummary}
                    </p>
                    <div className="mt-auto pt-2 border-t border-outline-subtle flex items-center justify-between gap-2 text-[11px] text-on-surface-muted">
                      <span>Intent: {aiResult.detectedIntent}</span>
                      <span className="truncate font-mono">{aiResult.citedSource}</span>
                    </div>
                  </div>
                </div>

                {/* Audit Trail Link */}
                <div className="p-3 rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-on-surface-subtle">
                    <strong>Audit Logged:</strong> {aiResult.auditReason}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveScreen('reports')}
                    className="font-label font-semibold text-primary hover:underline whitespace-nowrap"
                  >
                    Inspect AI Decision Audit Trail →
                  </button>
                </div>
              </div>
            )}

            {/* Interactive Operational Side-Effect Panels */}
            {workflowFeedback && (
              <div className="p-3.5 rounded-lg bg-secondary-container/50 border border-secondary/30 text-on-secondary-container text-[13px] font-medium">
                {workflowFeedback}
              </div>
            )}

            {/* Autonomous Rescheduling Proposals */}
            {selectedId === 'doctor-unavailable' && latestProposals.length > 0 && (
              <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-subtle">
                <h3 className="font-title text-[14px] font-semibold text-dark-navy">
                  Autonomous Rescheduling Offers Generated ({latestProposals.length})
                </h3>
                {latestProposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="p-3.5 rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-[14px] font-semibold text-dark-navy">
                        {prop.patientName} · {prop.appointmentId}
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        Was: {prop.originalDoctor} ({prop.originalSlot}) → Proposed:{' '}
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
                      {prop.status === 'confirmed' ? 'Rescheduled ✓' : 'Confirm Patient Reschedule'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Context Recovery Resume Action */}
            {selectedId === 'call-disconnected' && activeCheckpoint && (
              <div className="p-4 rounded-lg bg-warning-container/40 border border-warning/40 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-title text-[14px] font-semibold text-dark-navy">
                    Saved Checkpoint: {activeCheckpoint.id} ({activeCheckpoint.patientName})
                  </p>
                  <p className="text-[12px] text-on-surface-subtle mt-0.5">
                    {activeCheckpoint.department} · {activeCheckpoint.doctor} · {activeCheckpoint.stage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resumeRecoverySession(activeCheckpoint.id, aiResult?.replyToPatient);
                    setActiveScreen('live-conversations');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-dark-navy whitespace-nowrap"
                >
                  Commit Resumed Call &amp; Open Monitor →
                </button>
              </div>
            )}

            {/* Waitlist Transactional Claim Action */}
            {selectedId === 'waitlist-backfill' && (activeWaitlistOffer || waitlist.length > 0) && (
              <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-subtle">
                <h3 className="font-title text-[14px] font-semibold text-dark-navy">
                  Intelligent Waiting List — Transactional Slot Claim
                </h3>
                {(activeWaitlistOffer ? [activeWaitlistOffer] : waitlist.slice(0, 2)).map((w) => (
                  <div
                    key={w.id}
                    className="p-3.5 rounded-lg bg-surface border border-outline-subtle flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-title text-[14px] font-semibold text-dark-navy">
                        {w.patientName} ({w.patientId}) · {w.priority} Priority
                      </p>
                      <p className="text-[12px] text-on-surface-muted">
                        {w.department} · {w.doctor} · Offered: {w.offeredSlot || w.preferredSlot}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={w.status === 'booked'}
                      onClick={() => void handleClaimOffer(w.id)}
                      className={`px-3.5 py-1.5 rounded-lg font-label text-[12px] font-semibold whitespace-nowrap ${
                        w.status === 'booked'
                          ? 'bg-success-container text-on-success-container cursor-default'
                          : 'bg-primary text-on-primary hover:bg-dark-navy'
                      }`}
                    >
                      {w.status === 'booked' ? 'Atomically Booked ✓' : 'Claim Vacant Slot (Locked)'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Simulation Runs Log */}
          <div className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-[15px] font-semibold text-dark-navy">
                Recent Sandbox Runs ({simulationRuns.length})
              </h3>
              <button
                type="button"
                onClick={() => setActiveScreen('reports')}
                className="font-label text-[12px] font-semibold text-primary hover:underline"
              >
                Full Audit Trail
              </button>
            </div>
            {simulationRuns.length === 0 ? (
              <p className="text-[13px] text-on-surface-muted">
                No simulations run in this session yet. Trigger any scenario on the left to watch MedCore’s live decision log populate.
              </p>
            ) : (
              <div className="divide-y divide-outline-subtle">
                {simulationRuns.slice(0, 5).map((run) => (
                  <div key={run.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-dark-navy">
                          {run.id}
                        </span>
                        <span className="font-title text-[13px] font-semibold text-dark-navy">
                          {run.scenarioTitle}
                        </span>
                        {run.escalated && (
                          <span className="px-2 py-0.5 rounded-full bg-critical-container text-on-critical-container font-label text-[10px] font-semibold">
                            Escalated / Guarded
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-on-surface-muted mt-0.5 truncate">
                        {run.decision}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-muted whitespace-nowrap shrink-0">
                      {run.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
