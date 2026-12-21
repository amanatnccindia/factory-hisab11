import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Database,
  Factory,
  FlaskConical,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  RefreshCw,
  Ruler,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth, hasPermission, type FeatureKey } from '@/store/useAuthStore';
import { cn } from '@/lib/format';

interface NavSubItem {
  label: string;
  to: string;
  feature?: FeatureKey;
}

interface NavItem {
  num: string;
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  feature: FeatureKey;
  matchPrefixes?: string[];
  children?: NavSubItem[];
}

const SIDEBAR_ITEMS: NavItem[] = [
  { num: '01', label: 'Dashboard', to: '/', icon: LayoutDashboard, feature: 'dashboard' },
  {
    num: '02',
    label: 'Projects & Orders',
    to: '/projects',
    icon: FolderKanban,
    feature: 'projects',
    matchPrefixes: ['/projects'],
    children: [
      { label: 'All Projects', to: '/projects', feature: 'projects' },
      { label: '+ New Project / PO', to: '/projects/new', feature: 'projects' },
    ],
  },
  { num: '03', label: 'Product Dev & BOM', to: '/products', icon: Layers, feature: 'products' },
  { num: '03b', label: 'Collections', to: '/collections', icon: FlaskConical, feature: 'collections' },
  { num: '04', label: 'Sampling Mgmt', to: '/ops?tab=sampling', icon: FlaskConical, feature: 'sampling' },
  { num: '05', label: 'Purchase Orders', to: '/ops?tab=po', icon: ShoppingCart, feature: 'purchase_orders' },
  { num: '06', label: 'Materials & Store', to: '/store', icon: Ruler, feature: 'store' },
  {
    num: '07',
    label: 'Shop-Floor Ops',
    to: '/cutting',
    icon: Factory,
    feature: 'shop_floor',
    matchPrefixes: ['/cutting', '/lines', '/quality', '/ops'],
    children: [
      { label: 'Cutting Room', to: '/cutting', feature: 'cutting' },
      { label: 'Sewing Lines', to: '/lines', feature: 'lines' },
      { label: 'Quality (AQL)', to: '/quality', feature: 'quality' },
      { label: 'Racks & Bundles', to: '/ops?tab=racks', feature: 'shop_floor' },
      { label: 'Operator Terminal', to: '/ops?tab=terminal', feature: 'shop_floor' },
      { label: 'Dept. Handovers', to: '/ops?tab=handovers', feature: 'shop_floor' },
      { label: 'Machines Master', to: '/ops?tab=machines', feature: 'shop_floor' },
    ],
  },
  { num: '08', label: 'Dispatch & Delivery', to: '/ops?tab=dispatch', icon: Truck, feature: 'dispatch' },
  { num: '09', label: 'Tasks & Reminders', to: '/tasks', icon: CheckSquare, feature: 'tasks' },
  { num: '10', label: 'Bills & Vendor Dues', to: '/bills', icon: ReceiptText, feature: 'bills' },
  { num: '11', label: 'HR, Team & Payroll', to: '/hr', icon: Users, feature: 'hr', matchPrefixes: ['/hr', '/team'] },
  { num: '12', label: 'Reports, GST & P&L', to: '/reports', icon: BarChart3, feature: 'reports' },
  { num: '13', label: 'Master Data & Sync', to: '/settings', icon: Settings, feature: 'settings' },
];

export function getActiveHeaderTitle(pathname: string, search: string): string {
  const full = `${pathname}${search}`;
  if (full.includes('tab=sampling')) return '04 · Sampling Management';
  if (full.includes('tab=po')) return '05 · Purchase Orders';
  if (full.includes('tab=racks')) return '07 · Racks & Bundles';
  if (full.includes('tab=terminal')) return '07 · Operator Terminal';
  if (full.includes('tab=handovers')) return '07 · Dept. Handovers';
  if (full.includes('tab=machines')) return '07 · Machines Master';
  if (full.includes('tab=dispatch')) return '08 · Dispatch & Delivery';
  if (pathname === '/') return '01 · Dashboard';
  if (pathname.startsWith('/projects/new')) return '02 · New Project / PO';
  if (pathname.startsWith('/projects/')) return '02 · Project Workspace';
  if (pathname.startsWith('/projects')) return '02 · Projects & Orders';
  if (pathname.startsWith('/collections')) return 'Collections';
  if (pathname.startsWith('/cutting')) return '07 · Cutting Room';
  if (pathname.startsWith('/lines')) return '07 · Sewing Lines';
  if (pathname.startsWith('/quality')) return '07 · Quality (AQL)';
  if (pathname.startsWith('/products')) return '03 · Product Dev & BOM';
  if (pathname.startsWith('/store')) return '06 · Materials & Store';
  if (pathname.startsWith('/ops')) return '07 · Shop-Floor Operations';
  if (pathname.startsWith('/tasks')) return '09 · Tasks & Reminders';
  if (pathname.startsWith('/bills')) return '10 · Bills & Vendor Dues';
  if (pathname.startsWith('/hr') || pathname.startsWith('/team')) return '11 · HR, Team & Payroll';
  if (pathname.startsWith('/reports')) return '12 · Reports, GST & P&L';
  if (pathname.startsWith('/settings')) return '13 · Master Data & Sync';
  return '01 · Dashboard';
}

