import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  INITIAL_ACTIVITIES,
  INITIAL_APPOINTMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CALL_HISTORY,
  INITIAL_CONVERSATIONS,
  INITIAL_DEPARTMENTS,
  INITIAL_DOCTORS,
  INITIAL_ESCALATIONS,
  INITIAL_INBOX_TASKS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PATIENTS,
  INITIAL_RECOVERY_SESSIONS,
  INITIAL_SETTINGS,
  INITIAL_SIMULATION_RUNS,
  INITIAL_WAITLIST,
} from '../data/initialData';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ActivityItem,
  AIReceptionistTurnResult,
  AppointmentRecord,
  AuditLogEntry,
  CallHistoryRecord,
  DepartmentRecord,
  DoctorRecord,
  EscalationCase,
  InboxState,
  InboxTask,
  LiveConversation,
  NavScreenId,
  NotificationItem,
  PatientRecord,
  RecoverySession,
  RescheduleProposal,
  SimulationRunRecord,
  SystemSettings,
  WaitlistEntry,
} from '../types/hospital';
import { useAuth } from './AuthContext';

interface HospitalState {
  conversations: LiveConversation[];
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  escalations: EscalationCase[];
  inboxTasks: InboxTask[];
  callHistory: CallHistoryRecord[];
  doctors: DoctorRecord[];
  departments: DepartmentRecord[];
  notifications: NotificationItem[];
  activities: ActivityItem[];
  settings: SystemSettings;
  recoverySessions: RecoverySession[];
  auditLogs: AuditLogEntry[];
  waitlist: WaitlistEntry[];
  rescheduleProposals: RescheduleProposal[];
  simulationRuns: SimulationRunRecord[];
}

interface HospitalContextValue extends HospitalState {
  activeScreen: NavScreenId;
  previousScreen: NavScreenId;
  setActiveScreen: (screen: NavScreenId) => void;
  selectedConversationId: string;
  setSelectedConversationId: (id: string) => void;
  openConversationDetail: (idOrPatientName: string) => void;
  goBackFromConversation: () => void;
  selectedPatientId: string;
  setSelectedPatientId: (id: string) => void;
  overviewModalConvId: string | null;
  setOverviewModalConvId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  cloudSynced: boolean;

  // Derived metrics
  unreadNotificationCount: number;
  activeEmergencyCount: number;
  pendingInboxCount: number;
  activeLiveCount: number;
  totalCallsToday: number;
  appointmentsBookedToday: number;
  pendingRequestsCount: number;
  humanEscalationsCount: number;
  disconnectedSessionsCount: number;

  // Existing actions
  markAllNotificationsRead: () => void;
  takeOverConversation: (id: string) => void;
  sendReceptionistMessage: (id: string, text: string) => void;
  updateConversationNotes: (id: string, notes: string) => void;
  performConversationAction: (id: string, action: 'transfer' | 'flag' | 'resolve') => void;
  addAppointment: (input: {
    patientName: string;
    department: string;
    doctor: string;
    dateTimeLabel: string;
    dateKey: string;
    source?: AppointmentRecord['source'];
  }) => void;
  updateAppointmentStatus: (id: string, status: AppointmentRecord['status']) => void;
  resolveEscalation: (id: string, actionLabel?: string) => void;
  acknowledgeEscalation: (id: string) => void;
  acceptInboxTask: (id: string) => void;
  resolveInboxTask: (id: string) => void;
  addInboxNote: (id: string, note: string) => void;
  toggleDoctorStatus: (id: string) => void;
  updatePatientNotes: (id: string, notes: string) => void;
  updateSettings: (next: SystemSettings) => void;
  navigateToConversation: (patientId: string) => void;
  navigateToPatient: (patientId: string) => void;
  resetDemoData: () => void;

  // New intelligent reception engines
  disconnectConversation: (convId: string) => RecoverySession | null;
  resumeRecoverySession: (sessionId: string, resumeGreeting?: string) => void;
  triggerDoctorUnavailableRecovery: (doctorId: string) => RescheduleProposal[];
  confirmRescheduleProposal: (proposalId: string) => void;
  cancelAppointmentWithWaitlist: (appointmentId: string) => WaitlistEntry | null;
  claimWaitlistOffer: (entryId: string) => Promise<{ ok: boolean; message: string }>;
  addAuditLog: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  overrideAuditLog: (id: string, overrideReason: string) => void;
  appendLiveAITurn: (convId: string, patientText: string, aiResult: AIReceptionistTurnResult) => void;
  recordSimulationOutcome: (input: {
    scenarioId: string;
    scenarioTitle: string;
    incomingEvent: string;
    patientName: string;
    aiResult: AIReceptionistTurnResult;
  }) => void;
}

const STORAGE_KEY = 'medcore_hospital_state_v2';

const defaultState: HospitalState = {
  conversations: INITIAL_CONVERSATIONS,
  patients: INITIAL_PATIENTS,
  appointments: INITIAL_APPOINTMENTS,
  escalations: INITIAL_ESCALATIONS,
  inboxTasks: INITIAL_INBOX_TASKS,
  callHistory: INITIAL_CALL_HISTORY,
  doctors: INITIAL_DOCTORS,
  departments: INITIAL_DEPARTMENTS,
  notifications: INITIAL_NOTIFICATIONS,
  activities: INITIAL_ACTIVITIES,
  settings: INITIAL_SETTINGS,
  recoverySessions: INITIAL_RECOVERY_SESSIONS,
  auditLogs: INITIAL_AUDIT_LOGS,
  waitlist: INITIAL_WAITLIST,
  rescheduleProposals: [],
  simulationRuns: INITIAL_SIMULATION_RUNS,
};

function isNonEmptyArray<T>(val: unknown): val is T[] {
  return Array.isArray(val) && val.length > 0;
}

function clampStr(value: string, max: number, fallback = 'N/A'): string {
  const clean = value.trim();
  if (!clean) return fallback.slice(0, max);
  return clean.slice(0, max);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned || `id-${Date.now()}`;
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getNextAppointmentId(appointments: AppointmentRecord[]): string {
  const maxNum = appointments.reduce((max, appt) => {
    const match = /^APT-(\d+)$/.exec(appt.id);
    const num = match ? Number(match[1]) : 0;
    return num > max ? num : max;
  }, 3014);
  return `APT-${maxNum + 1}`;
}

function loadInitialState(): HospitalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<HospitalState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultState;
    return {
      conversations: isNonEmptyArray(parsed.conversations)
        ? parsed.conversations
        : defaultState.conversations,
      patients: isNonEmptyArray(parsed.patients) ? parsed.patients : defaultState.patients,
      appointments: Array.isArray(parsed.appointments)
        ? parsed.appointments
        : defaultState.appointments,
      escalations: isNonEmptyArray(parsed.escalations)
        ? parsed.escalations
        : defaultState.escalations,
      inboxTasks: Array.isArray(parsed.inboxTasks) ? parsed.inboxTasks : defaultState.inboxTasks,
      callHistory: isNonEmptyArray(parsed.callHistory)
        ? parsed.callHistory
        : defaultState.callHistory,
      doctors: isNonEmptyArray(parsed.doctors) ? parsed.doctors : defaultState.doctors,
      departments: isNonEmptyArray(parsed.departments)
        ? parsed.departments
        : defaultState.departments,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : defaultState.notifications,
      activities: Array.isArray(parsed.activities) ? parsed.activities : defaultState.activities,
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? { ...defaultState.settings, ...parsed.settings }
          : defaultState.settings,
      recoverySessions: Array.isArray(parsed.recoverySessions)
        ? parsed.recoverySessions
        : defaultState.recoverySessions,
      auditLogs: isNonEmptyArray(parsed.auditLogs) ? parsed.auditLogs : defaultState.auditLogs,
      waitlist: Array.isArray(parsed.waitlist) ? parsed.waitlist : defaultState.waitlist,
      rescheduleProposals: Array.isArray(parsed.rescheduleProposals)
        ? parsed.rescheduleProposals
        : [],
      simulationRuns: Array.isArray(parsed.simulationRuns) ? parsed.simulationRuns : [],
    };
  } catch {
    return defaultState;
  }
}

