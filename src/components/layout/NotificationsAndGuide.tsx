import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BookOpen, ArrowRight } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth } from '@/store/useAuthStore';
import { getItemStockStatus } from '@/lib/calculations';
import { todayISO } from '@/lib/format';
import { Badge, SheetModal } from '@/components/ui/Atelier';

export const NotificationsDrawer: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { state } = useERP();
  const { accounts } = useAuth();
  const navigate = useNavigate();
  const today = todayISO();

  const pendingApprovals = accounts.filter((a) => a.approvalStatus === 'pending');
  const lowStock = state.inventory.filter((i) => getItemStockStatus(i) !== 'In Stock');
  const pendingHandovers = (state.handovers || []).filter((h) => h.status === 'Pending');
  const overdueSamples = (state.samples || []).filter((s) => s.status === 'Awaiting Buyer' && s.dueDate < today);

  const items: Array<{ label: string; meta: string; to: string; tone: 'ochre' | 'terracotta' | 'navy' }> = [
    ...pendingApprovals.map((a) => ({ label: `Approval needed: ${a.fullName}`, meta: `${a.role} signup`, to: '/hr', tone: 'ochre' as const })),
    ...lowStock.map((i) => ({ label: `Low stock: ${i.name}`, meta: `Below reorder level`, to: '/store', tone: 'terracotta' as const })),
    ...pendingHandovers.map((h) => ({ label: `Pending handover: ${h.projectCode}`, meta: `${h.fromStage} → ${h.toStage} (${h.qty} pcs)`, to: '/ops', tone: 'navy' as const })),
    ...overdueSamples.map((s) => ({ label: `Overdue sample: ${s.sampleCode}`, meta: `${s.styleName} • ${s.buyerName}`, to: '/ops', tone: 'terracotta' as const })),
  ];

  return (
    <SheetModal open={open} onClose={onClose} title="Notifications & Alerts" subtitle="Pending approvals, low stock, handovers & overdue samples.">
      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-muted">
          <Bell className="w-6 h-6 mx-auto mb-2 text-slate-subtle" />
          All caught up — zero alerts right now!
        </div>
      ) : (
        <div className="divide-y divide-border-warm">
          {items.map((it, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                onClose();
                navigate(it.to);
              }}
              className="w-full py-3 flex items-center justify-between gap-2 text-left hover:bg-canvas px-2 -mx-2 rounded-lg"
            >
              <div>
                <div className="text-sm font-medium text-navy">{it.label}</div>
                <div className="text-xs text-slate-subtle">{it.meta}</div>
              </div>
              <Badge tone={it.tone}>Open <ArrowRight className="w-3 h-3" /></Badge>
            </button>
          ))}
        </div>
      )}
    </SheetModal>
  );
};

export const QuickGuideModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <SheetModal open={open} onClose={onClose} title="Quick Factory Guide" subtitle="Simple 5-step workflow for VastraLedger.">
    <div className="space-y-3 text-xs text-slate-ink">
      {[
        ['1. Add Materials & Cloth Codes', 'Go to Materials → New Cloth / Item. Assign cloth codes, quality, alternate unit (e.g. kg ↔ m), and freight rate.'],
        ['2. Add Products & Designs', 'Go to Products → Add Product to upload images, design notes, and BOM components per piece.'],
        ['3. Create a Project / Order', 'Tap + New Project. VastraLedger auto-calculates needed cloth & trims and creates the 9-stage timeline.'],
        ['4. Track Ops, Handovers & Reminders', 'Use Ops (Sampling, PO, Racks, Terminal, Handovers, Dispatch, Machines) & Tasks to send WhatsApp reminders.'],
        ['5. Approve Workers & Sync Sheets', 'Use HR → Access & Approvals to approve signups (workers only see My Tasks, Products & Materials). Sync all 9 tabs to Google Sheets anytime.'],
      ].map(([title, desc]) => (
        <div key={title} className="rounded-[12px] border border-border-warm bg-canvas p-3">
          <div className="font-bold text-navy flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-brass-dark" /> {title}
          </div>
          <p className="text-slate-muted mt-1 leading-relaxed">{desc}</p>
        </div>
      ))}
    </div>
  </SheetModal>
);
