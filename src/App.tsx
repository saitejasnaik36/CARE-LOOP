import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider, useHospital } from './context/HospitalContext';
import { AppointmentManagementScreen } from './screens/AppointmentManagementScreen';
import { CallHistoryScreen } from './screens/CallHistoryScreen';
import { ConversationAnalyticsScreen } from './screens/ConversationAnalyticsScreen';
import { ConversationDetailScreen } from './screens/ConversationDetailScreen';
import { DepartmentEnquiriesScreen } from './screens/DepartmentEnquiriesScreen';
import { DepartmentManagementScreen } from './screens/DepartmentManagementScreen';
import { DoctorManagementScreen } from './screens/DoctorManagementScreen';
import { EmergencyEscalationsScreen } from './screens/EmergencyEscalationsScreen';
import { HumanInboxScreen } from './screens/HumanInboxScreen';
import { LiveConversationsScreen } from './screens/LiveConversationsScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { PatientManagementScreen } from './screens/PatientManagementScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SimulationLabScreen } from './screens/SimulationLabScreen';

const ScreenRouter: React.FC = () => {
  const { activeScreen, resetDemoData } = useHospital();

  const renderScreen = () => {
    switch (activeScreen) {
      case 'overview':
        return <OverviewScreen />;
      case 'simulation-lab':
        return <SimulationLabScreen />;
      case 'live-conversations':
        return <LiveConversationsScreen />;
      case 'conversation-detail':
        return <ConversationDetailScreen />;
      case 'patients':
        return <PatientManagementScreen />;
      case 'appointments':
        return <AppointmentManagementScreen />;
      case 'emergencies':
        return <EmergencyEscalationsScreen />;
      case 'call-history':
        return <CallHistoryScreen />;
      case 'analytics':
        return <ConversationAnalyticsScreen />;
      case 'inbox':
        return <HumanInboxScreen />;
      case 'doctors':
        return <DoctorManagementScreen />;
      case 'departments':
        return <DepartmentManagementScreen />;
      case 'department-enquiries':
        return <DepartmentEnquiriesScreen />;
      case 'reports':
        return <ReportsScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <OverviewScreen />;
    }
  };

  return (
    <ErrorBoundary scope="screen" resetKey={activeScreen} onResetData={resetDemoData}>
      {renderScreen()}
    </ErrorBoundary>
  );
};

export default function App() {
  return (
    <ErrorBoundary scope="app">
      <AuthProvider>
        <HospitalProvider>
          <Layout>
            <ScreenRouter />
          </Layout>
        </HospitalProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