const HospitalContext = createContext<HospitalContextValue | null>(null);

export const HospitalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const [state, setState] = useState<HospitalState>(loadInitialState);
  const [activeScreen, setActiveScreenState] = useState<NavScreenId>('overview');
  const [previousScreen, setPreviousScreen] = useState<NavScreenId>('overview');
  const [selectedConversationId, setSelectedConversationId] = useState<string>('PT-4821');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('PT-4821');
  const [overviewModalConvId, setOverviewModalConvId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cloudSynced, setCloudSynced] = useState(false);

  const verifiedUid = authReady && user?.emailVerified ? user.uid : null;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // One-time bounded Firestore hydration when authenticated with verified email
  useEffect(() => {
    if (!verifiedUid) {
      setCloudSynced(false);
      return;
    }

    let cancelled = false;
    const hydrateFromFirestore = async () => {
      try {
        const [sessSnap, auditSnap, wlSnap, simSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'recoverySessions'),
              where('ownerId', '==', verifiedUid),
              limit(25)
            )
          ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'recoverySessions')),
          getDocs(
            query(collection(db, 'auditLogs'), where('ownerId', '==', verifiedUid), limit(25))
          ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'auditLogs')),
          getDocs(
            query(collection(db, 'waitlistEntries'), where('ownerId', '==', verifiedUid), limit(25))
          ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'waitlistEntries')),
          getDocs(
            query(collection(db, 'simulationRuns'), where('ownerId', '==', verifiedUid), limit(25))
          ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'simulationRuns')),
        ]);

        if (cancelled) return;

        const cloudSessions: RecoverySession[] = sessSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            patientId: String(v.patientId ?? 'PT-0000'),
            patientName: String(v.patientName ?? 'Patient'),
            department: String(v.department ?? 'General Medicine'),
            doctor: String(v.doctor ?? 'On-Call'),
            stage: String(v.stage ?? 'Saved Session'),
            language: (v.language as RecoverySession['language']) ?? 'English',
            summary: String(v.summary ?? ''),
            status: (v.status as RecoverySession['status']) ?? 'disconnected',
            savedAt: 'Cloud Synced',
            syncedToCloud: true,
          };
        });

        const cloudAudits: AuditLogEntry[] = auditSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            timestamp: 'Cloud Synced',
            actionType: String(v.actionType ?? 'AI_ACTION'),
            patientId: String(v.patientId ?? 'PT-0000'),
            reason: String(v.reason ?? ''),
            source: String(v.source ?? 'Verified KB'),
            executionStatus: (v.executionStatus as AuditLogEntry['executionStatus']) ?? 'executed',
            overrideReason: typeof v.overrideReason === 'string' ? v.overrideReason : undefined,
            syncedToCloud: true,
          };
        });

        const cloudWaitlist: WaitlistEntry[] = wlSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            patientId: String(v.patientId ?? 'PT-0000'),
            patientName: String(v.patientName ?? 'Patient'),
            department: String(v.department ?? 'Cardiology'),
            doctor: String(v.doctor ?? 'Dr. Sanjay Mehta'),
            preferredSlot: String(v.preferredSlot ?? 'Next Available'),
            priority: (v.priority as WaitlistEntry['priority']) ?? 'Standard',
            status: (v.status as WaitlistEntry['status']) ?? 'waiting',
            syncedToCloud: true,
          };
        });

        const cloudSims: SimulationRunRecord[] = simSnap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            scenarioId: String(v.scenarioId ?? 'custom'),
            scenarioTitle: String(v.scenarioTitle ?? 'Simulation'),
            incomingEvent: String(v.incomingEvent ?? ''),
            decision: String(v.decision ?? ''),
            escalated: Boolean(v.escalated),
            timestamp: 'Cloud Synced',
            syncedToCloud: true,
          };
        });

        setState((prev) => ({
          ...prev,
          recoverySessions:
            cloudSessions.length > 0
              ? [
                  ...cloudSessions,
                  ...prev.recoverySessions.filter((s) => !cloudSessions.some((c) => c.id === s.id)),
                ]
              : prev.recoverySessions,
          auditLogs:
            cloudAudits.length > 0
              ? [
                  ...cloudAudits,
                  ...prev.auditLogs.filter((a) => !cloudAudits.some((c) => c.id === a.id)),
                ]
              : prev.auditLogs,
          waitlist:
            cloudWaitlist.length > 0
              ? [
                  ...cloudWaitlist,
                  ...prev.waitlist.filter((w) => !cloudWaitlist.some((c) => c.id === w.id)),
                ]
              : prev.waitlist,
          simulationRuns:
            cloudSims.length > 0
              ? [
                  ...cloudSims,
                  ...prev.simulationRuns.filter((r) => !cloudSims.some((c) => c.id === r.id)),
                ]
              : prev.simulationRuns,
        }));
        setCloudSynced(true);
      } catch (err) {
        console.error('Firestore hydration warning:', err);
      }
    };

    void hydrateFromFirestore();
    return () => {
      cancelled = true;
    };
  }, [verifiedUid]);

  // Firestore write helpers adhering strictly to firebase-blueprint.json & firestore.rules
  const persistAuditLogToCloud = async (entry: AuditLogEntry) => {
    if (!verifiedUid) return;
    const docId = sanitizeId(entry.id);
    try {
      await setDoc(doc(db, 'auditLogs', docId), {
        ownerId: verifiedUid,
        actionType: clampStr(entry.actionType, 80, 'AI_ACTION'),
        patientId: sanitizeId(entry.patientId).slice(0, 32),
        reason: clampStr(entry.reason, 400, 'Automated decision logged'),
        source: clampStr(entry.source, 160, 'Verified Hospital KB'),
        executionStatus: entry.executionStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `auditLogs/${docId}`);
    }
  };

  const persistRecoverySessionToCloud = async (session: RecoverySession) => {
    if (!verifiedUid) return;
    const docId = sanitizeId(session.id);
    try {
      await setDoc(doc(db, 'recoverySessions', docId), {
        ownerId: verifiedUid,
        patientId: sanitizeId(session.patientId).slice(0, 32),
        patientName: clampStr(session.patientName, 100, 'Patient'),
        department: clampStr(session.department, 80, 'General Medicine'),
        doctor: clampStr(session.doctor, 100, 'On-Call'),
        stage: clampStr(session.stage, 100, 'Disconnected'),
        language: session.language,
        summary: clampStr(session.summary, 600, 'Saved session checkpoint'),
        status: session.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `recoverySessions/${docId}`);
    }
  };

  const persistSimulationRunToCloud = async (run: SimulationRunRecord) => {
    if (!verifiedUid) return;
    const docId = sanitizeId(run.id);
    try {
      await setDoc(doc(db, 'simulationRuns', docId), {
        ownerId: verifiedUid,
        scenarioId: sanitizeId(run.scenarioId).slice(0, 64),
        scenarioTitle: clampStr(run.scenarioTitle, 120, 'Digital Twin Test'),
        incomingEvent: clampStr(run.incomingEvent, 600, 'Incoming event'),
        decision: clampStr(run.decision, 600, 'Decision processed'),
        escalated: Boolean(run.escalated),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `simulationRuns/${docId}`);
    }
  };

  const setActiveScreen = (screen: NavScreenId) => {
    if (activeScreen !== 'conversation-detail' && screen === 'conversation-detail') {
      setPreviousScreen(activeScreen);
    }
    setActiveScreenState(screen);
    setSearchQuery('');
  };

  const prependActivity = (
    activities: ActivityItem[],
    title: string,
    description: string,
    icon: string,
    variant: ActivityItem['variant']
  ): ActivityItem[] => {
    return [
      {
        id: `act-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        title,
        description,
        time: nowTimeStr(),
        icon,
        variant,
      },
      ...activities,
    ].slice(0, 15);
  };

  const addAuditLog: HospitalContextValue['addAuditLog'] = (entry) => {
    const newEntry: AuditLogEntry = {
      ...entry,
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      syncedToCloud: Boolean(verifiedUid),
    };
    setState((prev) => ({
      ...prev,
      auditLogs: [newEntry, ...prev.auditLogs].slice(0, 40),
    }));
    void persistAuditLogToCloud(newEntry);
  };

  const overrideAuditLog = (id: string, overrideReason: string) => {
    const cleanReason = clampStr(overrideReason, 300, 'Supervisor clinical override applied');
    setState((prev) => ({
      ...prev,
      auditLogs: prev.auditLogs.map((a) =>
        a.id === id ? { ...a, executionStatus: 'overridden', overrideReason: cleanReason } : a
      ),
      activities: prependActivity(
        prev.activities,
        `Human override logged (${id})`,
        cleanReason,
        'policy',
        'warning'
      ),
    }));

    if (verifiedUid) {
      const target = state.auditLogs.find((a) => a.id === id);
      if (target?.syncedToCloud) {
        const docId = sanitizeId(id);
        void updateDoc(doc(db, 'auditLogs', docId), {
          executionStatus: 'overridden',
          overrideReason: cleanReason,
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, `auditLogs/${docId}`));
      }
    }
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  const takeOverConversation = (id: string) => {
    setState((prev) => {
      const target = prev.conversations.find((c) => c.id === id);
      if (!target) return prev;
      return {
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== id) return c;
          const alreadyHandedOver = c.isHumanActive;
          return {
            ...c,
            stage: 'Human Receptionist Active',
            stageStep: 5,
            isHumanActive: true,
            disconnected: false,
            statusFilter: 'handover',
            badgeLabel: 'Human Active',
            badgeVariant: 'warning',
            aiStatusText: 'Human Receptionist Active',
            messages: alreadyHandedOver
              ? c.messages
              : [
                  ...c.messages,
                  {
                    id: `m-${Date.now()}`,
                    sender: 'System Handover · Now',
                    isAI: true,
                    isSystem: true,
                    text: 'AI autonomous handling paused. Dr. Elena Rostova is now in control with full patient context preserved.',
                  },
                ],
          };
        }),
        activities: prependActivity(
          prev.activities,
          `Human receptionist took over — ${target.name}`,
          `Dr. Elena Rostova assumed live control for ${target.id} with context preserved.`,
          'support_agent',
          'warning'
        ),
      };
    });
  };

  const sendReceptionistMessage = (id: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          messages: [
            ...c.messages,
            {
              id: `m-${Date.now()}`,
              sender: 'Dr. Elena Rostova · Now',
              isAI: false,
              text: trimmed,
            },
          ],
        };
      }),
    }));
  };

  const updateConversationNotes = (id: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => (c.id === id ? { ...c, staffNotes: notes } : c)),
    }));
  };

  const performConversationAction = (id: string, action: 'transfer' | 'flag' | 'resolve') => {
    setState((prev) => {
      const target = prev.conversations.find((c) => c.id === id);
      if (!target) return prev;

      if (action === 'transfer') {
        const alreadyInInbox = prev.inboxTasks.some(
          (t) => t.patientId === id && t.state !== 'Completed'
        );
        const newInbox: InboxTask[] = alreadyInInbox
          ? prev.inboxTasks
          : [
              {
                id: `INB-${Math.floor(300 + Math.random() * 600)}`,
                patientId: target.id,
                patientName: target.name,
                meta: `Transferred Now · ${target.phone}`,
                priorityBadge: target.statusFilter === 'emergency' ? 'RED Priority' : 'Normal',
                priorityVariant: target.statusFilter === 'emergency' ? 'warning' : 'primary',
                reason: `Reason: Transferred from Live AI Monitor (${target.department}).`,
                aiSummary: `AI Summary: ${target.concern}`,
                state: 'Pending',
                hasLiveCall: true,
              },
              ...prev.inboxTasks,
            ];
        return {
          ...prev,
          inboxTasks: newInbox,
          conversations: prev.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  stage: 'Transferred to Desk 2',
                  statusFilter: 'handover',
                  aiStatusText: 'Transferred to Desk 2',
                }
              : c
          ),
          activities: prependActivity(
            prev.activities,
            `Transferred to Desk 2 — ${target.name}`,
            `Context preserved and routed to Human Receptionist Inbox.`,
            'swap_horiz',
            'warning'
          ),
        };
      }

      if (action === 'flag') {
        return {
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  escalationStatus: 'Flagged for Supervisor Review',
                  badgeLabel: 'Flagged',
                  badgeVariant: 'warning',
                }
              : c
          ),
          activities: prependActivity(
            prev.activities,
            `Case flagged for review — ${target.name}`,
            `Conversation ${target.id} marked for operational quality follow-up.`,
            'flag',
            'warning'
          ),
        };
      }

      return {
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === id
            ? {
                ...c,
                isResolved: true,
                stage: 'Resolved',
                stageStep: 5,
                badgeLabel: 'Resolved',
                badgeVariant: 'success',
                aiStatusText: 'Completed',
              }
            : c
        ),
        activities: prependActivity(
          prev.activities,
          `Conversation resolved — ${target.name}`,
          `Session ${target.id} marked completed by Dr. Elena Rostova.`,
          'task_alt',
          'success'
        ),
      };
    });
  };

  // Feature 1: AI Context Recovery Engine
  const disconnectConversation = (convId: string): RecoverySession | null => {
    const conv = state.conversations.find((c) => c.id === convId);
    if (!conv) return null;

    const session: RecoverySession = {
      id: `SESS-${Math.floor(7900 + Math.random() * 900)}`,
      patientId: conv.id,
      patientName: conv.name,
      department: conv.department,
      doctor: conv.doctor,
      stage: `Step ${conv.stageStep} · ${conv.stage}`,
      language: conv.detectedLanguage ?? 'English',
      summary: `${conv.summary} Preferred slot: ${conv.preference}. Context checkpoint saved on sudden disconnect.`,
      status: 'disconnected',
      savedAt: nowTimeStr(),
      syncedToCloud: Boolean(verifiedUid),
    };

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'CONTEXT_CHECKPOINT_SAVED',
      patientId: conv.id,
      reason: `Call disconnected at ${session.stage}; structured memory snapshot persisted for seamless resume.`,
      source: verifiedUid ? 'Firestore Session State + Context Engine' : 'Session State Engine',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              disconnected: true,
              badgeLabel: 'Disconnected · Saved',
              badgeVariant: 'warning',
              aiStatusText: 'Session Checkpoint Saved',
              messages: [
                ...c.messages,
                {
                  id: `m-disc-${Date.now()}`,
                  sender: 'Context Recovery Engine · Now',
                  isAI: true,
                  isSystem: true,
                  text: `Call disconnected unexpectedly. Structured state (${c.department}, ${c.doctor}, ${c.preference}) saved under ${session.id}.`,
                },
              ],
            }
          : c
      ),
      recoverySessions: [session, ...prev.recoverySessions],
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        `Session state saved — ${conv.name}`,
        `Disconnect checkpoint ${session.id} stored for instant reconnection recovery.`,
        'phone_off',
        'warning'
      ),
    }));

    void persistRecoverySessionToCloud(session);
    void persistAuditLogToCloud(auditEntry);
    return session;
  };

  const resumeRecoverySession = (sessionId: string, resumeGreeting?: string) => {
    const sess = state.recoverySessions.find((s) => s.id === sessionId);
    if (!sess) return;

    const greetingText =
      resumeGreeting ||
      `Welcome back, ${sess.patientName}! I restored your previous call (${sess.id}) — we were at "${sess.stage}" for ${sess.department} with ${sess.doctor}. No need to repeat your details; shall I finalize that slot now?`;

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'CONTEXT_RECOVERED',
      patientId: sess.patientId,
      reason: `Verified caller reconnected; resumed session ${sess.id} from ${sess.stage} without re-intake.`,
      source: sess.syncedToCloud ? 'Firestore Session Recovery' : 'Structured Conversation Memory',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => {
      const convExists = prev.conversations.some((c) => c.id === sess.patientId);
      const updatedConversations = convExists
        ? prev.conversations.map((c) =>
            c.id === sess.patientId
              ? {
                  ...c,
                  disconnected: false,
                  badgeLabel: 'Context Resumed',
                  badgeVariant: 'success' as const,
                  aiStatusText: 'Resumed From Checkpoint',
                  messages: [
                    ...c.messages,
                    {
                      id: `m-res-${Date.now()}`,
                      sender: 'AI Receptionist (Recovered) · Now',
                      isAI: true,
                      text: greetingText,
                      citedSource: `Session Checkpoint ${sess.id}`,
                    },
                  ],
                }
              : c
          )
        : [
            {
              id: sess.patientId,
              name: sess.patientName,
              ageStatus: 'Verified Returning Caller',
              phone: '+1 (415) 555-0148',
              department: sess.department,
              doctor: sess.doctor,
              preference: 'Next Available',
              concern: sess.summary,
              summary: sess.summary,
              appointmentStatus: 'Resuming Booking',
              escalationStatus: 'None',
              stage: sess.stage,
              stageStep: 4,
              channel: 'Voice Call Reconnected · Context Restored',
              channelShort: 'Reconnected (00:12)',
              startDuration: `${nowTimeStr()} · 00:12`,
              aiStatusText: 'Resumed From Checkpoint',
              statusFilter: 'ai' as const,
              queuePriority: 'ai' as const,
              badgeLabel: 'Context Resumed',
              badgeVariant: 'success' as const,
              priorityLabel: 'Normal',
              priorityClass: 'text-dark-navy',
              isHumanActive: false,
              detectedLanguage: sess.language,
              staffNotes: `Recovered automatically from ${sess.id}.`,
              messages: [
                {
                  id: `m-res-${Date.now()}`,
                  sender: 'AI Receptionist (Recovered) · Now',
                  isAI: true,
                  text: greetingText,
                  citedSource: `Session Checkpoint ${sess.id}`,
                },
              ],
            },
            ...prev.conversations,
          ];

      return {
        ...prev,
        conversations: updatedConversations,
        recoverySessions: prev.recoverySessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'resumed' } : s
        ),
        auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
        activities: prependActivity(
          prev.activities,
          `Context resumed — ${sess.patientName}`,
          `Caller reconnected and resumed directly at ${sess.stage}.`,
          'refresh',
          'success'
        ),
      };
    });

    if (verifiedUid && sess.syncedToCloud) {
      const docId = sanitizeId(sessionId);
      void updateDoc(doc(db, 'recoverySessions', docId), {
        status: 'resumed',
        stage: clampStr(`Resumed · ${sess.stage}`, 100),
        summary: clampStr(sess.summary, 600),
        updatedAt: serverTimestamp(),
      }).catch((error) =>
        handleFirestoreError(error, OperationType.UPDATE, `recoverySessions/${docId}`)
      );
    }
    void persistAuditLogToCloud(auditEntry);
  };

  // Feature 4: Autonomous Appointment Recovery
  const triggerDoctorUnavailableRecovery = (doctorId: string): RescheduleProposal[] => {
    const docRecord = state.doctors.find((d) => d.id === doctorId);
    if (!docRecord) return [];

    const affectedAppointments = state.appointments.filter(
      (a) =>
        a.doctor === docRecord.name && (a.status === 'Confirmed' || a.status === 'Pending')
    );

    const alternativeDoctor = state.doctors.find(
      (d) =>
        d.id !== docRecord.id &&
        d.active &&
        d.department === docRecord.department &&
        d.capacityBooked < d.capacityTotal
    );

    const suggestedDoctorName = alternativeDoctor
      ? alternativeDoctor.name
      : `On-Call ${docRecord.department} Specialist`;

    const fallbackSlots = ['Dec 12 · 01:30 PM', 'Dec 15 · 11:00 AM', 'Dec 16 · 10:00 AM'];

    const proposals: RescheduleProposal[] = affectedAppointments.map((appt, idx) => ({
      id: `RSCH-${Math.floor(400 + Math.random() * 9000)}-${idx}`,
      appointmentId: appt.id,
      patientName: appt.patientName,
      originalDoctor: docRecord.name,
      originalSlot: appt.dateTimeLabel,
      suggestedDoctor: suggestedDoctorName,
      suggestedSlot: fallbackSlots[idx % fallbackSlots.length],
      department: appt.department,
      status: 'pending-confirmation',
    }));

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'AUTONOMOUS_RECOVERY_TRIGGERED',
      patientId: proposals[0]?.appointmentId ?? doctorId,
      reason: `${docRecord.name} marked unavailable. Identified ${proposals.length} affected patient(s) in ${docRecord.department} and generated alternative slot offers with ${suggestedDoctorName}.`,
      source: 'Autonomous Scheduling Algorithm + Staff Roster',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === doctorId ? { ...d, active: false, timings: 'Unavailable (Emergency Leave)' } : d
      ),
      rescheduleProposals: [
        ...proposals,
        ...prev.rescheduleProposals.filter(
          (p) => !proposals.some((np) => np.appointmentId === p.appointmentId)
        ),
      ],
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        `Autonomous rescheduling triggered — ${docRecord.name}`,
        `Found ${proposals.length} affected appointment(s); alternative slots proposed for patient confirmation.`,
        'event_available',
        'warning'
      ),
    }));

    void persistAuditLogToCloud(auditEntry);
    return proposals;
  };

  const confirmRescheduleProposal = (proposalId: string) => {
    const proposal = state.rescheduleProposals.find((p) => p.id === proposalId);
    if (!proposal || proposal.status === 'confirmed') return;

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'AUTONOMOUS_RESCHEDULE_CONFIRMED',
      patientId: proposal.appointmentId,
      reason: `Patient ${proposal.patientName} confirmed move from ${proposal.originalDoctor} (${proposal.originalSlot}) to ${proposal.suggestedDoctor} (${proposal.suggestedSlot}).`,
      source: 'Autonomous Scheduling Engine · SMS Confirmed',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === proposal.appointmentId
          ? {
              ...a,
              doctor: proposal.suggestedDoctor,
              dateTimeLabel: proposal.suggestedSlot,
              status: 'Confirmed',
              filterStatus: 'Upcoming',
              source: 'AI Receptionist',
            }
          : a
      ),
      rescheduleProposals: prev.rescheduleProposals.map((p) =>
        p.id === proposalId ? { ...p, status: 'confirmed' } : p
      ),
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        `Reschedule confirmed — ${proposal.patientName}`,
        `Moved to ${proposal.suggestedDoctor} (${proposal.suggestedSlot}) with SMS confirmation.`,
        'check_circle',
        'success'
      ),
    }));

    void persistAuditLogToCloud(auditEntry);
  };

  // Feature 6: Intelligent Waiting List (with transactional double-booking guard)
  const cancelAppointmentWithWaitlist = (appointmentId: string): WaitlistEntry | null => {
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return null;

    const candidate =
      state.waitlist.find(
        (w) => w.status === 'waiting' && w.department === appt.department && w.priority === 'High'
      ) ??
      state.waitlist.find((w) => w.status === 'waiting' && w.department === appt.department) ??
      state.waitlist.find((w) => w.status === 'waiting') ??
      null;

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'WAITLIST_SLOT_OFFERED',
      patientId: candidate?.patientId ?? appointmentId,
      reason: candidate
        ? `Vacant ${appt.department} slot (${appt.dateTimeLabel}) from ${appt.id} offered to highest-priority waitlist patient ${candidate.patientName} with double-booking lock.`
        : `Appointment ${appt.id} cancelled; no eligible waitlisted patients currently queued.`,
      source: 'Intelligent Waiting List Queue Engine',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status: 'Cancelled', filterStatus: 'Cancelled' } : a
      ),
      waitlist: candidate
        ? prev.waitlist.map((w) =>
            w.id === candidate.id
              ? {
                  ...w,
                  status: 'offered',
                  doctor: appt.doctor,
                  offeredSlot: appt.dateTimeLabel,
                  preferredSlot: appt.dateTimeLabel,
                }
              : w
          )
        : prev.waitlist,
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        candidate
          ? `Waitlist offer dispatched — ${candidate.patientName}`
          : `Appointment cancelled — ${appt.patientName}`,
        candidate
          ? `Vacant ${appt.department} slot (${appt.dateTimeLabel}) offered to ${candidate.patientName} via SMS.`
          : `${appt.id} (${appt.dateTimeLabel}) marked cancelled.`,
        'waitlist',
        candidate ? 'primary' : 'subtle'
      ),
    }));

    void persistAuditLogToCloud(auditEntry);
    return candidate
      ? { ...candidate, status: 'offered', doctor: appt.doctor, offeredSlot: appt.dateTimeLabel }
      : null;
  };

  const claimWaitlistOffer = async (
    entryId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const entry = state.waitlist.find((w) => w.id === entryId);
    if (!entry) return { ok: false, message: 'Waitlist entry not found.' };
    if (entry.status === 'booked') {
      return { ok: false, message: 'Slot already claimed — double-booking prevented.' };
    }

    const slotLabel = entry.offeredSlot || entry.preferredSlot;
    const alreadyTaken = state.appointments.some(
      (a) =>
        a.doctor === entry.doctor &&
        a.dateTimeLabel === slotLabel &&
        a.status === 'Confirmed'
    );
    if (alreadyTaken) {
      return {
        ok: false,
        message: `Transactional lock prevented double-booking: ${slotLabel} with ${entry.doctor} is already confirmed.`,
      };
    }

    // If signed in with Firestore, run an atomic transaction on the waitlist entry
    if (verifiedUid) {
      const docId = sanitizeId(entryId);
      const ref = doc(db, 'waitlistEntries', docId);
      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists() && snap.data().status === 'booked') {
            throw new Error('DOUBLE_BOOKING_PREVENTED');
          }
          if (snap.exists()) {
            tx.update(ref, {
              status: 'booked',
              preferredSlot: clampStr(slotLabel, 80),
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(ref, {
              ownerId: verifiedUid,
              patientId: sanitizeId(entry.patientId).slice(0, 32),
              patientName: clampStr(entry.patientName, 100),
              department: clampStr(entry.department, 80),
              doctor: clampStr(entry.doctor, 100),
              preferredSlot: clampStr(slotLabel, 80),
              priority: entry.priority,
              status: 'booked',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'DOUBLE_BOOKING_PREVENTED') {
          return { ok: false, message: 'Double-booking prevented by Firestore transaction.' };
        }
        handleFirestoreError(error, OperationType.WRITE, `waitlistEntries/${docId}`);
      }
    }

    const newAppt: AppointmentRecord = {
      id: getNextAppointmentId(state.appointments),
      patientName: entry.patientName,
      contact: '+1 (415) 555-0199',
      department: entry.department,
      doctor: entry.doctor,
      dateKey: '2026-12-12',
      dateTimeLabel: slotLabel,
      source: 'AI Receptionist',
      status: 'Confirmed',
      filterStatus: 'Upcoming',
    };

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: 'WAITLIST_TRANSACTIONAL_BOOKING',
      patientId: entry.patientId,
      reason: `Atomically booked ${entry.patientName} into vacant slot ${slotLabel} with ${entry.doctor}; zero double-booking verified.`,
      source: verifiedUid ? 'Firestore Transaction + Waitlist Queue' : 'Transactional Queue Engine',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      appointments: [newAppt, ...prev.appointments],
      departments: prev.departments.map((d) =>
        d.name.toLowerCase() === entry.department.toLowerCase()
          ? { ...d, enquiriesToday: d.enquiriesToday + 1 }
          : d
      ),
      waitlist: prev.waitlist.map((w) =>
        w.id === entryId ? { ...w, status: 'booked', syncedToCloud: Boolean(verifiedUid) } : w
      ),
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        `Waitlist slot booked — ${entry.patientName}`,
        `Transactional claim confirmed for ${entry.doctor} (${slotLabel}).`,
        'check_circle',
        'success'
      ),
    }));

    void persistAuditLogToCloud(auditEntry);
    return {
      ok: true,
      message: `Booked ${entry.patientName} into ${slotLabel} (${newAppt.id}) with transactional double-booking lock.`,
    };
  };

  // Feature 2, 3, 5: Append a real Gemini AI receptionist turn to a live conversation
  const appendLiveAITurn = (
    convId: string,
    patientText: string,
    aiResult: AIReceptionistTurnResult
  ) => {
    const conv = state.conversations.find((c) => c.id === convId);
    if (!conv) return;

    const auditStatus: AuditLogEntry['executionStatus'] = aiResult.emergencyDetected
      ? 'escalated'
      : aiResult.hallucinationBlocked
      ? 'blocked'
      : 'executed';

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: aiResult.recommendedAction,
      patientId: conv.id,
      reason: aiResult.auditReason || aiResult.englishSummary,
      source: aiResult.citedSource,
      executionStatus: auditStatus,
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => {
      const nextEscalations = aiResult.emergencyDetected
        ? [
            {
              id: `ESC-${Math.floor(200 + Math.random() * 800)}`,
              patientId: conv.id,
              patientName: conv.name,
              phone: conv.phone,
              escalatedAt: `Escalated ${nowTimeStr()}`,
              tier: 'RED' as const,
              tierBadge: 'RED — Critical Emergency',
              statusBadge: 'Active ER Alert',
              reason: `Reason: ${aiResult.escalationReason}`,
              summary: `AI English Summary: ${aiResult.englishSummary}`,
              quote: `“${patientText}”`,
              triggerStatement: aiResult.triggerStatement || patientText,
              safetyRuleMatched: aiResult.deterministicRuleLabel
                ? `Deterministic Safety Rule: ${aiResult.deterministicRuleLabel}`
                : 'Structured Clinical Safety Extraction (Non-Diagnostic)',
              responseStatus: 'Awaiting Acknowledgment' as const,
              department: 'Emergency / Triage',
              assignedStaff: 'Nurse K. Alvarez (ER)',
              statusText: 'Awaiting Staff Acknowledgment',
              resolved: false,
              hasConversation: true,
            },
            ...prev.escalations,
          ]
        : prev.escalations;

      const nextInbox = aiResult.hallucinationBlocked
        ? [
            {
              id: `INB-${Math.floor(300 + Math.random() * 700)}`,
              patientId: conv.id,
              patientName: conv.name,
              meta: `Received ${nowTimeStr()} · Hallucination Guard Triggered`,
              priorityBadge: 'KB Handover',
              priorityVariant: 'warning' as const,
              reason: `Reason: Caller asked for unverified hospital information ("${patientText.slice(0, 90)}").`,
              aiSummary: `AI English Summary: ${aiResult.englishSummary}`,
              state: 'Pending' as const,
              hasLiveCall: true,
            },
            ...prev.inboxTasks,
          ]
        : prev.inboxTasks;

      return {
        ...prev,
        escalations: nextEscalations,
        inboxTasks: nextInbox,
        auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
        conversations: prev.conversations.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            detectedLanguage: aiResult.detectedLanguage,
            englishSummary: aiResult.englishSummary,
            summary: aiResult.englishSummary,
            stage: aiResult.emergencyDetected
              ? 'Emergency Bypass Active'
              : aiResult.hallucinationBlocked
              ? 'Transferred (Unverified Info)'
              : c.stage,
            queuePriority: aiResult.emergencyDetected
              ? 'red'
              : aiResult.hallucinationBlocked
              ? 'yellow'
              : c.queuePriority,
            badgeLabel: aiResult.emergencyDetected
              ? 'Emergency Escalated'
              : aiResult.hallucinationBlocked
              ? 'KB Guard → Human'
              : `AI (${aiResult.detectedLanguage})`,
            badgeVariant: aiResult.emergencyDetected
              ? 'critical'
              : aiResult.hallucinationBlocked
              ? 'warning'
              : 'primary',
            escalationStatus: aiResult.emergencyDetected
              ? 'RED — Critical Emergency'
              : aiResult.hallucinationBlocked
              ? 'YELLOW — Unverified Info Handover'
              : c.escalationStatus,
            messages: [
              ...c.messages,
              {
                id: `m-pt-${Date.now()}`,
                sender: `${c.name} (${aiResult.detectedLanguage}) · Now`,
                isAI: false,
                text: patientText,
                language: aiResult.detectedLanguage,
              },
              {
                id: `m-ai-${Date.now() + 1}`,
                sender: `MedCore AI (${aiResult.detectedLanguage}) · Now`,
                isAI: true,
                text: aiResult.replyToPatient,
                language: aiResult.detectedLanguage,
                englishSummary: aiResult.englishSummary,
                citedSource: aiResult.citedSource,
              },
            ],
          };
        }),
        activities: prependActivity(
          prev.activities,
          aiResult.emergencyDetected
            ? `RED Emergency triggered — ${conv.name}`
            : aiResult.hallucinationBlocked
            ? `Hallucination prevented — ${conv.name}`
            : `Multilingual AI response (${aiResult.detectedLanguage}) — ${conv.name}`,
          aiResult.englishSummary,
          aiResult.emergencyDetected
            ? 'emergency'
            : aiResult.hallucinationBlocked
            ? 'policy'
            : 'languages',
          aiResult.emergencyDetected
            ? 'critical'
            : aiResult.hallucinationBlocked
            ? 'warning'
            : 'primary'
        ),
      };
    });

    void persistAuditLogToCloud(auditEntry);
  };

  // Feature 7: Digital Twin Simulation Outcome Sync
  const recordSimulationOutcome: HospitalContextValue['recordSimulationOutcome'] = ({
    scenarioId,
    scenarioTitle,
    incomingEvent,
    patientName,
    aiResult,
  }) => {
    const simId = `SIM-${Math.floor(1000 + Math.random() * 8999)}`;
    const patientId = `PT-SIM-${Math.floor(10 + Math.random() * 89)}`;

    const runRecord: SimulationRunRecord = {
      id: simId,
      scenarioId,
      scenarioTitle,
      incomingEvent,
      decision: `${aiResult.recommendedAction}: ${aiResult.englishSummary}`,
      escalated: aiResult.emergencyDetected || aiResult.hallucinationBlocked,
      timestamp: nowTimeStr(),
      syncedToCloud: Boolean(verifiedUid),
    };

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: nowTimeStr(),
      actionType: `SIM_${aiResult.recommendedAction}`,
      patientId,
      reason: aiResult.auditReason || aiResult.englishSummary,
      source: aiResult.citedSource,
      executionStatus: aiResult.emergencyDetected
        ? 'escalated'
        : aiResult.hallucinationBlocked
        ? 'blocked'
        : 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => {
      const shouldCreateConv = aiResult.emergencyDetected || aiResult.hallucinationBlocked;
      const newConversation: LiveConversation | null = shouldCreateConv
        ? {
            id: patientId,
            name: patientName,
            ageStatus: 'Simulated Caller',
            phone: '+1 (415) 555-0191',
            department: aiResult.emergencyDetected ? 'Emergency / Triage' : 'General Reception',
            doctor: aiResult.emergencyDetected ? 'ER Triage On-Call' : 'Desk 2 Receptionist',
            preference: aiResult.emergencyDetected ? 'Immediate' : 'Human Verification',
            concern: incomingEvent,
            summary: aiResult.englishSummary,
            appointmentStatus: aiResult.emergencyDetected
              ? 'N/A — Emergency Route'
              : 'Pending Verification',
            escalationStatus: aiResult.emergencyDetected
              ? 'RED — Critical Emergency'
              : 'YELLOW — Unverified Info Handover',
            stage: aiResult.emergencyDetected
              ? 'Emergency Bypass Active'
              : 'Transferred (Unverified Info)',
            stageStep: 5,
            channel: `Simulation Sandbox · ${aiResult.detectedLanguage}`,
            channelShort: 'Simulation',
            startDuration: `${nowTimeStr()} · 00:15`,
            aiStatusText: aiResult.emergencyDetected
              ? 'Safety Guidance Sent'
              : 'Transferred to Desk 2',
            statusFilter: aiResult.emergencyDetected ? 'emergency' : 'handover',
            queuePriority: aiResult.emergencyDetected ? 'red' : 'yellow',
            badgeLabel: aiResult.emergencyDetected ? 'Emergency Escalated' : 'KB Guard → Human',
            badgeVariant: aiResult.emergencyDetected ? 'critical' : 'warning',
            priorityLabel: aiResult.emergencyDetected
              ? 'RED — Critical Emergency'
              : 'YELLOW — Human Assistance',
            priorityClass: aiResult.emergencyDetected ? 'text-critical' : 'text-on-warning-container',
            isHumanActive: false,
            detectedLanguage: aiResult.detectedLanguage,
            englishSummary: aiResult.englishSummary,
            staffNotes: `Generated from Simulation Lab (${simId}).`,
            messages: [
              {
                id: `m-sim-pt-${Date.now()}`,
                sender: `${patientName} (${aiResult.detectedLanguage}) · Now`,
                isAI: false,
                text: incomingEvent,
                language: aiResult.detectedLanguage,
              },
              {
                id: `m-sim-ai-${Date.now() + 1}`,
                sender: `MedCore AI (${aiResult.detectedLanguage}) · Now`,
                isAI: true,
                text: aiResult.replyToPatient,
                language: aiResult.detectedLanguage,
                englishSummary: aiResult.englishSummary,
                citedSource: aiResult.citedSource,
              },
            ],
          }
        : null;

      const nextEscalations = aiResult.emergencyDetected
        ? [
            {
              id: `ESC-${Math.floor(300 + Math.random() * 699)}`,
              patientId,
              patientName,
              phone: '+1 (415) 555-0191',
              escalatedAt: `Simulated ${nowTimeStr()}`,
              tier: 'RED' as const,
              tierBadge: 'RED — Critical Emergency',
              statusBadge: 'Active ER Alert',
              reason: `Reason: ${aiResult.escalationReason}`,
              summary: `AI Standardized English Summary: ${aiResult.englishSummary}`,
              quote: `“${incomingEvent}”`,
              triggerStatement: aiResult.triggerStatement || incomingEvent,
              safetyRuleMatched: aiResult.deterministicRuleLabel
                ? `Deterministic Safety Engine: ${aiResult.deterministicRuleLabel}`
                : 'Gemini Structured Safety Extraction + Non-Diagnostic Guard',
              responseStatus: 'Awaiting Acknowledgment' as const,
              department: 'Emergency Department',
              assignedStaff: 'Nurse K. Alvarez (ER)',
              statusText: 'Awaiting Staff Acknowledgment',
              resolved: false,
              hasConversation: true,
            },
            ...prev.escalations,
          ]
        : prev.escalations;

      const nextInbox = aiResult.hallucinationBlocked
        ? [
            {
              id: `INB-${Math.floor(400 + Math.random() * 599)}`,
              patientId,
              patientName,
              meta: `Simulated ${nowTimeStr()} · Anti-Hallucination Guard`,
              priorityBadge: 'Unverified Query',
              priorityVariant: 'warning' as const,
              reason: `Blocked unverified answer for: "${incomingEvent.slice(0, 100)}"`,
              aiSummary: `AI English Summary: ${aiResult.englishSummary}`,
              state: 'Pending' as const,
              hasLiveCall: true,
            },
            ...prev.inboxTasks,
          ]
        : prev.inboxTasks;

      const nextNotifications =
        aiResult.emergencyDetected || aiResult.hallucinationBlocked
          ? [
              {
                id: `notif-${Date.now()}`,
                title: aiResult.emergencyDetected
                  ? `Simulation RED Alert — ${patientName}`
                  : `Hallucination Guard Handover — ${patientName}`,
                description: aiResult.englishSummary,
                timeAgo: 'Just now',
                variant: aiResult.emergencyDetected ? ('critical' as const) : ('warning' as const),
                icon: aiResult.emergencyDetected ? 'emergency' : 'policy',
                unread: true,
                targetScreen: aiResult.emergencyDetected
                  ? ('emergencies' as const)
                  : ('inbox' as const),
              },
              ...prev.notifications,
            ].slice(0, 10)
          : prev.notifications;

      return {
        ...prev,
        conversations: newConversation ? [newConversation, ...prev.conversations] : prev.conversations,
        escalations: nextEscalations,
        inboxTasks: nextInbox,
        notifications: nextNotifications,
        auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
        simulationRuns: [runRecord, ...prev.simulationRuns].slice(0, 20),
        activities: prependActivity(
          prev.activities,
          `Simulation Lab: ${scenarioTitle}`,
          `${aiResult.recommendedAction} — ${aiResult.englishSummary}`,
          aiResult.emergencyDetected ? 'emergency' : 'science',
          aiResult.emergencyDetected
            ? 'critical'
            : aiResult.hallucinationBlocked
            ? 'warning'
            : 'primary'
        ),
      };
    });

    void persistSimulationRunToCloud(runRecord);
    void persistAuditLogToCloud(auditEntry);
  };

  const addAppointment: HospitalContextValue['addAppointment'] = ({
    patientName,
    department,
    doctor,
    dateTimeLabel,
    dateKey,
    source = 'Human Desk',
  }) => {
    const cleanName = patientName.trim();
    if (!cleanName) return;

    setState((prev) => {
      const newAppt: AppointmentRecord = {
        id: getNextAppointmentId(prev.appointments),
        patientName: cleanName,
        contact: '+1 (415) 555-0192',
        department,
        doctor,
        dateKey,
        dateTimeLabel,
        source,
        status: 'Confirmed',
        filterStatus: 'Upcoming',
      };

      return {
        ...prev,
        appointments: [newAppt, ...prev.appointments],
        departments: prev.departments.map((d) =>
          d.name.toLowerCase() === department.toLowerCase()
            ? { ...d, enquiriesToday: d.enquiriesToday + 1 }
            : d
        ),
        activities: prependActivity(
          prev.activities,
          'Appointment successfully booked',
          `${cleanName} scheduled with ${doctor} (${department}) · ${dateTimeLabel}.`,
          'check_circle',
          'success'
        ),
      };
    });
  };

  const updateAppointmentStatus = (id: string, status: AppointmentRecord['status']) => {
    if (status === 'Cancelled') {
      cancelAppointmentWithWaitlist(id);
      return;
    }
    const filterMap: Record<AppointmentRecord['status'], AppointmentRecord['filterStatus']> = {
      Confirmed: 'Upcoming',
      Pending: 'Pending',
      Completed: 'Completed',
      Cancelled: 'Cancelled',
    };
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id ? { ...a, status, filterStatus: filterMap[status] } : a
      ),
    }));
  };

  // Feature 3: Staff Acknowledgment for Explainable Emergency Escalation
  const acknowledgeEscalation = (id: string) => {
    const target = state.escalations.find((e) => e.id === id);
    if (!target) return;
    const ackTime = nowTimeStr();
    const staffName = user?.displayName || 'Dr. Elena Rostova';

    const auditEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(600 + Math.random() * 9000)}`,
      timestamp: ackTime,
      actionType: 'EMERGENCY_STAFF_ACKNOWLEDGED',
      patientId: target.patientId,
      reason: `${staffName} acknowledged ${target.tier} escalation (${target.id}) and initiated clinical response.`,
      source: 'Explainable Emergency Escalation Oversight',
      executionStatus: 'executed',
      syncedToCloud: Boolean(verifiedUid),
    };

    setState((prev) => ({
      ...prev,
      escalations: prev.escalations.map((e) =>
        e.id === id
          ? {
              ...e,
              acknowledgedBy: staffName,
              acknowledgedAt: ackTime,
              responseStatus: e.tier === 'RED' ? 'ER Dispatched' : 'Staff Acknowledged',
              statusBadge: e.tier === 'RED' ? 'ER Acknowledged' : 'Staff Acknowledged',
              statusText: `Acknowledged by ${staffName} (${ackTime})`,
            }
          : e
      ),
      auditLogs: [auditEntry, ...prev.auditLogs].slice(0, 40),
      activities: prependActivity(
        prev.activities,
        `Escalation acknowledged — ${target.patientName}`,
        `${staffName} confirmed receipt of ${target.tier} alert at ${ackTime}.`,
        'verified_user',
        'success'
      ),
    }));

    void persistAuditLogToCloud(auditEntry);
  };

  const resolveEscalation = (id: string, actionLabel = 'Resolved') => {
    setState((prev) => {
      const target = prev.escalations.find((e) => e.id === id);
      if (!target) return prev;
      return {
        ...prev,
        escalations: prev.escalations.map((e) =>
          e.id === id
            ? {
                ...e,
                resolved: actionLabel === 'Resolved',
                responseStatus: actionLabel === 'Resolved' ? 'Resolved' : e.responseStatus,
                statusText: actionLabel === 'Resolved' ? 'Resolved' : actionLabel,
                statusBadge: actionLabel === 'Resolved' ? 'Resolved' : actionLabel,
              }
            : e
        ),
        activities: prependActivity(
          prev.activities,
          `${actionLabel} — ${target.patientName}`,
          `${target.tier} escalation (${target.patientId}) updated to ${actionLabel}.`,
          actionLabel === 'Resolved' ? 'task_alt' : 'emergency',
          actionLabel === 'Resolved' ? 'success' : 'warning'
        ),
      };
    });
  };

  const acceptInboxTask = (id: string) => {
    setState((prev) => {
      const target = prev.inboxTasks.find((t) => t.id === id);
      if (!target) return prev;
      return {
        ...prev,
        inboxTasks: prev.inboxTasks.map((t) =>
          t.id === id
            ? {
                ...t,
                state: 'Assigned' as InboxState,
                assignedTo: 'Dr. Elena Rostova',
                meta: `Assigned to Dr. Elena Rostova · Now`,
              }
            : t
        ),
        activities: prependActivity(
          prev.activities,
          `Inbox task accepted — ${target.patientName}`,
          `Assigned to Dr. Elena Rostova with full AI context.`,
          'inbox',
          'primary'
        ),
      };
    });
  };

  const resolveInboxTask = (id: string) => {
    setState((prev) => {
      const target = prev.inboxTasks.find((t) => t.id === id);
      if (!target) return prev;
      return {
        ...prev,
        inboxTasks: prev.inboxTasks.map((t) =>
          t.id === id
            ? {
                ...t,
                state: 'Completed' as InboxState,
                priorityBadge: 'Resolved',
                priorityVariant: 'success',
                meta: `Completed Now · Dr. Elena Rostova`,
              }
            : t
        ),
        activities: prependActivity(
          prev.activities,
          `Inbox request resolved — ${target.patientName}`,
          `Handover task ${target.patientId} marked completed.`,
          'task_alt',
          'success'
        ),
      };
    });
  };

  const addInboxNote = (id: string, note: string) => {
    const clean = note.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      inboxTasks: prev.inboxTasks.map((t) => (t.id === id ? { ...t, notes: clean } : t)),
    }));
  };

  const toggleDoctorStatus = (id: string) => {
    const docRecord = state.doctors.find((d) => d.id === id);
    if (docRecord && docRecord.active) {
      triggerDoctorUnavailableRecovery(id);
      return;
    }
    setState((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === id ? { ...d, active: true, timings: '09:00 AM – 05:00 PM' } : d
      ),
    }));
  };

  const updatePatientNotes = (id: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.id === id ? { ...p, adminNotes: notes } : p)),
    }));
  };

  const updateSettings = (next: SystemSettings) => {
    setState((prev) => ({
      ...prev,
      settings: next,
      activities: prependActivity(
        prev.activities,
        'System settings updated',
        'AI escalation thresholds and emergency safety script saved.',
        'settings',
        'primary'
      ),
    }));
  };

  const openConversationDetail = (idOrPatientName: string) => {
    const queryLower = idOrPatientName.trim().toLowerCase();
    const match = state.conversations.find(
      (c) => c.id.toLowerCase() === queryLower || c.name.toLowerCase() === queryLower
    );
    if (!match) return;
    setSelectedConversationId(match.id);
    if (activeScreen !== 'conversation-detail') {
      setPreviousScreen(activeScreen);
    }
    setActiveScreenState('conversation-detail');
  };

  const goBackFromConversation = () => {
    const target = previousScreen === 'conversation-detail' ? 'overview' : previousScreen;
    setActiveScreenState(target);
  };

  const navigateToConversation = (patientId: string) => {
    openConversationDetail(patientId);
  };

  const navigateToPatient = (patientId: string) => {
    const exists = state.patients.some((p) => p.id === patientId);
    if (exists) {
      setSelectedPatientId(patientId);
    }
    setActiveScreen('patients');
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(defaultState);
  };

  const unreadNotificationCount = state.notifications.filter((n) => n.unread).length;
  const unresolvedHighUrgency = state.escalations.filter(
    (e) => !e.resolved && (e.tier === 'RED' || e.tier === 'ORANGE')
  ).length;
  const activeEmergencyCount = unresolvedHighUrgency;
  const pendingInboxCount = state.inboxTasks.filter((t) => t.state === 'Pending').length;
  const resolvedConvs = state.conversations.filter((c) => c.isResolved).length;
  const extraConvs = Math.max(0, state.conversations.length - INITIAL_CONVERSATIONS.length);
  const activeLiveCount = Math.max(0, 18 + extraConvs - resolvedConvs);
  const extraAppointments = Math.max(0, state.appointments.length - INITIAL_APPOINTMENTS.length);
  const totalCallsToday = 284 + extraAppointments;
  const appointmentsBookedToday = 112 + extraAppointments;
  const pendingRequestsCount = state.appointments.filter(
    (a) => a.filterStatus === 'Pending'
  ).length;
  const humanEscalationsCount = state.inboxTasks.filter(
    (t) => t.state !== 'Completed'
  ).length;
  const disconnectedSessionsCount = state.recoverySessions.filter(
    (s) => s.status === 'disconnected'
  ).length;

  return (
    <HospitalContext.Provider
      value={{
        ...state,
        activeScreen,
        previousScreen,
        setActiveScreen,
        selectedConversationId,
        setSelectedConversationId,
        openConversationDetail,
        goBackFromConversation,
        selectedPatientId,
        setSelectedPatientId,
        overviewModalConvId,
        setOverviewModalConvId,
        searchQuery,
        setSearchQuery,
        cloudSynced,
        unreadNotificationCount,
        activeEmergencyCount,
        pendingInboxCount,
        activeLiveCount,
        totalCallsToday,
        appointmentsBookedToday,
        pendingRequestsCount,
        humanEscalationsCount,
        disconnectedSessionsCount,
        markAllNotificationsRead,
        takeOverConversation,
        sendReceptionistMessage,
        updateConversationNotes,
        performConversationAction,
        addAppointment,
        updateAppointmentStatus,
        resolveEscalation,
        acknowledgeEscalation,
        acceptInboxTask,
        resolveInboxTask,
        addInboxNote,
        toggleDoctorStatus,
        updatePatientNotes,
        updateSettings,
        navigateToConversation,
        navigateToPatient,
        resetDemoData,
        disconnectConversation,
        resumeRecoverySession,
        triggerDoctorUnavailableRecovery,
        confirmRescheduleProposal,
        cancelAppointmentWithWaitlist,
        claimWaitlistOffer,
        addAuditLog,
        overrideAuditLog,
        appendLiveAITurn,
        recordSimulationOutcome,
      }}
    >
      {children}
    </HospitalContext.Provider>
  );
};

export function useHospital() {
  const ctx = useContext(HospitalContext);
  if (!ctx) throw new Error('useHospital must be used inside HospitalProvider');
  return ctx;
}
