import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  FolderKanban,
  Plus,
  ReceiptText,
  MoreHorizontal,
  Package,
  Users,
  BarChart3,
  Settings,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/format';
import { SheetModal } from '@/components/ui/Atelier';

export const MobileTabBar: React.FC<{
  onOpenSync: () => void;
  onOpenAssistant: () => void;
}> = ({ onOpenSync, onOpenAssistant }) => {
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] text-[10px] font-medium transition',
      isActive ? 'text-navy' : 'text-slate-subtle'
    );

  const moreLinks = [
    { to: '/ops', label: 'Shop-Floor Ops', desc: 'Sampling, POs, Racks, Terminal, Handovers, Dispatch, Machines', icon: Layers },
    { to: '/tasks', label: 'Tasks & Reminders', desc: 'Daily deadlines & WhatsApp reminders', icon: RefreshCw },
    { to: '/products', label: 'Products & Designs', desc: 'Images, cloth codes & component BOMs', icon: Layers },
    { to: '/store', label: 'Cloth & Packing Store', desc: 'Rolls, trims & packing remaining', icon: Package },
    { to: '/hr', label: 'HR & Salaries', desc: 'User approvals, roles, payroll & karigars', icon: Users },
    { to: '/reports', label: 'Reports & P&L', desc: 'Client matrix & profit analysis', icon: BarChart3 },
    { to: '/settings', label: 'Settings', desc: 'Brand, GST & Google Sheets setup', icon: Settings },
  ];

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/80 bg-white/72 backdrop-blur-2xl shadow-[0_-4px_24px_rgba(15,23,42,0.06)] safe-bottom-bar flex items-end pt-1.5 no-print"
      >
        <div className="w-full flex items-center justify-around">
          <NavLink to="/" end className={linkClass}>
            <Home className="w-5 h-5" />
            <span>Home</span>
          </NavLink>

          <NavLink to="/projects" className={linkClass}>
            <FolderKanban className="w-5 h-5" />
            <span>Projects</span>
          </NavLink>

          <div className="flex-1 flex justify-center -mt-5">
            <button
              type="button"
              onClick={() => navigate('/projects/new')}
              aria-label="New Project"
              className="w-14 h-14 rounded-full bg-navy text-white shadow-lg border-4 border-[#FAF9F6] flex items-center justify-center active:scale-95 transition"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <NavLink to="/bills" className={linkClass}>
            <ReceiptText className="w-5 h-5" />
            <span>Bills</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[48px] text-[10px] font-medium text-slate-subtle"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <SheetModal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More Tools"
        subtitle="Jump to any factory module or sync ledger."
      >
        <div className="grid grid-cols-1 gap-2">
          {moreLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  navigate(item.to);
                }}
                className="flex items-center gap-3.5 p-3.5 rounded-[12px] border border-border-warm bg-white hover:bg-linen/60 text-left transition min-h-[56px]"
              >
                <span className="w-10 h-10 rounded-[10px] bg-navy-soft text-navy flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-sm font-medium text-slate-ink">{item.label}</div>
                  <div className="text-xs text-slate-subtle">{item.desc}</div>
                </div>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenAssistant();
            }}
            className="flex items-center gap-3.5 p-3.5 rounded-[12px] border border-navy/20 bg-navy-soft text-left transition min-h-[56px] mt-1"
          >
            <span className="w-10 h-10 rounded-[10px] bg-navy text-white flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </span>
            <div>
              <div className="text-sm font-medium text-navy">Factory Assistant</div>
              <div className="text-xs text-slate-muted">Ask about orders, cloth codes, tasks &amp; profit</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenSync();
            }}
            className="flex items-center gap-3.5 p-3.5 rounded-[12px] border border-brass/30 bg-brass-soft text-left transition min-h-[56px] mt-1"
          >
            <span className="w-10 h-10 rounded-[10px] bg-white text-brass-dark flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </span>
            <div>
              <div className="text-sm font-medium text-brass-dark">Google Sheet Sync</div>
              <div className="text-xs text-brass-dark/80">View sync log, resync or export CSV</div>
            </div>
          </button>
        </div>
      </SheetModal>
    </>
  );
};
