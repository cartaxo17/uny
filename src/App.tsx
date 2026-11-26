import React, { useEffect, useState } from 'react';
import { useUny } from './context/UnyContext';
import type { NavSection } from './types/uny';
import { AuthPage } from './pages/AuthPage';
import { Layout } from './components/Layout';
import { TransactionModal } from './components/TransactionModal';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { CardsPage } from './pages/CardsPage';
import { ThirdPartiesPage } from './pages/ThirdPartiesPage';
import { DebtsPage } from './pages/DebtsPage';
import { GoalsPage } from './pages/GoalsPage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { TelegramSimulatorPage } from './pages/TelegramSimulatorPage';
import { SettingsPage } from './pages/SettingsPage';
import { ChildDashboardPage } from './pages/ChildDashboardPage';
import { EmployeeDashboardPage } from './pages/EmployeeDashboardPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

export const App: React.FC = () => {
  const { authStep, effectiveRole, activeWorkspace, currentUser } = useUny();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);

  // Reset section cleanly whenever authenticated user changes
  useEffect(() => {
    setActiveSection('dashboard');
  }, [currentUser?.id]);

  if (authStep !== 'AUTHENTICATED') {
    return <AuthPage />;
  }

  const renderPage = () => {
    if (effectiveRole === 'SUPER_ADMIN' || !activeWorkspace) {
      return <SuperAdminPage />;
    }
    if (effectiveRole === 'CHILD') {
      return <ChildDashboardPage />;
    }
    if (effectiveRole === 'EMPLOYEE') {
      return <EmployeeDashboardPage />;
    }

    switch (activeSection) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={setActiveSection}
            onOpenNewTransaction={() => setTxModalOpen(true)}
          />
        );
      case 'transactions':
        return <TransactionsPage onOpenNewTransaction={() => setTxModalOpen(true)} />;
      case 'cards':
        return <CardsPage />;
      case 'third_parties':
        return <ThirdPartiesPage />;
      case 'debts':
        return <DebtsPage />;
      case 'goals':
        return <GoalsPage />;
      case 'investments':
        return <InvestmentsPage />;
      case 'telegram':
        return <TelegramSimulatorPage />;
      case 'settings':
        return <SettingsPage />;
      case 'super_admin':
        return <SuperAdminPage />;
      default:
        return (
          <DashboardPage
            onNavigate={setActiveSection}
            onOpenNewTransaction={() => setTxModalOpen(true)}
          />
        );
    }
  };

  return (
    <Layout
      activeSection={
        effectiveRole === 'SUPER_ADMIN' || !activeWorkspace ? 'super_admin' : activeSection
      }
      onSelectSection={setActiveSection}
      onOpenNewTransaction={() => setTxModalOpen(true)}
    >
      {renderPage()}
      <TransactionModal open={txModalOpen} onClose={() => setTxModalOpen(false)} />
    </Layout>
  );
};

export default App;