export const AppSidebar: React.FC<{
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSync: () => void;
}> = ({ mobileOpen, onCloseMobile, onOpenSync }) => {
  const { state } = useERP();
  const { currentUser, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ '02': false, '07': true });

  const canSync = hasPermission(currentUser, 'settings');
  const items = SIDEBAR_ITEMS.map((item) => {
    if (item.children) {
      const visibleChildren = item.children.filter((sub) =>
        sub.feature ? hasPermission(currentUser, sub.feature) : true
      );
      if (visibleChildren.length === 0 && !hasPermission(currentUser, item.feature)) return null;
      return { ...item, children: visibleChildren, to: visibleChildren[0]?.to || item.to };
    }
    return hasPermission(currentUser, item.feature) ? item : null;
  }).filter(Boolean) as NavItem[];

  const initials = (currentUser?.fullName || 'AD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isRouteActive = (item: NavItem) => {
    const currentFull = `${location.pathname}${location.search}`;
    if (item.to.includes('?')) {
      return currentFull === item.to;
    }
    if (item.to === '/') return location.pathname === '/';
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((p) => location.pathname.startsWith(p));
    }
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-4 pt-4 pb-3 border-b border-border-warm">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              navigate('/');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#9E2A3B] to-[#C24157] text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
              {state.settings.brandName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-slate-ink truncate leading-tight">
                {state.settings.brandName}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-navy truncate">
                Factory ERP · INR (₹)
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-subtle hover:bg-linen"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Company Mini Card */}
        <div className="mt-3 px-2.5 py-2 rounded-xl bg-canvas border border-border-warm flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-navy-soft text-navy text-[10px] font-bold flex items-center justify-center shrink-0">
            IN
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-ink truncate">
              {state.settings.companyLegalName || state.settings.brandName}
            </div>
            <div className="text-[10px] text-slate-subtle truncate">
              {state.settings.gstin ? `GST: ${state.settings.gstin}` : 'Indian Rupees (₹)'}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Numbered Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item);
          const hasChildren = item.children && item.children.length > 0;
          const isOpen = !!expanded[item.num];

          return (
            <div key={item.num}>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    if (hasChildren) {
                      setExpanded((prev) => ({ ...prev, [item.num]: !prev[item.num] }));
                    }
                    onCloseMobile();
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition text-left min-h-[38px] group',
                    active
                      ? 'bg-navy-soft text-navy font-semibold'
                      : 'text-slate-muted hover:bg-linen hover:text-slate-ink font-medium'
                  )}
                >
                  <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-navy' : 'text-slate-subtle group-hover:text-slate-ink')} />
                  <span className="truncate flex-1">
                    <span className="text-[11px] opacity-65 tabular-nums mr-1">{item.num} ·</span>
                    {item.label}
                  </span>
                  {active && !hasChildren && (
                    <span className="w-2 h-2 rounded-full bg-brass shrink-0" />
                  )}
                  {hasChildren && (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((prev) => ({ ...prev, [item.num]: !prev[item.num] }));
                      }}
                      className="p-0.5 rounded hover:bg-black/5"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </span>
                  )}
                </button>
              </div>

              {hasChildren && isOpen && (
                <div className="ml-7 mt-0.5 mb-1 pl-2.5 border-l border-border-warm space-y-0.5">
                  {item.children!.map((sub) => {
                    const subActive = `${location.pathname}${location.search}` === sub.to;
                    return (
                      <NavLink
                        key={sub.to}
                        to={sub.to}
                        onClick={onCloseMobile}
                        className={cn(
                          'block px-2.5 py-1.5 rounded-lg text-[12px] transition truncate',
                          subActive
                            ? 'text-navy bg-navy-soft/70 font-semibold'
                            : 'text-slate-subtle hover:text-slate-ink hover:bg-linen'
                        )}
                      >
                        {sub.label}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {canSync && (
          <button
            type="button"
            onClick={() => {
              onOpenSync();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-slate-muted hover:bg-linen hover:text-slate-ink transition min-h-[38px] text-left"
          >
            <RefreshCw className="w-4 h-4 shrink-0 text-slate-subtle" />
            <span className="truncate flex-1">
              <span className="text-[11px] opacity-65 tabular-nums mr-1">14 ·</span>
              Sheet Sync Ledger
            </span>
          </button>
        )}
      </div>

      {/* Bottom User Card */}
      {currentUser && (
        <div className="p-3 border-t border-border-warm bg-[#FCF8F8] safe-sheet lg:pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-navy-soft text-navy text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-ink truncate">
                  {currentUser.fullName}
                </div>
                <div className="text-[10px] text-slate-subtle truncate">
                  {currentUser.role} · {currentUser.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login');
              }}
              className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg transition shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:fixed lg:inset-y-0 lg:left-0 z-40 bg-[#FCF9F9] border-r border-border-warm no-print">
        {renderNavContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[276px] max-w-[85vw] h-full bg-[#FCF9F9] border-r border-border-warm shadow-2xl z-10">
            {renderNavContent()}
          </aside>
        </div>
      )}
    </>
  );
};
