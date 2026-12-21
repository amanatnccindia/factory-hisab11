import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Clock, LogOut } from 'lucide-react';
import { ERPProvider } from '@/store/useERPStore';
import {
  AuthProvider,
  useAuth,
  hasPermission,
  getFirstPermittedPath,
  type FeatureKey,
} from '@/store/useAuthStore';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { SyncStatusDrawer } from '@/components/layout/SyncStatusPill';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { AssistantDrawer } from '@/components/layout/AssistantDrawer';
import { NotificationsDrawer, QuickGuideModal } from '@/components/layout/NotificationsAndGuide';
import { ToastContainer } from '@/components/layout/ToastContainer';
import { Button, Card } from '@/components/ui/Atelier';

import { HomePage } from '@/pages/HomePage';
import { NewProjectPage } from '@/pages/NewProjectPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { StorePage } from '@/pages/StorePage';
import { BillsPage } from '@/pages/BillsPage';
import { TeamPage } from '@/pages/TeamPage';
import { TasksPage } from '@/pages/TasksPage';
import { OperationsPage } from '@/pages/OperationsPage';
import {
  CollectionsPage,
  CuttingRoomPage,
  QualityAqlPage,
  SewingLinesPage,
} from '@/pages/FloorStudioPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { LoginPage } from '@/pages/LoginPage';
import { SignupPage } from '@/pages/SignupPage';

const PendingApprovalScreen: React.FC = () => {
  const { currentUser, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-ochre-bg text-ochre-text flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-navy">
          {currentUser?.approvalStatus === 'rejected' ? 'Access Declined' : 'Waiting for Admin Approval'}
        </h1>
        <p className="text-xs text-slate-muted leading-relaxed">
          Signed in as <strong>{currentUser?.fullName}</strong> ({currentUser?.role}).{' '}
          {currentUser?.approvalStatus === 'rejected'
            ? 'Your access request was declined by the Owner.'
            : 'The Factory Owner/Admin must approve your account inside HR → Access & Approvals before you can view factory data.'}
        </p>
        <Button
          variant="secondary"
          className="w-full"
          onClick={async () => {
            await signOut();
            navigate('/login');
          }}
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </Button>
      </Card>
    </div>
  );
};

const AppShell: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  if (!currentUser) {
    return (
      <Routes>
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  if (currentUser.approvalStatus !== 'approved') {
    return <PendingApprovalScreen />;
  }

  const fallbackPath = getFirstPermittedPath(currentUser);
  const guard = (feature: FeatureKey, node: React.ReactElement) =>
    hasPermission(currentUser, feature) ? node : <Navigate to={fallbackPath} replace />;

  return (
    <div className="min-h-[100dvh] bg-canvas text-slate-ink lg:pl-[252px] flex flex-col">
      <AppSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenSync={() => setSyncOpen(true)}
      />

      <AppHeader
        onOpenMenu={() => setMobileMenuOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
        onOpenNotifications={() => setNotifOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto pt-5 safe-main">
        <Routes>
          <Route path="/" element={guard('dashboard', <HomePage />)} />
          <Route path="/login" element={<Navigate to={fallbackPath} replace />} />
          <Route path="/signup" element={<Navigate to={fallbackPath} replace />} />
          <Route path="/projects" element={guard('projects', <ProjectsPage />)} />
          <Route path="/projects/new" element={guard('projects', <NewProjectPage />)} />
          <Route path="/projects/:id" element={guard('projects', <ProjectDetailPage />)} />
          <Route path="/ops" element={<OperationsPage />} />
          <Route path="/collections" element={guard('collections', <CollectionsPage />)} />
          <Route path="/cutting" element={guard('cutting', <CuttingRoomPage />)} />
          <Route path="/lines" element={guard('lines', <SewingLinesPage />)} />
          <Route path="/quality" element={guard('quality', <QualityAqlPage />)} />
          <Route path="/tasks" element={guard('tasks', <TasksPage />)} />
          <Route path="/products" element={guard('products', <ProductsPage />)} />
          <Route path="/store" element={guard('store', <StorePage />)} />
          <Route path="/bills" element={guard('bills', <BillsPage />)} />
          <Route path="/hr" element={guard('hr', <TeamPage />)} />
          <Route path="/team" element={guard('hr', <TeamPage />)} />
          <Route path="/reports" element={guard('reports', <ReportsPage />)} />
          <Route path="/settings" element={guard('settings', <SettingsPage />)} />
          <Route path="*" element={<Navigate to={fallbackPath} replace />} />
        </Routes>
      </main>

      <MobileTabBar
        onOpenSync={() => setSyncOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
      />
      <AssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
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
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ERPProvider>
  );
}
