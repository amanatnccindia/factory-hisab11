import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  computeProjectFinancials,
  getBillDeductionsTotal,
  getBillGrossSubtotal,
  getBillNetPayable,
  getLineRevenueExGst,
} from '@/lib/calculations';
import { downloadCsvFile } from '@/lib/csv';
import { formatDateShort, formatINR, formatINRCompact } from '@/lib/format';
import type { OverheadAllocationRule } from '@/types/erp';
import { Badge, Button, Card, PageHeader, StatCard, UnderlineTabs } from '@/components/ui/Atelier';

export const ReportsPage: React.FC = () => {
  const { state, pushToast } = useERP();
  const [tab, setTab] = useState('matrix');
  const [metric, setMetric] = useState<'units' | 'value'>('units');
  const [hideEmpty, setHideEmpty] = useState(true);
  const [allocationRule, setAllocationRule] = useState<OverheadAllocationRule>(
    state.settings.defaultOverheadRule
  );
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('All');
  const [opFilter, setOpFilter] = useState('All');

  const productLines = ['Tracksuits', 'Uniforms', 'T-Shirts'] as const;
  const productMap = useMemo(() => new Map(state.products.map((p) => [p.id, p])), [state.products]);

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

  // Recording 3: PO-Wise Line-Item Tracking Report
  const poTrackingRows = useMemo(() => {
    const q = poSearch.trim().toLowerCase();
    return state.projects.flatMap((project) => {
      const client = state.clients.find((c) => c.id === project.clientId);
      return project.products
        .map((line) => {
          const prod = productMap.get(line.productId);
          const readyPct = line.totalUnits > 0 ? Math.round((line.qcPassedQty / line.totalUnits) * 100) : 0;
          const shippedPct = line.totalUnits > 0 ? Math.round((line.dispatchedQty / line.totalUnits) * 100) : 0;
          return {
            key: `${project.id}-${line.id}`,
            project,
            clientName: client?.name || '—',
            productName: prod?.name || 'Custom Product',
            colorVariant: line.colorVariant,
            totalUnits: line.totalUnits,
            cutQty: line.cutQty,
            stitchedQty: line.stitchedQty,
            qcPassedQty: line.qcPassedQty,
            rejectedQty: line.rejectedQty,
            packedQty: line.packedQty,
            dispatchedQty: line.dispatchedQty,
            readyPct,
            shippedPct,
          };
        })
        .filter((row) => {
          if (poStatusFilter !== 'All' && row.project.status !== poStatusFilter) return false;
          if (!q) return true;
          return (
            row.project.code.toLowerCase().includes(q) ||
            row.clientName.toLowerCase().includes(q) ||
            row.productName.toLowerCase().includes(q)
          );
        });
    });
  }, [state.projects, state.clients, productMap, poSearch, poStatusFilter]);

  // Recording 3: Workforce Efficiency (Per-Operator & Per-Operation)
  const efficiencyRows = useMemo(() => {
    const empMap = new Map(state.employees.map((e) => [e.id, e]));
    const agg = new Map<
      string,
      { employeeName: string; role: string; operation: string; logs: number; qty: number; earnings: number; paid: number }
    >();
    for (const log of state.pieceRateLogs) {
      if (opFilter !== 'All' && log.employeeId !== opFilter) continue;
      const emp = empMap.get(log.employeeId);
      const key = `${log.employeeId}::${log.operation}`;
      const existing = agg.get(key) || {
        employeeName: emp?.name || 'Worker',
        role: emp?.role || 'Karigar',
        operation: log.operation,
        logs: 0,
        qty: 0,
        earnings: 0,
        paid: 0,
      };
      existing.logs += 1;
      existing.qty += log.qty;
      existing.earnings += log.qty * log.rate;
      existing.paid += log.paidAmount || 0;
      agg.set(key, existing);
    }
    return Array.from(agg.values()).sort((a, b) => b.qty - a.qty);
  }, [state.pieceRateLogs, state.employees, opFilter]);

  // Recording 3: GST & TDS CA-Ready Reports (Replacing Vyapar/Tally exports)
  const gstSummary = useMemo(() => {
    const outward = state.projects.map((p) => {
      const client = state.clients.find((c) => c.id === p.clientId);
      const taxable = p.products.reduce((s, l) => s + getLineRevenueExGst(l), 0);
      const gst =
        p.gstMode === 'Ex-GST'
          ? 0
          : p.products.reduce((s, l) => {
              const ex = getLineRevenueExGst(l);
              return s + ex * ((l.gstRatePct || state.settings.defaultGstRate) / 100);
            }, 0);
      return {
        code: p.code,
        date: p.date,
        party: client?.name || '—',
        gstin: client?.gstin || 'Unregistered',
        mode: p.gstMode,
        taxable,
        gst,
        total: taxable + gst,
      };
    });

    const inward = state.bills.map((b) => {
      const vendor = state.vendors.find((v) => v.id === b.vendorId);
      const taxable = Math.max(0, getBillGrossSubtotal(b));
      const deductions = getBillDeductionsTotal(b);
      const netPayable = getBillNetPayable(b);
      const tdsApplicable = b.category === 'Job-Work' || b.category === 'Transport';
      const tdsRate = tdsApplicable ? 1 : 0;
      const tdsAmount = tdsApplicable ? Math.round((taxable * tdsRate) / 100) : 0;
      return {
        billNo: b.billNo,
        date: b.date,
        vendor: vendor?.name || '—',
        gstin: vendor?.gstin || 'Unregistered',
        category: b.category,
        taxable,
        gst: b.gstAmount,
        deductions,
        netPayable,
        tdsRate,
        tdsAmount,
      };
    });

    const outputGst = outward.reduce((s, r) => s + r.gst, 0);
    const inputGst = inward.reduce((s, r) => s + r.gst, 0);
    const netGstPayable = Math.max(0, outputGst - inputGst);
    const totalTds = inward.reduce((s, r) => s + r.tdsAmount, 0);

    return { outward, inward, outputGst, inputGst, netGstPayable, totalTds };
  }, [state.projects, state.clients, state.bills, state.vendors, state.payments, state.settings.defaultGstRate]);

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

  const exportPoTracking = () => {
    downloadCsvFile(
      'po-line-item-tracking.csv',
      ['Project', 'Client', 'Product', 'Color', 'Ordered', 'Cut', 'Stitched', 'QC Passed', 'Rejected', 'Packed', 'Dispatched', 'Ready %', 'Shipped %'],
      poTrackingRows.map((r) => [
        r.project.code,
        r.clientName,
        r.productName,
        r.colorVariant,
        r.totalUnits,
        r.cutQty,
        r.stitchedQty,
        r.qcPassedQty,
        r.rejectedQty,
        r.packedQty,
        r.dispatchedQty,
        `${r.readyPct}%`,
        `${r.shippedPct}%`,
      ])
    );
    pushToast({ title: 'Exported PO Line-Item Tracking CSV', tone: 'success' });
  };

  const exportGstr1 = () => {
    downloadCsvFile(
      'gstr1-sales-export.csv',
      ['Invoice/Project', 'Date', 'Client', 'GSTIN', 'GST Mode', 'Taxable Value', 'GST Amount', 'Invoice Total'],
      gstSummary.outward.map((r) => [r.code, r.date, r.party, r.gstin, r.mode, Math.round(r.taxable), Math.round(r.gst), Math.round(r.total)])
    );
    pushToast({ title: 'Exported GSTR-1 (Sales) CSV for CA', tone: 'success' });
  };

  const exportGstr2b = () => {
    downloadCsvFile(
      'gstr2b-purchases-tds-export.csv',
      ['Bill No', 'Date', 'Vendor', 'GSTIN', 'Category', 'Taxable', 'Input GST', 'Deductions', 'Net Payable', 'Est TDS %', 'Est TDS Rs'],
      gstSummary.inward.map((r) => [r.billNo, r.date, r.vendor, r.gstin, r.category, Math.round(r.taxable), Math.round(r.gst), Math.round(r.deductions), Math.round(r.netPayable), `${r.tdsRate}%`, r.tdsAmount])
    );
    pushToast({ title: 'Exported GSTR-2B & TDS Register CSV for CA', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports, GST & Profit & Loss"
        subtitle="Client matrix, PO line-item tracker, workforce efficiency, CA-ready GST/TDS exports, and double-count-free P&L."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={tab === 'po' ? exportPoTracking : tab === 'gst' ? exportGstr1 : exportMatrix}
              className="no-print"
            >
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
          { id: 'matrix', label: 'Client Matrix' },
          { id: 'po', label: 'PO Tracking', count: poTrackingRows.length },
          { id: 'efficiency', label: 'Workforce Efficiency' },
          { id: 'gst', label: 'GST & TDS (CA)' },
          { id: 'pnl', label: 'Profit & Loss' },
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
                  {matrixRows.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-subtle">No matching client orders yet.</td></tr>
                  ) : matrixRows.map((r) => (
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

      {tab === 'po' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Search PO, client, or product..."
              value={poSearch}
              onChange={(e) => setPoSearch(e.target.value)}
              className="atelier-input max-w-xs"
            />
            <select
              value={poStatusFilter}
              onChange={(e) => setPoStatusFilter(e.target.value)}
              className="atelier-input w-auto"
            >
              {['All', 'Draft', 'Confirmed', 'Cutting', 'Stitching', 'Finishing', 'Packing', 'Dispatched', 'Completed'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <Button variant="secondary" size="sm" onClick={exportPoTracking} className="no-print">
              <Download className="w-3.5 h-3.5" /> Export PO CSV
            </Button>
          </div>
          <Card padded={false} className="overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="sticky left-0 z-10 bg-canvas text-left px-4 py-3 font-medium border-r border-border-warm">PO / Client</th>
                    <th className="text-left px-4 py-3 font-medium">Product</th>
                    <th className="text-right px-3 py-3 font-medium">Ordered</th>
                    <th className="text-right px-3 py-3 font-medium">Cut</th>
                    <th className="text-right px-3 py-3 font-medium">Stitched</th>
                    <th className="text-right px-3 py-3 font-medium">QC Good</th>
                    <th className="text-right px-3 py-3 font-medium">Packed</th>
                    <th className="text-right px-3 py-3 font-medium">Dispatched</th>
                    <th className="text-right px-4 py-3 font-medium">Ready / Shipped</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm tabular-nums">
                  {poTrackingRows.length === 0 ? (
                    <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-subtle">No PO line items yet. Create a project to track stage-wise progress.</td></tr>
                  ) : poTrackingRows.map((r) => (
                    <tr key={r.key}>
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-border-warm whitespace-nowrap">
                        <div className="font-semibold text-navy">{r.project.code}</div>
                        <div className="text-[11px] text-slate-subtle">{r.clientName}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium">{r.productName}</div>
                        <div className="text-[11px] text-slate-subtle">{r.colorVariant || 'Standard'}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold">{r.totalUnits.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3 text-right">{r.cutQty.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3 text-right">{r.stitchedQty.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3 text-right text-sage-text font-medium">{r.qcPassedQty.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3 text-right">{r.packedQty.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3 text-right">{r.dispatchedQty.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Badge tone={r.shippedPct >= 100 ? 'sage' : r.readyPct >= 50 ? 'ochre' : 'linen'}>
                          {r.readyPct}% ready · {r.shippedPct}% sent
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'efficiency' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={opFilter}
              onChange={(e) => setOpFilter(e.target.value)}
              className="atelier-input w-auto"
            >
              <option value="All">All Operators / Karigars</option>
              {state.employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
              ))}
            </select>
          </div>
          <Card padded={false} className="overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Operator</th>
                    <th className="text-left px-4 py-3 font-medium">Operation</th>
                    <th className="text-right px-4 py-3 font-medium">Entries</th>
                    <th className="text-right px-4 py-3 font-medium">Completed Pcs</th>
                    <th className="text-right px-4 py-3 font-medium">Earned (₹)</th>
                    <th className="text-right px-4 py-3 font-medium">Paid (₹)</th>
                    <th className="text-right px-4 py-3 font-semibold text-navy">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm tabular-nums">
                  {efficiencyRows.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-subtle">No piece-rate operator logs yet. Log work in Operations → Operator Terminal or Team.</td></tr>
                  ) : efficiencyRows.map((r) => (
                    <tr key={`${r.employeeName}-${r.operation}`}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-navy">{r.employeeName}</div>
                        <div className="text-[11px] text-slate-subtle">{r.role}</div>
                      </td>
                      <td className="px-4 py-3">{r.operation}</td>
                      <td className="px-4 py-3 text-right">{r.logs}</td>
                      <td className="px-4 py-3 text-right font-semibold text-navy">{r.qty.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-right">{formatINR(r.earnings, 0)}</td>
                      <td className="px-4 py-3 text-right text-sage-text">{formatINR(r.paid, 0)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-ochre-text">{formatINR(Math.max(0, r.earnings - r.paid), 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'gst' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Output GST (GSTR-1)" value={formatINRCompact(gstSummary.outputGst)} sublabel="From sales orders" tone="navy" />
            <StatCard label="Input GST (GSTR-2B)" value={formatINRCompact(gstSummary.inputGst)} sublabel="From vendor bills" tone="sage" />
            <StatCard label="Net GST Payable (3B)" value={formatINRCompact(gstSummary.netGstPayable)} sublabel="Output minus Input" tone={gstSummary.netGstPayable > 0 ? 'ochre' : 'sage'} />
            <StatCard label="Est. TDS Register" value={formatINRCompact(gstSummary.totalTds)} sublabel="1% Job-Work / Transport" tone="default" />
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="secondary" size="sm" onClick={exportGstr1}>
              <Download className="w-3.5 h-3.5" /> Download GSTR-1 CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={exportGstr2b}>
              <Download className="w-3.5 h-3.5" /> Download GSTR-2B &amp; TDS CSV
            </Button>
          </div>

          <Card padded={false} className="overflow-hidden">
            <div className="px-4 py-3 border-b border-border-warm bg-canvas flex items-center justify-between">
              <div className="text-sm font-semibold text-navy">GSTR-1 Outward Supplies (Orders)</div>
              <span className="text-xs text-slate-subtle">{gstSummary.outward.length} records</span>
            </div>
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas/50 border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left px-4 py-2.5">Ref</th>
                    <th className="text-left px-4 py-2.5">Date</th>
                    <th className="text-left px-4 py-2.5">Client / GSTIN</th>
                    <th className="text-right px-4 py-2.5">Taxable</th>
                    <th className="text-right px-4 py-2.5">GST</th>
                    <th className="text-right px-4 py-2.5">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm tabular-nums">
                  {gstSummary.outward.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-subtle">No sales orders yet.</td></tr>
                  ) : gstSummary.outward.map((r) => (
                    <tr key={r.code}>
                      <td className="px-4 py-2.5 font-semibold text-navy">{r.code}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{formatDateShort(r.date)}</td>
                      <td className="px-4 py-2.5"><div>{r.party}</div><div className="text-[11px] text-slate-subtle">{r.gstin}</div></td>
                      <td className="px-4 py-2.5 text-right">{formatINR(r.taxable, 0)}</td>
                      <td className="px-4 py-2.5 text-right">{formatINR(r.gst, 0)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatINR(r.total, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="px-4 py-3 border-b border-border-warm bg-canvas flex items-center justify-between">
              <div className="text-sm font-semibold text-navy">GSTR-2B Purchases &amp; TDS Register</div>
              <span className="text-xs text-slate-subtle">{gstSummary.inward.length} bills</span>
            </div>
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas/50 border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left px-4 py-2.5">Bill #</th>
                    <th className="text-left px-4 py-2.5">Vendor / GSTIN</th>
                    <th className="text-left px-4 py-2.5">Category</th>
                    <th className="text-right px-4 py-2.5">Taxable</th>
                    <th className="text-right px-4 py-2.5">Input GST</th>
                    <th className="text-right px-4 py-2.5">Deductions</th>
                    <th className="text-right px-4 py-2.5">Est. TDS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm tabular-nums">
                  {gstSummary.inward.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-subtle">No vendor bills yet.</td></tr>
                  ) : gstSummary.inward.map((r) => (
                    <tr key={r.billNo}>
                      <td className="px-4 py-2.5 font-semibold text-navy">{r.billNo}</td>
                      <td className="px-4 py-2.5"><div>{r.vendor}</div><div className="text-[11px] text-slate-subtle">{r.gstin}</div></td>
                      <td className="px-4 py-2.5">{r.category}</td>
                      <td className="px-4 py-2.5 text-right">{formatINR(r.taxable, 0)}</td>
                      <td className="px-4 py-2.5 text-right text-sage-text">{formatINR(r.gst, 0)}</td>
                      <td className="px-4 py-2.5 text-right">{formatINR(r.deductions, 0)}</td>
                      <td className="px-4 py-2.5 text-right">{r.tdsAmount > 0 ? `${formatINR(r.tdsAmount, 0)} (${r.tdsRate}%)` : '—'}</td>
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
                  {projectPnls.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-subtle">No projects yet.</td></tr>
                  ) : projectPnls.map(({ project, client, fin }) => (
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
