import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { computeProjectFinancials } from '@/lib/calculations';
import { formatDateShort, formatINR, formatINRCompact } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  getProjectStatusTone,
  PageHeader,
} from '@/components/ui/Atelier';

export const ProjectsPage: React.FC = () => {
  const { state } = useERP();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [groupBy, setGroupBy] = useState<'None' | 'State' | 'Salesperson' | 'Client'>('None');

  const clientMap = useMemo(() => new Map(state.clients.map((c) => [c.id, c])), [state.clients]);
  const spMap = useMemo(() => new Map(state.salespersons.map((s) => [s.id, s])), [state.salespersons]);
  const productMap = useMemo(() => new Map(state.products.map((p) => [p.id, p])), [state.products]);

  const states = useMemo(
    () => Array.from(new Set(state.clients.map((c) => c.state))),
    [state.clients]
  );

  const enriched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.projects
      .map((p) => {
        const client = clientMap.get(p.clientId);
        const sp = spMap.get(p.salespersonId);
        const fin = computeProjectFinancials(p, state);
        const productNames = p.products
          .map((l) => productMap.get(l.productId)?.line || 'Custom')
          .join(', ');
        return { project: p, client, sp, fin, productNames };
      })
      .filter(({ project, client, productNames }) => {
        if (statusFilter !== 'All' && project.status !== statusFilter) return false;
        if (stateFilter !== 'All' && client?.state !== stateFilter) return false;
        if (q) {
          const hay = `${project.code} ${client?.name || ''} ${client?.state || ''} ${productNames}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [state, query, statusFilter, stateFilter, clientMap, spMap, productMap]);

  const grouped = useMemo(() => {
    if (groupBy === 'None') return [['All Projects', enriched] as const];
    const map = new Map<string, typeof enriched>();
    for (const row of enriched) {
      const key =
        groupBy === 'State'
          ? row.client?.state || 'Unknown'
          : groupBy === 'Salesperson'
          ? row.sp?.name || 'Unassigned'
          : row.client?.name || 'Client';
      const arr = map.get(key) || [];
      arr.push(row);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [enriched, groupBy]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        subtitle="Track every bulk order from confirmation through cutting, stitching, packing, and final profit."
        actions={
          <Button variant="primary" onClick={() => navigate('/projects/new')}>
            <Plus className="w-4 h-4" /> New Project
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="atelier-input pl-9"
              placeholder="Search code, client, line…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="atelier-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {['Draft', 'Confirmed', 'Cutting', 'Stitching', 'Finishing', 'Packing', 'Dispatched', 'Completed'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            className="atelier-input"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="All">All States</option>
            {states.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            className="atelier-input"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as typeof groupBy)}
          >
            <option value="None">Group by: None</option>
            <option value="State">Group by: State</option>
            <option value="Salesperson">Group by: Salesperson</option>
            <option value="Client">Group by: Client</option>
          </select>
        </div>
      </Card>

      {grouped.map(([groupName, rows]) => (
        <div key={groupName} className="space-y-3">
          {groupBy !== 'None' && (
            <h2 className="font-serif text-base font-medium text-navy px-1">
              {groupName} <span className="text-slate-subtle text-xs font-sans">({rows.length})</span>
            </h2>
          )}

          {/* Desktop Table */}
          <Card padded={false} className="hidden md:block overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">Project</th>
                    <th className="text-left font-medium px-4 py-3">Client &amp; State</th>
                    <th className="text-left font-medium px-4 py-3">Products</th>
                    <th className="text-right font-medium px-4 py-3">Units</th>
                    <th className="text-right font-medium px-4 py-3">Order Value</th>
                    <th className="text-right font-medium px-4 py-3">Wastage</th>
                    <th className="text-right font-medium px-4 py-3">Net P&amp;L</th>
                    <th className="text-left font-medium px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {rows.map(({ project, client, fin, productNames }) => (
                    <tr
                      key={project.id}
                      onClick={() => navigate(`/projects/${project.id}`)}
                      className="hover:bg-canvas/70 cursor-pointer transition"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-navy">{project.code}</div>
                        <div className="text-[11px] text-slate-subtle">{formatDateShort(project.date)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-ink">{client?.name}</div>
                        <div className="text-[11px] text-slate-subtle">{client?.state}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-muted max-w-[240px]">
                        <div className="truncate">{productNames}</div>
                        <div className="flex items-center gap-1 mt-1.5">
                          {[
                            { k: 'Cut', v: project.products.reduce((s, l) => s + l.cutQty, 0) },
                            { k: 'Stitch', v: project.products.reduce((s, l) => s + l.stitchedQty, 0) },
                            { k: 'QC', v: project.products.reduce((s, l) => s + l.qcPassedQty, 0) },
                            { k: 'Pack', v: project.products.reduce((s, l) => s + l.packedQty, 0) },
                            { k: 'Ship', v: project.products.reduce((s, l) => s + l.dispatchedQty, 0) },
                          ].map((st) => {
                            const pct = fin.totalUnits > 0 ? Math.min(100, Math.round((st.v / fin.totalUnits) * 100)) : 0;
                            return (
                              <div key={st.k} className="flex-1 min-w-[28px]" title={`${st.k}: ${st.v}/${fin.totalUnits}`}>
                                <div className="h-1.5 rounded-full bg-linen overflow-hidden">
                                  <div className="h-full bg-sage-text rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                                <div className="text-[9px] text-slate-subtle mt-0.5 text-center">{st.k}</div>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">{fin.totalUnits.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-medium">{formatINR(fin.revenueExGst, 0)}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span className={fin.hasOverWastage ? 'text-terracotta-text font-medium' : 'text-slate-muted'}>
                          {formatINR(fin.wastageAndOveruseLoss, 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <div className={`font-semibold ${fin.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                          {formatINR(fin.netProfit, 0)}
                        </div>
                        <div className="text-[11px] text-slate-subtle">{fin.netMarginPct.toFixed(1)}%</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={getProjectStatusTone(project.status)}>{project.status}</Badge>
                          {fin.hasOverWastage && <Badge tone="terracotta">Over-Wastage</Badge>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {rows.map(({ project, client, fin, productNames }) => (
              <Card
                key={project.id}
                onClick={() => navigate(`/projects/${project.id}`)}
                className="active:bg-linen/50 cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-serif text-base font-medium text-navy">{project.code}</div>
                    <div className="text-xs text-slate-muted">{client?.name} • {client?.state}</div>
                  </div>
                  <Badge tone={getProjectStatusTone(project.status)}>{project.status}</Badge>
                </div>
                <div className="text-xs text-slate-subtle">{productNames}</div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-border-warm tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-subtle">Value</div>
                    <div className="text-sm font-semibold text-navy">{formatINRCompact(fin.revenueExGst)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-subtle">Units</div>
                    <div className="text-sm font-medium">{fin.totalUnits}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-subtle">Net P&amp;L</div>
                    <div className={`text-sm font-semibold ${fin.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                      {formatINRCompact(fin.netProfit)}
                    </div>
                  </div>
                </div>
                {fin.hasOverWastage && (
                  <Badge tone="terracotta">Over-Wastage Alert ({formatINRCompact(fin.wastageAndOveruseLoss)})</Badge>
                )}
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
