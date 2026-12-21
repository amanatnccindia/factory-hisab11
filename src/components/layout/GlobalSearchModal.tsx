import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  CornerDownLeft,
  Factory,
  FlaskConical,
  FolderKanban,
  Layers,
  Package,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth, hasPermission, type FeatureKey } from '@/store/useAuthStore';
import { SheetModal } from '@/components/ui/Atelier';

interface SearchResult {
  id: string;
  group: 'Quick Actions' | 'Modules & Tabs' | 'Live Records';
  label: string;
  meta: string;
  to: string;
  feature?: FeatureKey;
  icon: React.ComponentType<{ className?: string }>;
}

export const GlobalSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state } = useERP();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const canManageAll = hasPermission(currentUser, 'view_financials');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    const quickActions: SearchResult[] = (
      [
        { id: 'act-new-prj', group: 'Quick Actions', label: 'New Project / Customer Order', meta: 'Create multi-product order in INR (₹)', to: '/projects/new', feature: 'projects', icon: Plus },
        { id: 'act-sample', group: 'Quick Actions', label: 'Log New Sample (Pitch / PO Logo)', meta: 'Sampling Management', to: '/ops?tab=sampling', feature: 'sampling', icon: FlaskConical },
        { id: 'act-po', group: 'Quick Actions', label: 'Raise Purchase Order (PO)', meta: 'Share PO on WhatsApp or convert to Bill', to: '/ops?tab=po', feature: 'purchase_orders', icon: ShoppingCart },
        { id: 'act-bill', group: 'Quick Actions', label: 'Enter Vendor Bill or Expense', meta: 'Bills, Deductions & Payments', to: '/bills', feature: 'bills', icon: ReceiptText },
        { id: 'act-gst', group: 'Quick Actions', label: 'Export GST & TDS Reports (CA)', meta: 'GSTR-1, GSTR-2B, GSTR-3B & TDS CSV', to: '/reports', feature: 'reports', icon: BarChart3 },
        { id: 'act-aql', group: 'Quick Actions', label: 'Log Quality (AQL) Inspection', meta: 'Pass rate, defects & DHU %', to: '/quality', feature: 'quality', icon: Factory },
        { id: 'act-cut', group: 'Quick Actions', label: 'Schedule Cutting Room Plan', meta: 'Tables, layers & marker efficiency', to: '/cutting', feature: 'cutting', icon: Factory },
        { id: 'act-term', group: 'Quick Actions', label: 'Open Operator Scan Terminal', meta: 'Daily sewing output & efficiency %', to: '/ops?tab=terminal', feature: 'shop_floor', icon: Factory },
        { id: 'act-w-tasks', group: 'Quick Actions', label: 'View My Assigned Tasks', meta: 'Deadlines & updates', to: '/tasks', feature: 'tasks', icon: CheckSquare },
      ] as SearchResult[]
    ).filter((a) => !a.feature || hasPermission(currentUser, a.feature));

    const modules: SearchResult[] = (
      [
        { id: 'mod-home', group: 'Modules & Tabs', label: '01 · Dashboard', meta: 'Pipeline, Production Trend & Risk Alerts', to: '/', feature: 'dashboard', icon: Factory },
        { id: 'mod-prj', group: 'Modules & Tabs', label: '02 · Projects & Orders', meta: 'All bulk orders & costing', to: '/projects', feature: 'projects', icon: FolderKanban },
        { id: 'mod-prod', group: 'Modules & Tabs', label: '03 · Product Dev & BOM', meta: 'Styles, images, cloth codes & BOM cost', to: '/products', feature: 'products', icon: Layers },
        { id: 'mod-col', group: 'Modules & Tabs', label: 'Collections (Season Planning)', meta: 'Style launches, seasons & progress', to: '/collections', feature: 'collections', icon: Layers },
        { id: 'mod-smp', group: 'Modules & Tabs', label: '04 · Sampling Management', meta: 'Pitch & PO-Specific logo samples', to: '/ops?tab=sampling', feature: 'sampling', icon: FlaskConical },
        { id: 'mod-po', group: 'Modules & Tabs', label: '05 · Purchase Orders', meta: 'Supplier POs, freight & WhatsApp share', to: '/ops?tab=po', feature: 'purchase_orders', icon: ShoppingCart },
        { id: 'mod-store', group: 'Modules & Tabs', label: '06 · Materials & Store', meta: 'Fabric rolls, trims, packing & stock value', to: '/store', feature: 'store', icon: Package },
        { id: 'mod-cut', group: 'Modules & Tabs', label: 'Cutting Room Schedule', meta: 'Cut plans, layers & table utilization', to: '/cutting', feature: 'cutting', icon: Factory },
        { id: 'mod-lines', group: 'Modules & Tabs', label: 'Sewing Lines Live Board', meta: 'Output/Hr vs target & line DHU %', to: '/lines', feature: 'lines', icon: Factory },
        { id: 'mod-aql', group: 'Modules & Tabs', label: 'Quality (AQL) Inspections', meta: 'Lot size, sample, defects & pass rate', to: '/quality', feature: 'quality', icon: Factory },
        { id: 'mod-racks', group: 'Modules & Tabs', label: '07 · Racks & Bundles', meta: 'Cutting room zones & bundle rack usage', to: '/ops?tab=racks', feature: 'shop_floor', icon: Factory },
        { id: 'mod-hand', group: 'Modules & Tabs', label: '07 · Department Handovers', meta: 'Cutting → Stitching → Packing sign-off', to: '/ops?tab=handovers', feature: 'shop_floor', icon: Factory },
        { id: 'mod-mach', group: 'Modules & Tabs', label: '07 · Machines Master', meta: 'Sewing, cutting & finishing machines', to: '/ops?tab=machines', feature: 'shop_floor', icon: Factory },
        { id: 'mod-disp', group: 'Modules & Tabs', label: '08 · Dispatch & Delivery', meta: 'Cartons, transporter LR # & delivery status', to: '/ops?tab=dispatch', feature: 'dispatch', icon: Truck },
        { id: 'mod-task', group: 'Modules & Tabs', label: '09 · Tasks & Reminders', meta: 'Stage deadlines & WhatsApp reminders', to: '/tasks', feature: 'tasks', icon: CheckSquare },
        { id: 'mod-bill', group: 'Modules & Tabs', label: '10 · Bills & Vendor Dues', meta: 'Bills, deductions, fees & expenses', to: '/bills', feature: 'bills', icon: ReceiptText },
        { id: 'mod-hr', group: 'Modules & Tabs', label: '11 · HR, Team & Payroll', meta: 'Login IDs, permissions, salaries & karigars', to: '/hr', feature: 'hr', icon: Users },
        { id: 'mod-rep', group: 'Modules & Tabs', label: '12 · Reports, GST & P&L', meta: 'Matrix, PO Tracking, Efficiency, GST & P&L', to: '/reports', feature: 'reports', icon: BarChart3 },
        { id: 'mod-set', group: 'Modules & Tabs', label: '13 · Master Data & Sync', meta: 'Branding, GSTIN, Theme, Google Sheets Sync', to: '/settings', feature: 'settings', icon: Settings },
      ] as SearchResult[]
    ).filter((m) => !m.feature || hasPermission(currentUser, m.feature));

    for (const item of [...quickActions, ...modules]) {
      if (!q || `${item.label} ${item.meta}`.toLowerCase().includes(q)) {
        out.push(item);
      }
    }

    if (canManageAll) {
      for (const p of state.projects) {
        const client = state.clients.find((c) => c.id === p.clientId);
        const text = `${p.code} ${client?.name || ''} ${client?.state || ''} ${p.status}`.toLowerCase();
        if (q && text.includes(q)) {
          out.push({
            id: `prj-${p.id}`,
            group: 'Live Records',
            label: `${p.code} — ${client?.name || 'Client'}`,
            meta: `Project • ${p.status}`,
            to: `/projects/${p.id}`,
            icon: FolderKanban,
          });
        }
      }
      for (const b of state.bills) {
        const vendor = state.vendors.find((v) => v.id === b.vendorId);
        if (q && `${b.billNo} ${vendor?.name || ''} ${b.category}`.toLowerCase().includes(q)) {
          out.push({
            id: `bill-${b.id}`,
            group: 'Live Records',
            label: `Bill ${b.billNo || '(No #)'} — ${vendor?.name || 'Vendor'}`,
            meta: `Bills • ${b.category}`,
            to: '/bills',
            icon: ReceiptText,
          });
        }
      }
      for (const po of state.purchaseOrders || []) {
        if (q && `${po.poNo} ${po.vendorName} ${po.itemName}`.toLowerCase().includes(q)) {
          out.push({
            id: `po-${po.id}`,
            group: 'Live Records',
            label: `${po.poNo} — ${po.itemName}`,
            meta: `Purchase Order • ${po.vendorName} • ${po.status}`,
            to: '/ops?tab=po',
            icon: ShoppingCart,
          });
        }
      }
      for (const s of state.samples || []) {
        if (q && `${s.sampleCode} ${s.styleName} ${s.buyerName}`.toLowerCase().includes(q)) {
          out.push({
            id: `smp-${s.id}`,
            group: 'Live Records',
            label: `${s.sampleCode} — ${s.styleName}`,
            meta: `Sample • ${s.buyerName} • ${s.status}`,
            to: '/ops?tab=sampling',
            icon: FlaskConical,
          });
        }
      }
      for (const e of state.employees) {
        if (q && `${e.name} ${e.role}`.toLowerCase().includes(q)) {
          out.push({
            id: `emp-${e.id}`,
            group: 'Live Records',
            label: e.name,
            meta: `HR & Team • ${e.role}`,
            to: '/hr',
            icon: Users,
          });
        }
      }
    }

    for (const i of state.inventory) {
      if (q && `${i.sku} ${i.name} ${i.group} ${i.clothCode || ''}`.toLowerCase().includes(q)) {
        out.push({
          id: `inv-${i.id}`,
          group: 'Live Records',
          label: i.name,
          meta: `Store • ${i.sku} • ₹${i.weightedAvgRate}/${i.unit}`,
          to: '/store',
          icon: Package,
        });
      }
    }

    for (const prod of state.products) {
      if (q && `${prod.name} ${prod.line} ${prod.designNotes || ''}`.toLowerCase().includes(q)) {
        out.push({
          id: `prod-${prod.id}`,
          group: 'Live Records',
          label: prod.name,
          meta: `Product • ${prod.line}`,
          to: '/products',
          icon: Layers,
        });
      }
    }

    return out.slice(0, 18);
  }, [query, state, canManageAll]);

  const groups: Array<SearchResult['group']> = ['Quick Actions', 'Modules & Tabs', 'Live Records'];

  const go = (to: string) => {
    onClose();
    setQuery('');
    navigate(to);
  };

  return (
    <SheetModal open={open} onClose={onClose} title="Search or Jump To…" maxWidthClass="md:max-w-xl">
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-navy absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length > 0) {
              go(results[0].to);
            }
          }}
          placeholder="Type anything: new order, GST, sampling, PO, cloth code, bill, worker…"
          className="atelier-input pl-10 pr-16"
          autoFocus
        />
        {results.length > 0 && (
          <span className="hidden sm:inline-flex items-center gap-1 absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-subtle">
            <CornerDownLeft className="w-3 h-3" /> Enter
          </span>
        )}
      </div>

      <div className="max-h-[55dvh] overflow-y-auto space-y-3">
        {groups.map((grp) => {
          const items = results.filter((r) => r.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp}>
              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.06em] text-slate-subtle">
                {grp}
              </div>
              <div className="space-y-0.5">
                {items.map((r) => {
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => go(r.to)}
                      className="w-full flex items-center gap-3 py-2.5 px-2.5 hover:bg-navy-soft/70 rounded-xl text-left transition min-h-[44px] group"
                    >
                      <span className="w-8 h-8 rounded-lg bg-canvas border border-border-warm group-hover:bg-white flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-navy" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-slate-ink truncate">{r.label}</div>
                        <div className="text-[11px] text-slate-subtle truncate">{r.meta}</div>
                      </div>
                      <CornerDownLeft className="w-3.5 h-3.5 text-slate-subtle opacity-0 group-hover:opacity-100 transition shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {results.length === 0 && (
          <p className="text-sm text-slate-subtle text-center py-8">
            No matching modules, actions, or records for &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </SheetModal>
  );
};
