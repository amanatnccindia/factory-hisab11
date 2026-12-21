import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Bell, BookOpen, LogOut, Moon, Plus, Search, Settings, Sparkles, Sun } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth, isAdminOrAccountant } from '@/store/useAuthStore';
import { SyncStatusPill } from '@/components/layout/SyncStatusPill';
import { cn } from '@/lib/format';

const ADMIN_NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/ops', label: 'Ops' },
  { to: '/tasks', label: 'Tasks' },
  { to: '/products', label: 'Products' },
  { to: '/store', label: 'Materials' },
  { to: '/bills', label: 'Bills' },
  { to: '/hr', label: 'HR' },
  { to: '/reports', label: 'Reports' },
];

const WORKER_NAV_ITEMS = [
  { to: '/tasks', label: 'My Tasks' },
  { to: '/products', label: 'Products' },
  { to: '/store', label: 'Materials' },
];

export const AppHeader: React.FC<{
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onOpenAssistant: () => void;
  onOpenNotifications: () => void;
  onOpenGuide: () => void;
}> = ({ onOpenSearch, onOpenSync, onOpenAssistant, onOpenNotifications, onOpenGuide }) => {
  const { state, updateSettings } = useERP();
  const { currentUser, signOut } = useAuth();
  const navigate = useNavigate();
  const isDark = state.settings.theme === 'dark';
  const canManageAll = isAdminOrAccountant(currentUser?.role);
  const navItems = canManageAll ? ADMIN_NAV_ITEMS : WORKER_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white/65 backdrop-blur-2xl shadow-[0_1px_12px_rgba(15,23,42,0.04)] safe-header flex items-end pb-2.5 no-print">
      <div className="max-w-[1360px] mx-auto w-full flex items-center justify-between gap-3">
        {/* Brand Wordmark */}
        <NavLink to="/" className="flex items-center gap-2.5 shrink-0 group">
          <span className="w-8 h-8 rounded-[9px] bg-navy flex items-center justify-center text-canvas font-serif font-semibold text-base shadow-sm relative">
            {state.settings.brandName.charAt(0).toUpperCase()}
            <span className="absolute bottom-[5px] left-[7px] right-[7px] h-[2px] bg-brass rounded-full" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-serif text-[18px] font-semibold tracking-[-0.02em] text-navy">
              {state.settings.brandName}
            </span>
            <span className="text-[10px] tracking-[0.06em] uppercase text-slate-subtle hidden sm:block mt-0.5">
              Atelier Ledger
            </span>
          </div>
        </NavLink>

        {/* Center Desktop Navigation — Role-Based */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative px-3.5 py-2 text-sm font-medium rounded-full transition min-h-[38px] flex items-center',
                  isActive
                    ? 'text-navy bg-navy-soft/70'
                    : 'text-slate-muted hover:text-navy hover:bg-linen/70'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-5 h-[2px] rounded-full bg-brass" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {canManageAll && (
            <button
              type="button"
              onClick={onOpenAssistant}
              className="inline-flex items-center gap-1.5 min-h-[36px] rounded-full border border-brass/35 bg-brass-soft px-3 text-xs font-medium text-brass-dark hover:bg-brass/20 transition whitespace-nowrap"
              aria-label="Open Assistant"
              title="Ask Factory Assistant"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Assistant</span>
            </button>
          )}

          {canManageAll && <SyncStatusPill onOpenDrawer={onOpenSync} />}

          {!canManageAll && currentUser && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-navy-soft text-navy">
              Worker View • {currentUser.role}
            </span>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-1.5 min-h-[36px] min-w-[36px] justify-center rounded-full border border-border-warm bg-white px-2.5 text-xs text-slate-muted hover:text-navy hover:border-border-strong transition"
            aria-label="Search"
            title="Search (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden xl:inline text-[10px] text-slate-subtle border border-border-warm rounded px-1">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-border-warm bg-white text-slate-muted hover:text-navy hover:border-border-strong transition"
            aria-label="Notifications"
            title="Alerts & Notifications"
          >
            <Bell className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="hidden xl:inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-border-warm bg-white text-slate-muted hover:text-navy hover:border-border-strong transition"
            aria-label="Quick Guide"
            title="Quick Factory Guide"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-border-warm bg-white text-slate-muted hover:text-navy hover:border-border-strong transition"
            aria-label="Toggle Light / Dark Glass Theme"
            title={isDark ? 'Switch to Crisp iOS Liquid Glass (Light)' : 'Switch to Midnight FlowSense Glass (Dark)'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {canManageAll && (
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="hidden sm:inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-border-warm bg-white text-slate-muted hover:text-navy hover:border-border-strong transition"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login');
              }}
              className="hidden sm:inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full border border-border-warm bg-white text-slate-muted hover:text-terracotta-text hover:border-terracotta-border transition"
              aria-label="Sign Out"
              title={`Sign out (${currentUser.fullName})`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}

          {canManageAll && (
            <button
              type="button"
              onClick={() => navigate('/projects/new')}
              className="hidden md:inline-flex items-center gap-1.5 min-h-[38px] rounded-full bg-navy hover:bg-navy-hover text-white px-4 text-xs font-medium shadow-sm transition whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
