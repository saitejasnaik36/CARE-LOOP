export interface HospitalKnowledgeItem {
  id: string;
  category: string;
  title: string;
  content: string;
  verifiedDate: string;
  sourceDoc: string;
}

export const VERIFIED_HOSPITAL_KNOWLEDGE: HospitalKnowledgeItem[] = [
  {
    id: 'KB-001',
    category: 'Visiting Hours & Location',
    title: 'OPD Timings & Main Campus Access',
    content:
      'St. Jude Medical Outpatient Department (OPD) operates Monday to Saturday from 08:00 AM to 07:00 PM. Emergency & Trauma Wing (Ground Floor, East Entrance) operates 24/7. Visitor parking is available in Underground Levels B1 and B2 with 2-hour validated parking for patients.',
    verifiedDate: '2026-12-01',
    sourceDoc: 'Hospital Operations Policy v4.2',
  },
  {
    id: 'KB-002',
    category: 'Cardiology Department',
    title: 'Cardiology Services, Diagnostics & Doctors',
    content:
      'Cardiology (Ext. 102) offers ECG, Echocardiography, Treadmill Stress Tests, and Interventional Cardiology consultations. Lead physicians: Dr. Sanjay Mehta (09:00 AM – 04:00 PM) and Dr. Meera Iyer (10:00 AM – 05:00 PM). Standard ECG reports are ready within 30 minutes.',
    verifiedDate: '2026-12-05',
    sourceDoc: 'Cardiology Clinical Directory 2026',
  },
  {
    id: 'KB-003',
    category: 'Diagnostics & Preparation',
    title: 'Fasting Blood Work & MRI Preparation',
    content:
      'Fasting lipid profile and fasting blood glucose tests require 8 to 12 hours of fasting (plain water is permitted). Diagnostic Lab opens at 07:00 AM daily. MRI scans require removal of all metallic items and prior pacemaker clearance.',
    verifiedDate: '2026-12-03',
    sourceDoc: 'Diagnostics SOP Manual §3.1',
  },
  {
    id: 'KB-004',
    category: 'Billing & Insurance',
    title: 'Accepted Insurance & Cashless Desk',
    content:
      'St. Jude Medical accepts BlueCross BlueShield, Aetna, Cigna, UnitedHealthcare, Medicare, and Star Health cashless pre-authorization. Insurance Desk (Ext. 118) handles pre-authorization between 08:30 AM and 06:00 PM. Consultation fees start at $120 for General Medicine and $180 for Specialist OPD.',
    verifiedDate: '2026-12-08',
    sourceDoc: 'Patient Billing & Insurance Schedule 2026',
  },
  {
    id: 'KB-005',
    category: 'Departments & Specialists',
    title: 'Neurology, Orthopaedics, Paediatrics & General Medicine',
    content:
      'Neurology (Ext. 4200, Dr. Victor Lin, 10:00 AM – 06:00 PM), Orthopaedics (Ext. 4300, Dr. R. Kulkarni, 08:30 AM – 05:30 PM), Paediatrics (Ext. 4400, Dr. Lucia Morales, 09:00 AM – 05:00 PM), and General Medicine (Ext. 4000, Dr. Anita Desai, 07:30 AM – 08:00 PM).',
    verifiedDate: '2026-12-10',
    sourceDoc: 'Medical Staff Roster Q4 2026',
  },
  {
    id: 'KB-006',
    category: 'Emergency & Safety Protocol',
    title: 'Red-Flag Triage & Non-Diagnostic Rule',
    content:
      'AI Receptionist strictly never diagnoses conditions, prescribes medication, or clears acute symptoms as safe. Chest pain, shortness of breath, stroke symptoms, severe bleeding, or loss of consciousness trigger immediate 911 / ER guidance and direct bypass to the 24/7 Emergency Triage Desk (Ext. 911).',
    verifiedDate: '2026-12-10',
    sourceDoc: 'Clinical AI Safety Charter §1.0',
  },
];

// Non-ASCII Devanagari/Kannada phrases must not be wrapped in \b because JS \b only matches ASCII word boundaries.
export const EMERGENCY_RED_FLAGS: { pattern: RegExp; label: string; department: string }[] = [
  { pattern: /(?:\b(?:chest pain|chest tightness|heart attack|crushing pain|left arm pain)\b|छाती में दर्द|ಎದೆ ನೋವು)/i, label: 'Acute Cardiac / Chest Pain Indicator', department: 'Emergency / Cardiology' },
  { pattern: /(?:\b(?:difficulty breathing|can'?t breathe|shortness of breath|breathless)\b|सांस लेने में तकलीफ|ಉಸಿರಾಟದ ತೊಂದರೆ)/i, label: 'Acute Respiratory Distress Indicator', department: 'Emergency / Pulmonology' },
  { pattern: /(?:\b(?:unconscious|fainted|seizure|stroke|slurred speech|face drooping)\b|बेहोश|ಪ್ರಜ್ಞೆ ತಪ್ಪಿದೆ)/i, label: 'Acute Neurological / Consciousness Indicator', department: 'Emergency / Neurology' },
  { pattern: /(?:\b(?:severe bleeding|heavy bleeding|hemorrhage|uncontrolled blood)\b|बहुत खून बह रहा|ತೀವ್ರ ರಕ್ತಸ್ರಾವ)/i, label: 'Severe Hemorrhage Indicator', department: 'Emergency / Trauma' },
  { pattern: /\b(suicidal|overdose|poison|anaphylaxis|swollen throat)\b/i, label: 'Critical Toxicology / Airway Safety Indicator', department: 'Emergency / Critical Care' },
];
