import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { ERPProvider } from '@/store/useERPStore';
import { AppHeader } from '@/components/layout/AppHeader';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { SyncStatusDrawer } from '@/components/layout/SyncStatusPill';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { AssistantDrawer } from '@/components/layout/AssistantDrawer';
import { ToastContainer } from '@/components/layout/ToastContainer';

import { HomePage } from '@/pages/HomePage';
import { NewProjectPage } from '@/pages/NewProjectPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { StorePage } from '@/pages/StorePage';
import { BillsPage } from '@/pages/BillsPage';
import { TeamPage } from '@/pages/TeamPage';
import { TasksPage } from '@/pages/TasksPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

const AppShell: React.FC = () => {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-slate-ink">
      <AppHeader
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto pt-5 safe-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/new" element={<NewProjectPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>

      <MobileTabBar
        onOpenSync={() => setSyncOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
      />
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SyncStatusDrawer
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        onGoToSettings={() => navigate('/settings')}
      />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ERPProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ERPProvider>
  );
}
