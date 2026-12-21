import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { computeProjectFinancials, getLineRevenueExGst } from '@/lib/calculations';
import { downloadCsvFile } from '@/lib/csv';
import { formatINR, formatINRCompact } from '@/lib/format';
import type { OverheadAllocationRule } from '@/types/erp';
import { Button, Card, PageHeader, UnderlineTabs } from '@/components/ui/Atelier';

export const ReportsPage: React.FC = () => {
  const { state, pushToast } = useERP();
  const [tab, setTab] = useState('matrix');
  const [metric, setMetric] = useState<'units' | 'value'>('units');
  const [hideEmpty, setHideEmpty] = useState(true);
  const [allocationRule, setAllocationRule] = useState<OverheadAllocationRule>(
    state.settings.defaultOverheadRule
  );

  const productLines = ['Tracksuits', 'Uniforms', 'T-Shirts'] as const;
  const productMap = new Map(state.products.map((p) => [p.id, p]));

  const matrixRows = useMemo(() => {
    return state.clients
      .map((client) => {
        const byLine: Record<string, number> = { Tracksuits: 0, Uniforms: 0, 'T-Shirts': 0 };
        for (const p of state.projects.filter((pr) => pr.clientId === client.id)) {
          for (const l of p.products) {
            const lineName = productMap.get(l.productId)?.line || 'Custom';
            const val = metric === 'units' ? l.totalUnits : getLineRevenueExGst(l);
            byLine[lineName] = (byLine[lineName] || 0) + val;
          }
        }
        const total = Object.values(byLine).reduce((s, v) => s + v, 0);
        return { client, byLine, total };
      })
      .filter((r) => (!hideEmpty ? true : r.total > 0));
  }, [state.clients, state.projects, productMap, metric, hideEmpty]);

  const projectPnls = useMemo(
    () =>
      state.projects.map((p) => ({
        project: p,
        client: state.clients.find((c) => c.id === p.clientId),
        fin: computeProjectFinancials(p, state, allocationRule),
      })),
    [state, allocationRule]
  );

  const exportMatrix = () => {
    downloadCsvFile(
      'client-compilation-matrix.csv',
      ['Client', 'State', ...productLines, 'Total'],
      matrixRows.map((r) => [
        r.client.name,
        r.client.state,
        ...productLines.map((pl) => Math.round(r.byLine[pl] || 0)),
        Math.round(r.total),
      ])
    );
    pushToast({ title: 'Exported Client Compilation Matrix CSV', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Profit & Loss"
        subtitle="Client-by-product compilation matrix, statewise insights, and double-count-free P&L."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportMatrix} className="no-print">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()} className="no-print">
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'matrix', label: 'Client Compilation Matrix' },
          { id: 'pnl', label: 'Profit & Loss Center' },
        ]}
      />

      {tab === 'matrix' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex rounded-full border border-border-warm bg-white p-0.5">
              <button
                type="button"
                onClick={() => setMetric('units')}
                className={`px-3 py-1.5 rounded-full font-medium transition ${
                  metric === 'units' ? 'bg-navy text-white' : 'text-slate-muted'
                }`}
              >
                Units
              </button>
              <button
                type="button"
                onClick={() => setMetric('value')}
                className={`px-3 py-1.5 rounded-full font-medium transition ${
                  metric === 'value' ? 'bg-navy text-white' : 'text-slate-muted'
                }`}
              >
                Value (₹)
              </button>
            </div>
            <label className="flex items-center gap-2 text-slate-muted">
              <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
              Hide empty clients
            </label>
          </div>

          <Card padded={false} className="overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="sticky left-0 z-10 bg-canvas text-left px-4 py-3 font-medium border-r border-border-warm">
                      Client
                    </th>
                    {productLines.map((pl) => (
                      <th key={pl} className="text-right px-4 py-3 font-medium whitespace-nowrap">{pl}</th>
                    ))}
                    <th className="text-right px-4 py-3 font-semibold text-navy whitespace-nowrap">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {matrixRows.map((r) => (
                    <tr key={r.client.id}>
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-border-warm whitespace-nowrap">
                        <div className="font-medium text-navy">{r.client.name}</div>
                        <div className="text-[11px] text-slate-subtle">{r.client.state}</div>
                      </td>
                      {productLines.map((pl) => {
                        const val = r.byLine[pl] || 0;
                        return (
                          <td
                            key={pl}
                            className={`px-4 py-3 text-right tabular-nums whitespace-nowrap ${
                              val > 0 ? 'bg-navy-soft/45 font-medium text-navy' : 'text-slate-subtle'
                            }`}
                          >
                            {val > 0
                              ? metric === 'units'
                                ? val.toLocaleString('en-IN')
                                : formatINRCompact(val)
                              : '—'}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-navy whitespace-nowrap">
                        {metric === 'units' ? r.total.toLocaleString('en-IN') : formatINR(r.total, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-muted">
              Invariant enforced: <strong>Standard Material + Wastage Variance === Actual Consumed Material</strong> (zero double-counting).
            </p>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-muted">Overhead Allocation:</span>
              <select
                className="atelier-input w-auto min-h-[36px] text-xs py-1"
                value={allocationRule}
                onChange={(e) => setAllocationRule(e.target.value as OverheadAllocationRule)}
              >
                <option value="None">None (Contribution Margin)</option>
                <option value="Revenue Share">Revenue Share</option>
                <option value="Units">Units Share</option>
              </select>
            </div>
          </div>

          <Card padded={false} className="overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Project</th>
                    <th className="text-right px-4 py-3 font-medium">Revenue (ex-GST)</th>
                    <th className="text-right px-4 py-3 font-medium">Actual Material</th>
                    <th className="text-right px-4 py-3 font-medium">Wastage Incl.</th>
                    <th className="text-right px-4 py-3 font-medium">Fees &amp; Labor</th>
                    <th className="text-right px-4 py-3 font-medium">Gross Profit</th>
                    <th className="text-right px-4 py-3 font-medium">Overhead</th>
                    <th className="text-right px-4 py-3 font-semibold text-navy">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm tabular-nums">
                  {projectPnls.map(({ project, client, fin }) => (
                    <tr key={project.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-navy">{project.code}</div>
                        <div className="text-[11px] text-slate-subtle">{client?.name}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{formatINR(fin.revenueExGst, 0)}</td>
                      <td className="px-4 py-3 text-right">{formatINR(fin.actualConsumedMaterialCost, 0)}</td>
                      <td className="px-4 py-3 text-right text-ochre-text">{formatINR(fin.wastageAndOveruseLoss, 0)}</td>
                      <td className="px-4 py-3 text-right">{formatINR(fin.jobWorkFees + fin.pieceRateLabor + fin.directExpenses, 0)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatINR(fin.grossProfit, 0)}</td>
                      <td className="px-4 py-3 text-right text-slate-muted">{formatINR(fin.allocatedOverhead, 0)}</td>
                      <td className={`px-4 py-3 text-right font-semibold ${fin.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                        {formatINR(fin.netProfit, 0)} ({fin.netMarginPct.toFixed(1)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
