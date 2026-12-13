import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { NavScreenId } from '../types/hospital';
import { AppIcon } from './AppIcon';
import aiCallBotImage from '../assets/images/ai_call_bot_1797000806755.jpg';

interface NavItem {
  id: NavScreenId;
  label: string;
  icon: string;
  isCriticalIcon?: boolean;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      { id: 'overview', label: 'Overview', icon: 'dashboard' },
      { id: 'simulation-lab', label: 'Simulation Lab', icon: 'science' },
      { id: 'live-conversations', label: 'Live AI Conversations', icon: 'forum' },
      { id: 'patients', label: 'Patient Management', icon: 'groups' },
      { id: 'appointments', label: 'Appointment Management', icon: 'calendar_month' },
      { id: 'emergencies', label: 'Emergency & Escalations', icon: 'emergency', isCriticalIcon: true },
      { id: 'call-history', label: 'Call History', icon: 'history' },
      { id: 'analytics', label: 'Conversation Analytics', icon: 'monitoring' },
      { id: 'inbox', label: 'Human Receptionist Inbox', icon: 'inbox' },
      { id: 'doctors', label: 'Doctor Management', icon: 'stethoscope' },
      { id: 'departments', label: 'Department Management', icon: 'domain' },
      { id: 'reports', label: 'Reports & Audit Trail', icon: 'assessment' },
      { id: 'settings', label: 'Settings', icon: 'settings' },
    ],
  },
  {
    title: 'Enquiries',
    items: [
      { id: 'department-enquiries', label: 'Department Enquiries', icon: 'assessment' },
    ],
  },
];

