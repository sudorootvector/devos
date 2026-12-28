import React from 'react';
import { AppProvider, useApp } from './store/useAppStore';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { CommandPalette } from './components/CommandPalette';
import { GlobalSearch } from './components/GlobalSearch';
import { OnboardingModal } from './components/OnboardingModal';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { CodeStudioPage } from './pages/CodeStudioPage';
import { AISessionsPage } from './pages/AISessionsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { APIUniversePage } from './pages/APIUniversePage';
import { DatabaseStudioPage } from './pages/DatabaseStudioPage';
import { TestingLabPage } from './pages/TestingLabPage';
import { DeploymentsPage } from './pages/DeploymentsPage';
import { AutomationsPage } from './pages/AutomationsPage';
import { SnippetsPage } from './pages/SnippetsPage';
import { ActivityPage } from './pages/ActivityPage';
import { LearningPage } from './pages/LearningPage';
import { SettingsPage } from './pages/SettingsPage';

function Shell() {
  const { section, ready } = useApp();

  const renderPage = () => {
    switch (section) {
      case 'home': return <HomePage />;
      case 'projects': return <ProjectsPage />;
      case 'code-studio': return <CodeStudioPage />;
      case 'ai-sessions': return <AISessionsPage />;
      case 'integrations': return <IntegrationsPage />;
      case 'api-universe': return <APIUniversePage />;
      case 'database-studio': return <DatabaseStudioPage />;
      case 'testing-lab': return <TestingLabPage />;
      case 'deployments': return <DeploymentsPage />;
      case 'automations': return <AutomationsPage />;
      case 'snippets': return <SnippetsPage />;
      case 'activity': return <ActivityPage />;
      case 'learning': return <LearningPage />;
      case 'settings': return <SettingsPage />;
      default: return <HomePage />;
    }
  };

  if (!ready) {
    return (
      <div style={{ height: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg)', color: 'var(--text-secondary)' }}>
        Starting DevOS...
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-area">
        <TopBar />
        <main className="page-scroll">{renderPage()}</main>
      </div>
      <CommandPalette />
      <GlobalSearch />
      <OnboardingModal />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
