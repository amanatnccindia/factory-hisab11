import React from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, BookOpen, Factory, Menu, Moon, Search, Sparkles, Sun } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth, isAdminOrAccountant } from '@/store/useAuthStore';
import { SyncStatusPill } from '@/components/layout/SyncStatusPill';
import { getActiveHeaderTitle } from '@/components/layout/AppSidebar';

export const AppHeader: React.FC<{
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onOpenAssistant: () => void;
  onOpenNotifications: () => void;
  onOpenGuide: () => void;
}> = ({
  onOpenMenu,
  onOpenSearch,
  onOpenSync,
  onOpenAssistant,
  onOpenNotifications,
  onOpenGuide,
}) => {
  const { state, updateSettings } = useERP();
  const { currentUser } = useAuth();
  const location = useLocation();
  const isDark = state.settings.theme === 'dark';
  const canManageAll = isAdminOrAccountant(currentUser?.role);
  const title = getActiveHeaderTitle(location.pathname, location.search);

  const initials = (currentUser?.fullName || 'AD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-border-warm bg-white/90 backdrop-blur-xl safe-header flex items-end pb-2.5 no-print">
      <div className="w-full flex items-center justify-between gap-3">
        {/* Left: Hamburger (mobile) + Page Section Title + Company Pill */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-border-warm bg-canvas text-slate-ink shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Factory className="w-4 h-4 text-navy hidden sm:block shrink-0" />
            <span className="text-[14px] sm:text-[15px] font-bold text-slate-ink truncate">
              {title}
            </span>
          </div>
          <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas border border-border-warm text-[11px] font-medium text-slate-muted shrink-0">
            <span className="w-4 h-4 rounded-full bg-navy-soft text-navy text-[9px] font-bold inline-flex items-center justify-center">
              ₹
            </span>
            {state.settings.brandName}
          </span>
        </div>

        {/* Center: Prominent Global Search / Jump Bar (TextileFlow style!) */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex-1 max-w-[440px] h-10 rounded-full border border-border-strong/70 bg-[#FAF6F6] hover:bg-white hover:border-navy/40 px-3.5 flex items-center gap-2.5 text-left transition shadow-inner shadow-black/[0.01] min-w-[40px]"
          aria-label="Search or jump to any module, order, material, bill, or action"
        >
          <Search className="w-4 h-4 text-navy shrink-0" />
          <span className="text-[13px] text-slate-subtle truncate flex-1 hidden sm:inline">
            Search or jump to any project, PO, material, GST, action…
          </span>
          <span className="text-[13px] text-slate-subtle truncate flex-1 sm:hidden">
            Search…
          </span>
          <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white border border-border-warm text-[10px] font-semibold text-navy shrink-0">
            ⌘K
          </kbd>
        </button>

        {/* Right: Guide, Assistant, Sync, Theme, Bell, User Avatar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border-warm bg-white hover:bg-linen text-xs font-medium text-slate-ink transition whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-subtle" />
            Project Guide
          </button>

          {canManageAll && (
            <button
              type="button"
              onClick={onOpenAssistant}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-brass/30 bg-brass-soft text-brass-dark hover:bg-brass/20 transition"
              title="Factory AI Assistant"
              aria-label="Factory AI Assistant"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          )}

          {canManageAll && (
            <div className="hidden 2xl:block">
              <SyncStatusPill onOpenDrawer={onOpenSync} />
            </div>
          )}

          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-border-warm bg-white text-slate-muted hover:text-slate-ink transition"
            title={isDark ? 'Switch to Light Rose-Ivory Theme' : 'Switch to Dark Glass Theme'}
            aria-label="Toggle Theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-border-warm bg-white text-slate-muted hover:text-slate-ink transition relative"
            title="Alerts & Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
          </button>

          <span
            className="w-9 h-9 rounded-full bg-navy-soft text-navy text-xs font-bold inline-flex items-center justify-center border border-navy/15 shrink-0"
            title={currentUser ? `${currentUser.fullName} (${currentUser.role})` : 'Owner'}
          >
            {initials}
          </span>
        </div>
      </div>
    </header>
  );
};