const SEARCH_PLACEHOLDERS: Record<NavScreenId, string> = {
  overview: 'Search patients, call IDs, doctors, or departments...',
  'simulation-lab': 'Search scenarios or hospital knowledge base...',
  'live-conversations': 'Search active calls, patients, or phone numbers...',
  'conversation-detail': 'Search conversations, patients, or phone numbers...',
  patients: 'Search patients by name, ID, or phone...',
  appointments: 'Search appointments by ID, patient, or doctor...',
  emergencies: 'Search escalations by patient, ID, or department...',
  'call-history': 'Search Call ID, patient, phone, or outcome...',
  analytics: 'Filter metrics by department or date...',
  inbox: 'Search inbox tasks by patient or staff...',
  doctors: 'Search doctors by name, specialization, or department...',
  departments: 'Search departments or services...',
  'department-enquiries': 'Search departments, extensions, or assigned doctors...',
  reports: 'Search workflow stages or AI audit trail...',
  settings: 'Search settings...',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, signInWithGoogle, signOutUser, signingIn } = useAuth();
  const {
    activeScreen,
    setActiveScreen,
    searchQuery,
    setSearchQuery,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
    activeEmergencyCount,
    pendingInboxCount,
    activeLiveCount,
    totalCallsToday,
    cloudSynced,
  } = useHospital();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dateText, setDateText] = useState('');
  const [clockText, setClockText] = useState('');
  const [botImgError, setBotImgError] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    const activeLabel =
      NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.id === activeScreen)?.label ??
      (activeScreen === 'conversation-detail' ? 'Conversation Details' : 'Overview Dashboard');
    document.title = `${activeLabel} — MedCore AI Hospital Receptionist`;
  }, [activeScreen]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setDateText(
        now.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      );
      const formatted = now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      setClockText(formatted);
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavClick = (id: NavScreenId) => {
    setActiveScreen(id);
    setSidebarOpen(false);
  };

  const getBadge = (id: NavScreenId) => {
    if (id === 'simulation-lab') {
      const isSelected = activeScreen === id;
      return (
        <span
          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
            isSelected
              ? 'bg-secondary text-on-secondary'
              : 'bg-secondary/25 text-secondary-container'
          }`}
        >
          Sandbox
        </span>
      );
    }
    if (id === 'live-conversations') {
      const isSelected = activeScreen === id;
      return (
        <span
          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
            isSelected
              ? 'bg-dark-navy text-white'
              : 'bg-white/15 text-white'
          }`}
        >
          {activeLiveCount}
        </span>
      );
    }
    if (id === 'emergencies' && activeEmergencyCount > 0) {
      return (
        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-critical text-on-critical text-[11px] font-semibold tabular-nums shrink-0">
          {activeEmergencyCount}
        </span>
      );
    }
    if (id === 'inbox' && pendingInboxCount > 0) {
      return (
        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-warning text-on-warning text-[11px] font-semibold tabular-nums shrink-0">
          {pendingInboxCount}
        </span>
      );
    }
    if (id === 'department-enquiries') {
      const isSelected = activeScreen === id;
      return (
        <span
          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
            isSelected
              ? 'bg-primary text-on-primary'
              : 'bg-white/15 text-white'
          }`}
        >
          {totalCallsToday}
        </span>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface overflow-x-clip">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-dark-navy/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 w-[268px] h-screen bg-dark-navy text-on-dark-navy border-r border-white/10 flex flex-col justify-between transition-transform duration-200 ease-out shrink-0 ${
          sidebarOpen
            ? 'translate-x-0 visible pointer-events-auto'
            : '-translate-x-full invisible pointer-events-none lg:translate-x-0 lg:visible lg:pointer-events-auto'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('overview')}
              className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded min-w-0"
            >
              <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
                <AppIcon name="local_hospital" className="w-5 h-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline font-semibold text-[14px] text-white leading-tight whitespace-nowrap">
                  St. Jude Medical
                </span>
                <span className="font-label text-[11px] font-semibold text-primary-container/80 whitespace-nowrap">
                  MedCore AI Reception
                </span>
              </div>
            </button>
            <button
              type="button"
              className="lg:hidden p-1.5 rounded text-white/75 hover:bg-white/10 shrink-0"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <AppIcon name="close" className="w-4 h-4" />
            </button>
          </div>

          {/* Sidebar Navigation Menu */}
          <nav
            aria-label="Primary Navigation"
            className="p-3 flex flex-col gap-1 overflow-y-auto flex-1"
          >
            {NAV_SECTIONS.map((section, sectionIdx) => (
              <div
                key={section.title ?? `section-${sectionIdx}`}
                className={
                  section.title
                    ? 'pt-3 mt-2 border-t border-white/10 flex flex-col gap-1'
                    : 'flex flex-col gap-1'
                }
              >
                {section.title && (
                  <p className="px-3 pb-1 font-label text-[11px] font-semibold uppercase tracking-wider text-primary-container/60">
                    {section.title}
                  </p>
                )}
                {section.items.map((item) => {
                  const active =
                    activeScreen === item.id ||
                    (activeScreen === 'conversation-detail' && item.id === 'live-conversations');
                  const activeEmergency = active && item.id === 'emergencies';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left font-label text-[13px] font-medium transition-colors duration-150 ${
                        activeEmergency
                          ? 'bg-critical-container text-on-critical-container font-semibold'
                          : active
                          ? 'bg-primary-container text-dark-navy font-semibold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <AppIcon
                          name={item.icon}
                          className={`w-[17px] h-[17px] shrink-0 ${
                            item.isCriticalIcon
                              ? active
                                ? 'text-critical'
                                : 'text-red-400'
                              : active
                              ? 'text-primary'
                              : 'text-primary-container/70'
                          }`}
                        />
                        <span className="whitespace-nowrap truncate">{item.label}</span>
                      </span>
                      {getBadge(item.id)}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: Mobile Actions & AI Policy Notice */}
        <div className="p-4 border-t border-white/10 bg-white/5 shrink-0 flex flex-col gap-3">
          <div className="flex flex-col gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => handleNavClick('live-conversations')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/10 text-white text-[12px] font-semibold hover:bg-white/15"
            >
              <span>AI Call Bots</span>
              <span className="font-mono text-secondary-container">{activeLiveCount} active</span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full text-left px-3 py-2 rounded-lg bg-white/10 text-white text-[12px] font-semibold hover:bg-white/15"
              >
                Sign out ({user.displayName || 'Staff'})
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="w-full text-left px-3 py-2 rounded-lg bg-primary text-on-primary text-[12px] font-semibold"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>
          <div className="flex items-start gap-2.5">
            <AppIcon name="verified_user" className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
            <p className="text-[12px] leading-[17px] text-white/75">
              AI assists triage &amp; scheduling. Emergency symptoms route immediately to clinical staff.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Application Bar */}
        <header className="sticky top-0 z-20 min-h-16 bg-surface-card border-b border-outline-subtle px-4 lg:px-6 flex items-center justify-between gap-3 lg:gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg border border-outline-subtle text-on-surface hover:bg-surface shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <AppIcon name="menu" className="w-5 h-5" />
            </button>

            {/* Contextual Search */}
            <div className="relative flex-1 min-w-0">
              <AppIcon
                name="search"
                className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={SEARCH_PLACEHOLDERS[activeScreen]}
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-surface border border-outline-subtle text-[13.5px] text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Right Status, Time, Notifications & Profile */}
          <div className="flex items-center gap-3 lg:gap-4 shrink-0">
            <div className="hidden md:flex items-center">
              <button
                type="button"
                onClick={() => handleNavClick('live-conversations')}
                title="View Live AI Call Bots"
                className="group flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full bg-surface hover:bg-secondary-container/60 border border-outline-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              >
                <div className="relative w-9 h-9 rounded-full overflow-hidden ring-2 ring-secondary/30 bg-secondary-container shrink-0 flex items-center justify-center">
                  {!botImgError ? (
                    <img
                      src={aiCallBotImage}
                      alt="MedCore AI Call Bot mascot"
                      referrerPolicy="no-referrer"
                      onError={() => setBotImgError(true)}
                      className="w-full h-full object-cover scale-110 group-hover:scale-115 transition-transform duration-200"
                    />
                  ) : (
                    <AppIcon name="smart_toy" className="w-5 h-5 text-secondary" />
                  )}
                </div>
                <div className="flex flex-col items-start leading-tight">
                  <span className="font-label text-[12px] font-semibold text-dark-navy whitespace-nowrap">
                    AI Call Bots
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[10.5px] text-secondary font-medium whitespace-nowrap tabular-nums">
                    <span className="inline-flex items-end gap-0.5 h-2.5" aria-hidden="true">
                      <span className="w-0.5 h-1.5 bg-secondary rounded-full animate-pulse" />
                      <span className="w-0.5 h-2.5 bg-secondary rounded-full animate-pulse [animation-delay:150ms]" />
                      <span className="w-0.5 h-1 bg-secondary rounded-full animate-pulse [animation-delay:300ms]" />
                    </span>
                    <span>{activeLiveCount} active</span>
                  </span>
                </div>
              </button>
            </div>

            <div className="hidden xl:flex flex-col items-end">
              <span className="font-label text-[12px] font-semibold text-dark-navy tabular-nums whitespace-nowrap">
                {dateText}
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted tabular-nums whitespace-nowrap">
                {clockText}
              </span>
            </div>

            {/* Notification Bell + Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Open notifications"
                className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg bg-surface-card border border-outline-subtle text-on-surface hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
              >
                <AppIcon name="notifications" className="w-[18px] h-[18px]" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-critical text-on-critical text-[11px] font-semibold tabular-nums">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface-card border border-outline-subtle rounded-lg shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-outline-subtle flex items-center justify-between">
                    <h2 className="font-title text-[14px] font-semibold text-dark-navy">
                      Notifications &amp; Alerts
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        markAllNotificationsRead();
                        setNotifOpen(false);
                      }}
                      className="font-label text-[12px] font-semibold text-primary hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-outline-subtle max-h-80 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (n.targetScreen) setActiveScreen(n.targetScreen);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left p-4 flex items-start gap-3 hover:bg-surface transition-colors ${
                          n.variant === 'critical' && n.unread ? 'bg-critical-container/40' : ''
                        }`}
                      >
                        <AppIcon
                          name={n.icon}
                          className={`w-[18px] h-[18px] shrink-0 mt-0.5 ${
                            n.variant === 'critical'
                              ? 'text-critical'
                              : n.variant === 'warning'
                              ? 'text-on-warning-container'
                              : n.variant === 'success'
                              ? 'text-on-success-container'
                              : 'text-primary'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-title text-[14px] font-semibold text-dark-navy">
                              {n.title}
                            </p>
                            {n.unread && (
                              <span className="text-[11px] font-semibold text-primary shrink-0">
                                New
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-on-surface mt-1">{n.description}</p>
                          <span className="font-mono text-[11px] text-on-surface-muted mt-1 block">
                            {n.timeAgo}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Logged-in Administrator Profile & Firebase Auth */}
            <div className="flex items-center gap-2.5 pl-3 border-l border-outline-subtle">
              {user ? (
                <>
                  <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label text-[12px] font-semibold shrink-0 overflow-hidden">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Staff'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (user.displayName || 'ER').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="hidden sm:flex flex-col">
                    <span className="font-title text-[13px] font-semibold text-dark-navy leading-tight whitespace-nowrap">
                      {user.displayName || 'Hospital Lead'}
                    </span>
                    <span className="text-[11px] text-on-success-container font-medium whitespace-nowrap">
                      {cloudSynced ? 'Firestore Synced' : 'Signed In'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    title="Sign out"
                    aria-label="Sign out"
                    className="p-1.5 rounded-lg text-on-surface-muted hover:text-dark-navy hover:bg-surface transition-colors"
                  >
                    <AppIcon name="logout" className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label text-[12px] font-semibold shrink-0">
                    ER
                  </div>
                  <div className="hidden sm:flex flex-col">
                    <span className="font-title text-[13.5px] font-semibold text-dark-navy leading-tight whitespace-nowrap">
                      Dr. Elena Rostova
                    </span>
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void signInWithGoogle()}
                      className="text-left text-[11px] font-semibold text-primary hover:underline whitespace-nowrap"
                    >
                      {signingIn ? 'Signing in...' : 'Sign in with Google'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto min-w-0">{children}</main>
      </div>
    </div>
  );
};
