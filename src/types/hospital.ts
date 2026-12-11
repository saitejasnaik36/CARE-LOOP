export type NavScreenId =
  | 'overview'
  | 'simulation-lab'
  | 'live-conversations'
  | 'conversation-detail'
  | 'patients'
  | 'appointments'
  | 'emergencies'
  | 'call-history'
  | 'analytics'
  | 'inbox'
  | 'doctors'
  | 'departments'
  | 'department-enquiries'
  | 'reports'
  | 'settings';

export type ConversationStatusFilter = 'all' | 'ai' | 'handover' | 'emergency';
export type QueuePriority = 'ai' | 'red' | 'yellow';
export type SupportedLanguage = 'English' | 'Hindi' | 'Kannada' | 'Multilingual';

export interface TranscriptMessage {
  id: string;
  sender: string;
  isAI: boolean;
  isSystem?: boolean;
  text: string;
  language?: SupportedLanguage;
  englishSummary?: string;
  citedSource?: string;
}

export interface LiveConversation {
  id: string; // e.g., PT-4821
  name: string;
  ageStatus: string;
  phone: string;
  department: string;
  doctor: string;
  preference: string;
  concern: string;
  summary: string;
  appointmentStatus: string;
  escalationStatus: string;
  stage: string;
  stageStep: number; // 1..5
  channel: string;
  channelShort: string;
  startDuration: string;
  aiStatusText: string;
  statusFilter: 'ai' | 'handover' | 'emergency';
  queuePriority: QueuePriority;
  badgeLabel: string;
  badgeVariant: 'primary' | 'critical' | 'warning' | 'success';
  priorityLabel: string;
  priorityClass: string;
  isHumanActive: boolean;
  isResolved?: boolean;
  disconnected?: boolean;
  detectedLanguage?: SupportedLanguage;
  englishSummary?: string;
  staffNotes: string;
  messages: TranscriptMessage[];
}

export type PatientStatus = 'Active Call' | 'Escalated' | 'Handover' | 'Active';

export interface PatientRecord {
  id: string;
  name: string;
  ageSex: string;
  type: 'Existing' | 'New';
  phone: string;
  lastInteraction: string;
  status: PatientStatus;
  previousAppointments: string;
  aiConversations: string;
  humanInteractions: string;
  recentRequests: string;
  adminNotes: string;
}

export type AppointmentStatus = 'Upcoming' | 'Pending' | 'Completed' | 'Cancelled';

export interface AppointmentRecord {
  id: string;
  patientName: string;
  contact: string;
  department: string;
  doctor: string;
  dateKey: string; // e.g. '2026-12-12'
  dateTimeLabel: string;
  source: 'AI Receptionist' | 'Human Desk' | 'Walk-in';
  status: 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled';
  filterStatus: AppointmentStatus;
}

export type EscalationTier = 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN';

export interface EscalationCase {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  escalatedAt: string;
  tier: EscalationTier;
  tierBadge: string;
  statusBadge: string;
  reason?: string;
  summary: string;
  quote?: string;
  triggerStatement?: string;
  safetyRuleMatched?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  responseStatus?: 'Awaiting Acknowledgment' | 'Staff Acknowledged' | 'ER Dispatched' | 'Resolved';
  department?: string;
  assignedStaff?: string;
  statusText: string;
  resolved: boolean;
  hasConversation: boolean;
  hasInboxLink?: boolean;
}

export type InboxState = 'Pending' | 'Assigned' | 'Completed';

export interface InboxTask {
  id: string;
  patientId: string;
  patientName: string;
  meta: string;
  priorityBadge: string;
  priorityVariant: 'warning' | 'primary' | 'success';
  reason: string;
  aiSummary?: string;
  state: InboxState;
  assignedTo?: string;
  notes?: string;
  hasLiveCall?: boolean;
}

export type CallType = 'Appointment Booked' | 'General Enquiry' | 'Emergency' | 'Human Handover';

export interface CallHistoryRecord {
  id: string;
  patientName: string;
  phone: string;
  dateTime: string;
  duration: string;
  callType: CallType;
  outcome: string;
  outcomeVariant: 'success' | 'secondary' | 'critical' | 'warning';
  escalation: string;
  escalationVariant: 'muted' | 'critical' | 'warning';
  aiSummary: string;
  detectedIntent: string;
  timeline: string;
}

export interface DoctorRecord {
  id: string;
  name: string;
  specialization: string;
  department: string;
  timings: string;
  capacityBooked: number;
  capacityTotal: number;
  active: boolean;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  extension: string;
  assignedDoctors: string;
  services: string;
  hours: string;
  isEmergency?: boolean;
  enquiriesToday: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  variant: 'critical' | 'warning' | 'success' | 'primary';
  icon: string;
  unread: boolean;
  targetScreen?: NavScreenId;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  time: string;
  icon: string;
  variant: 'critical' | 'success' | 'warning' | 'primary' | 'secondary' | 'subtle';
}

export interface SystemSettings {
  immediateEmergencyBypass: boolean;
  autoPreserveContext: boolean;
  emergencyGuidanceScript: string;
  defaultHandoverDesk: string;
  voiceResponseLatencyMs: number;
  smsConfirmationEnabled: boolean;
  afterHoursAutoRoute: boolean;
}

export interface RecoverySession {
  id: string;
  patientId: string;
  patientName: string;
  department: string;
  doctor: string;
  stage: string;
  language: SupportedLanguage;
  summary: string;
  status: 'disconnected' | 'resumed' | 'expired';
  savedAt: string;
  syncedToCloud?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actionType: string;
  patientId: string;
  reason: string;
  source: string;
  executionStatus: 'executed' | 'escalated' | 'overridden' | 'blocked';
  overrideReason?: string;
  syncedToCloud?: boolean;
}

export interface WaitlistEntry {
  id: string;
  patientId: string;
  patientName: string;
  department: string;
  doctor: string;
  preferredSlot: string;
  priority: 'High' | 'Standard';
  status: 'waiting' | 'offered' | 'booked' | 'declined';
  offeredSlot?: string;
  syncedToCloud?: boolean;
}

export interface RescheduleProposal {
  id: string;
  appointmentId: string;
  patientName: string;
  originalDoctor: string;
  originalSlot: string;
  suggestedDoctor: string;
  suggestedSlot: string;
  department: string;
  status: 'pending-confirmation' | 'confirmed';
}

export interface AIReceptionistTurnResult {
  detectedLanguage: SupportedLanguage;
  replyToPatient: string;
  englishSummary: string;
  detectedIntent: string;
  emergencyDetected: boolean;
  riskTier: EscalationTier;
  triggerStatement: string;
  escalationReason: string;
  groundedInKB: boolean;
  hallucinationBlocked: boolean;
  citedSource: string;
  recommendedAction:
    | 'ANSWERED_FROM_KB'
    | 'EMERGENCY_ESCALATION'
    | 'HUMAN_HANDOVER'
    | 'APPOINTMENT_RECOVERY'
    | 'CONTEXT_RESUMED';
  auditReason: string;
  deterministicSafetyTriggered?: boolean;
  deterministicRuleLabel?: string | null;
  modelUsed?: string;
}

export interface SimulationRunRecord {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  incomingEvent: string;
  decision: string;
  escalated: boolean;
  timestamp: string;
  syncedToCloud?: boolean;
}

