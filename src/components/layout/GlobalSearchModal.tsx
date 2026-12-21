import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderKanban, Package, ReceiptText, Users } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { SheetModal } from '@/components/ui/Atelier';

export const GlobalSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state } = useERP();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{
      id: string;
      label: string;
      meta: string;
      to: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [];

    for (const p of state.projects) {
      const client = state.clients.find((c) => c.id === p.clientId);
      const text = `${p.code} ${client?.name || ''} ${client?.state || ''} ${p.status}`.toLowerCase();
      if (!q || text.includes(q)) {
        out.push({
          id: p.id,
          label: `${p.code} — ${client?.name || 'Client'}`,
          meta: `Project • ${p.status}`,
          to: `/projects/${p.id}`,
          icon: FolderKanban,
        });
      }
    }

    for (const i of state.inventory) {
      if (!q || `${i.sku} ${i.name} ${i.group}`.toLowerCase().includes(q)) {
        out.push({
          id: i.id,
          label: i.name,
          meta: `Store • ${i.sku}`,
          to: '/store',
          icon: Package,
        });
      }
    }

    for (const b of state.bills) {
      const vendor = state.vendors.find((v) => v.id === b.vendorId);
      if (!q || `${b.billNo} ${vendor?.name || ''} ${b.category}`.toLowerCase().includes(q)) {
        out.push({
          id: b.id,
          label: `Bill ${b.billNo || '(No #)'} — ${vendor?.name || 'Vendor'}`,
          meta: `Bills • ${b.category}`,
          to: '/bills',
          icon: ReceiptText,
        });
      }
    }

    for (const e of state.employees) {
      if (!q || `${e.name} ${e.role}`.toLowerCase().includes(q)) {
        out.push({
          id: e.id,
          label: e.name,
          meta: `Team • ${e.role}`,
          to: '/team',
          icon: Users,
        });
      }
    }

    return out.slice(0, 12);
  }, [query, state]);

  return (
    <SheetModal open={open} onClose={onClose} title="Quick Search" maxWidthClass="md:max-w-lg">
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-slate-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects, clients, fabric, bills, karigars…"
          className="atelier-input pl-10"
          autoFocus
        />
      </div>
      <div className="divide-y divide-border-warm">
        {results.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={`${r.to}-${r.id}`}
              type="button"
              onClick={() => {
                onClose();
                setQuery('');
                navigate(r.to);
              }}
              className="w-full flex items-center gap-3 py-2.5 px-2 hover:bg-linen/60 rounded-lg text-left transition min-h-[44px]"
            >
              <Icon className="w-4 h-4 text-brass shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-ink truncate">{r.label}</div>
                <div className="text-xs text-slate-subtle">{r.meta}</div>
              </div>
            </button>
          );
        })}
        {results.length === 0 && (
          <p className="text-sm text-slate-subtle text-center py-6">No matching records found.</p>
        )}
      </div>
    </SheetModal>
  );
};
