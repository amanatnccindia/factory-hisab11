import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { ArrowLeft, CheckCircle2, AlertTriangle, Plus, MessageCircle, IndianRupee, Trash2 } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  computePackingRemaining,
  computeProjectFinancials,
  getItemRemainingStock,
  getProjectFeeAmount,
} from '@/lib/calculations';
import { buildDefaultStageTasks, buildReminderMessage, buildWhatsAppUrl } from '@/lib/stages';
import { formatDateShort, formatINR, formatQty, nowTimeHHMM, todayISO } from '@/lib/format';
import type { ManufacturingStageName, PaymentMode, ProjectStatus, StageTaskStatus } from '@/types/erp';
import {
  Badge,
  Button,
  Card,
  getProjectStatusTone,
  PageHeader,
  SheetModal,
  UnderlineTabs,
} from '@/components/ui/Atelier';

const STAGES: ProjectStatus[] = [
  'Confirmed',
  'Cutting',
  'Stitching',
  'Finishing',
  'Packing',
  'Dispatched',
  'Completed',
];

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    state,
    updateProjectStatus,
    deleteProject,
    logProductionUsage,
    updateProjectLineProgress,
    updateStageTask,
    markStageReminderSent,
    addExpense,
    addInventoryItem,
  } = useERP();
  const [tab, setTab] = useState('timeline');

  // Stage expense modal (auto-linked to Project + Product + Stage!)
  const [stageExpTarget, setStageExpTarget] = useState<{ lineId: string; stage: ManufacturingStageName } | null>(null);
  const [stageExpAmt, setStageExpAmt] = useState('1200');
  const [stageExpDesc, setStageExpDesc] = useState('');
  const [stageExpMode, setStageExpMode] = useState<PaymentMode>('UPI');

  // Log material issue / average modal (string inputs so user can freely erase!)
  const [logOpen, setLogOpen] = useState(false);
  const [logLineId, setLogLineId] = useState('');
  const [logItemId, setLogItemId] = useState(state.inventory[0]?.id || '');
  const [issuedQty, setIssuedQty] = useState('');
  const [usableReturnedQty, setUsableReturnedQty] = useState('');
  const [explicitScrapQty, setExplicitScrapQty] = useState('');
  const [logNotes, setLogNotes] = useState('');

  // Inline Quick Add Material inside Issue modal
  const [quickAddMatOpen, setQuickAddMatOpen] = useState(false);
  const [qmName, setQmName] = useState('');
  const [qmCode, setQmCode] = useState('');
  const [qmUnit, setQmUnit] = useState<'meters' | 'kg' | 'pcs' | 'boxes' | 'cones' | 'rolls'>('meters');
  const [qmRate, setQmRate] = useState('');
  const [qmStock, setQmStock] = useState('');

  const project = state.projects.find((p) => p.id === id);

  const financials = useMemo(
    () => (project ? computeProjectFinancials(project, state) : null),
    [project, state]
  );

  const packingRows = useMemo(
    () => (project ? computePackingRemaining(project, state) : []),
    [project, state]
  );

  if (!project || !financials) {
    return (
      <Card className="text-center py-10">
        <h2 className="font-serif text-xl text-navy">Project not found</h2>
        <Button variant="secondary" className="mt-4" onClick={() => navigate('/projects')}>
          Back to Projects
        </Button>
      </Card>
    );
  }

  const client = state.clients.find((c) => c.id === project.clientId);
  const sp = state.salespersons.find((s) => s.id === project.salespersonId);
  const productMap = new Map(state.products.map((p) => [p.id, p]));
  const inventoryMap = new Map(state.inventory.map((i) => [i.id, i]));
  const vendorMap = new Map(state.vendors.map((v) => [v.id, v]));

  const currentStageIndex = Math.max(0, STAGES.indexOf(project.status));

  const projectBills = state.bills.filter((b) => b.projectId === project.id);
  const projectFees = state.projectFees.filter((f) => f.projectId === project.id);
  const projectExpenses = state.expenses.filter((e) => e.projectId === project.id);
  const projectWages = state.pieceRateLogs.filter((l) => l.projectId === project.id);

  // Aggregate BOM requirements across all products in this project
  const bomAggregate = (() => {
    const map = new Map<string, { itemId: string; needed: number; unit: string }>();
    for (const line of project.products) {
      const tpl = productMap.get(line.productId);
      if (!tpl) continue;
      for (const b of tpl.bomLines) {
        const cur = map.get(b.inventoryItemId) || { itemId: b.inventoryItemId, needed: 0, unit: b.unit };
        cur.needed += b.qtyPerPiece * line.totalUnits;
        map.set(b.inventoryItemId, cur);
      }
    }
    return Array.from(map.values());
  })();

  const waterfallData = [
    { name: 'Revenue', value: Math.round(financials.revenueExGst), fill: '#0A84FF' },
    { name: 'Material', value: Math.round(-financials.actualConsumedMaterialCost), fill: '#0EA5E9' },
    { name: 'Fees & Labor', value: Math.round(-(financials.jobWorkFees + financials.pieceRateLabor)), fill: '#D97706' },
    { name: 'Direct Exp.', value: Math.round(-financials.directExpenses), fill: '#E11D48' },
    { name: 'Overhead', value: Math.round(-financials.allocatedOverhead), fill: '#64748B' },
    { name: 'Net Profit', value: Math.round(financials.netProfit), fill: financials.netProfit >= 0 ? '#34C759' : '#E11D48' },
  ];

  const handleLogUsage = () => {
    const lineId = logLineId || project.products[0]?.id || '';
    const itemId = logItemId || state.inventory[0]?.id || '';
    if (!lineId || !itemId) return;
    logProductionUsage({
      date: todayISO(),
      time: nowTimeHHMM(),
      projectId: project.id,
      projectProductId: lineId,
      inventoryItemId: itemId,
      issuedQty: Math.max(0, Number(issuedQty) || 0),
      usableReturnedQty: Math.max(0, Number(usableReturnedQty) || 0),
      explicitScrapQty: Math.max(0, Number(explicitScrapQty) || 0),
      notes: logNotes,
    });
    setLogOpen(false);
    setIssuedQty('');
    setUsableReturnedQty('');
    setExplicitScrapQty('');
    setLogNotes('');
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('/projects')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-muted hover:text-navy transition min-h-[32px]"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
      </button>

      <PageHeader
        title={project.code}
        subtitle={`${client?.name || 'Client'} (${client?.state || ''}) • Ordered ${formatDateShort(project.date)} • Salesperson: ${sp?.name || '—'}`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone={getProjectStatusTone(project.status)}>{project.status}</Badge>
            {financials.hasOverWastage && <Badge tone="terracotta">Over-Wastage Alert</Badge>}
            <select
              className="atelier-input w-auto min-h-[38px] text-xs py-1"
              value={project.status}
              onChange={(e) => updateProjectStatus(project.id, e.target.value as ProjectStatus)}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>Move to: {s}</option>
              ))}
            </select>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (window.confirm(`Delete project ${project.code} and its linked records?`)) {
                  deleteProject(project.id);
                  navigate('/projects');
                }
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          </div>
        }
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'timeline', label: 'Timeline & Reminders' },
          { id: 'overview', label: 'Overview & Products' },
          { id: 'materials', label: 'Materials & Issue', count: bomAggregate.length },
          { id: 'averages', label: 'Averages & Wastage', count: financials.reconciliationRows.length },
          { id: 'bills', label: 'Bills, Fees & Expenses', count: projectBills.length + projectFees.length + projectExpenses.length },
          { id: 'pnl', label: 'Costing & P&L' },
        ]}
      />

      {/* TAB 0: 9-STAGE PRODUCT TIMELINE & REMINDERS */}
      {tab === 'timeline' && (
        <div className="space-y-5">
          {project.products.map((line) => {
            const tpl = productMap.get(line.productId);
            const tasks =
              line.stageTasks && line.stageTasks.length > 0
                ? line.stageTasks
                : buildDefaultStageTasks(project.date, line.id, true, state.employees);
            const today = todayISO();

            return (
              <Card key={line.id} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border-warm">
                  <div className="flex items-center gap-3">
                    {tpl?.imageUrl && (
                      <img src={tpl.imageUrl} alt={tpl.name} className="w-12 h-12 rounded-lg object-cover border border-border-warm shrink-0" />
                    )}
                    <div>
                      <h2 className="text-lg font-bold text-navy">{tpl?.name || 'Product'}</h2>
                      <p className="text-xs text-slate-muted">{line.colorVariant} • {line.totalUnits} pcs/sets • Every stage expense attaches directly to this product &amp; stage.</p>
                    </div>
                  </div>
                  {(() => {
                    const reqTasks = tasks.filter((x) => x.required && x.status !== 'Skipped');
                    const doneTasks = reqTasks.filter((x) => x.status === 'Done').length;
                    const pct = reqTasks.length > 0 ? Math.round((doneTasks / reqTasks.length) * 100) : 0;
                    return (
                      <div className="min-w-[180px] text-right">
                        <div className="text-xs font-bold text-navy tabular-nums">
                          {doneTasks} of {reqTasks.length} stages done ({pct}%)
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-linen overflow-hidden mt-1 border border-border-warm">
                          <div className="h-full bg-sage-text rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="space-y-2.5">
                  {tasks.map((t) => {
                    const emp = state.employees.find((e) => e.id === t.assignedEmployeeId);
                    const isOverdue = t.required && t.status !== 'Done' && t.status !== 'Skipped' && Boolean(t.deadline) && t.deadline < today;
                    const isDueToday = t.required && t.status !== 'Done' && t.status !== 'Skipped' && t.deadline === today;
                    const stageExpensesTotal = state.expenses
                      .filter((e) => e.projectId === project.id && e.projectProductId === line.id && e.stage === t.stage)
                      .reduce((s, e) => s + e.amount, 0);

                    return (
                      <div
                        key={t.id}
                        className={`rounded-[12px] border p-3.5 transition ${
                          !t.required || t.status === 'Skipped'
                            ? 'bg-linen/50 border-border-warm opacity-70'
                            : isOverdue
                            ? 'bg-terracotta-bg/40 border-terracotta-border'
                            : isDueToday
                            ? 'bg-ochre-bg/50 border-ochre-border'
                            : t.status === 'Done'
                            ? 'bg-sage-bg/35 border-sage-border'
                            : 'bg-canvas border-border-warm'
                        }`}
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                          <div className="lg:col-span-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="w-6 h-6 rounded-full bg-navy text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                                {t.order}
                              </span>
                              <span className="text-sm font-bold text-navy">{t.stage}</span>
                              {isOverdue && <Badge tone="terracotta">Overdue</Badge>}
                              {isDueToday && <Badge tone="ochre">Due Today</Badge>}
                            </div>
                            {stageExpensesTotal > 0 && (
                              <div className="text-[11px] text-brass-dark font-medium mt-1 ml-8">
                                Logged Expense: {formatINR(stageExpensesTotal, 0)}
                              </div>
                            )}
                            {t.stage === 'Embroidery' && (
                              <label className="flex items-center gap-1.5 text-[11px] text-slate-muted mt-1 ml-8 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={t.required}
                                  onChange={(e) =>
                                    updateStageTask(project.id, line.id, t.id, {
                                      required: e.target.checked,
                                      status: e.target.checked ? 'Pending' : 'Skipped',
                                    })
                                  }
                                />
                                Embroidery required
                              </label>
                            )}
                          </div>

                          <div className="lg:col-span-3">
                            <label className="text-[10px] font-semibold text-slate-subtle uppercase block mb-0.5">Assigned Person</label>
                            <select
                              className="atelier-input min-h-[38px] text-xs py-1"
                              value={t.assignedEmployeeId || ''}
                              onChange={(e) =>
                                updateStageTask(project.id, line.id, t.id, { assignedEmployeeId: e.target.value || undefined })
                              }
                            >
                              <option value="">Unassigned</option>
                              {state.employees.map((e) => (
                                <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
                              ))}
                            </select>
                          </div>

                          <div className="lg:col-span-2">
                            <label className="text-[10px] font-semibold text-slate-subtle uppercase block mb-0.5">Deadline</label>
                            <input
                              type="date"
                              className="atelier-input min-h-[38px] text-xs py-1"
                              value={t.deadline}
                              onChange={(e) =>
                                updateStageTask(project.id, line.id, t.id, { deadline: e.target.value })
                              }
                            />
                          </div>

                          <div className="lg:col-span-2">
                            <label className="text-[10px] font-semibold text-slate-subtle uppercase block mb-0.5">Status</label>
                            <select
                              className="atelier-input min-h-[38px] text-xs py-1"
                              value={t.status}
                              onChange={(e) =>
                                updateStageTask(project.id, line.id, t.id, { status: e.target.value as StageTaskStatus })
                              }
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Done">Done</option>
                              <option value="Skipped">Skipped</option>
                            </select>
                          </div>

                          <div className="lg:col-span-2 flex flex-wrap lg:flex-col gap-1.5">
                            <Button
                              variant="brass"
                              size="sm"
                              className="w-full justify-center"
                              onClick={() => {
                                const msg = buildReminderMessage({
                                  brandName: state.settings.brandName,
                                  employeeName: emp?.name || 'Team Member',
                                  projectCode: project.code,
                                  productName: tpl?.name || 'Product',
                                  qty: line.totalUnits,
                                  stage: t.stage,
                                  deadline: formatDateShort(t.deadline),
                                  notes: t.notes,
                                });
                                window.open(buildWhatsAppUrl(emp?.phone, msg), '_blank', 'noopener,noreferrer');
                                markStageReminderSent(project.id, line.id, t.id);
                              }}
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Remind
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full justify-center"
                              onClick={() => {
                                setStageExpTarget({ lineId: line.id, stage: t.stage });
                                setStageExpDesc(`${t.stage} expense for ${tpl?.name || 'product'}`);
                              }}
                            >
                              <IndianRupee className="w-3.5 h-3.5" /> + Expense
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 1: OVERVIEW & PRODUCTS */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <Card>
            <h2 className="font-serif text-base font-medium text-navy mb-3">Production Milestones</h2>
            <div className="flex items-center gap-2 touch-scroll-x pb-1">
              {STAGES.map((stage, idx) => {
                const done = idx <= currentStageIndex;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => updateProjectStatus(project.id, stage)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium whitespace-nowrap border transition min-h-[36px] ${
                      done
                        ? 'bg-navy text-white border-navy'
                        : 'bg-canvas text-slate-muted border-border-warm hover:border-brass'
                    }`}
                  >
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-brass-soft" />}
                    {stage}
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {project.products.map((line) => {
              const tpl = productMap.get(line.productId);
              const pctPacked = line.totalUnits > 0 ? Math.min(100, (line.packedQty / line.totalUnits) * 100) : 0;
              return (
                <Card key={line.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-medium text-navy">{tpl?.name || 'Product'}</h3>
                      <p className="text-xs text-slate-muted">{line.colorVariant} • Rate {formatINR(line.saleRate, 0)}</p>
                    </div>
                    <Badge tone="navy">{line.totalUnits} {tpl?.unitLabel || 'pcs'}</Badge>
                  </div>

                  {/* Size Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(line.sizes)
                      .filter(([, q]) => q > 0)
                      .map(([sz, q]) => (
                        <span key={sz} className="text-[11px] bg-canvas border border-border-warm rounded-md px-2 py-0.5 tabular-nums">
                          {sz}: <strong>{q}</strong>
                        </span>
                      ))}
                  </div>

                  {/* Quick Progress Controls */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-muted">
                      <span>Packing Progress</span>
                      <span className="tabular-nums font-medium text-navy">{line.packedQty} / {line.totalUnits}</span>
                    </div>
                    <div className="h-2 rounded-full bg-linen overflow-hidden">
                      <div className="h-full bg-sage-text rounded-full transition-all" style={{ width: `${pctPacked}%` }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border-warm text-xs">
                    <div>
                      <span className="text-slate-subtle block">Cut</span>
                      <input
                        type="number"
                        placeholder="0"
                        className="atelier-input min-h-[34px] text-xs px-2 mt-1 tabular-nums"
                        value={line.cutQty === 0 ? '' : line.cutQty}
                        onChange={(e) =>
                          updateProjectLineProgress(project.id, line.id, { cutQty: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) })
                        }
                      />
                    </div>
                    <div>
                      <span className="text-slate-subtle block">QC Good</span>
                      <input
                        type="number"
                        placeholder="0"
                        className="atelier-input min-h-[34px] text-xs px-2 mt-1 tabular-nums"
                        value={line.qcPassedQty === 0 ? '' : line.qcPassedQty}
                        onChange={(e) =>
                          updateProjectLineProgress(project.id, line.id, { qcPassedQty: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) })
                        }
                      />
                    </div>
                    <div>
                      <span className="text-slate-subtle block">Packed</span>
                      <input
                        type="number"
                        placeholder="0"
                        className="atelier-input min-h-[34px] text-xs px-2 mt-1 tabular-nums"
                        value={line.packedQty === 0 ? '' : line.packedQty}
                        onChange={(e) =>
                          updateProjectLineProgress(project.id, line.id, { packedQty: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) })
                        }
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MATERIALS & ISSUE */}
      {tab === 'materials' && (
        <Card padded={false} className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border-warm flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-base font-medium text-navy">Required BOM vs. Store Stock</h2>
              <p className="text-xs text-slate-muted">Shortages are highlighted so you can reorder early.</p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setLogOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Issue / Return Material
            </Button>
          </div>
          <div className="touch-scroll-x">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Item</th>
                  <th className="text-left px-4 py-3 font-medium">Group</th>
                  <th className="text-right px-4 py-3 font-medium">BOM Needed</th>
                  <th className="text-right px-4 py-3 font-medium">In Store</th>
                  <th className="text-right px-4 py-3 font-medium">Est. Cost</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {bomAggregate.map((row) => {
                  const inv = inventoryMap.get(row.itemId);
                  const inStore = inv ? getItemRemainingStock(inv) : 0;
                  const short = inStore < row.needed;
                  return (
                    <tr key={row.itemId}>
                      <td className="px-4 py-3 font-medium text-slate-ink">{inv?.name || row.itemId}</td>
                      <td className="px-4 py-3 capitalize text-slate-muted">{inv?.group}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatQty(row.needed)} {row.unit}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatQty(inStore)} {row.unit}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatINR(row.needed * (inv?.weightedAvgRate || 0), 0)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={short ? 'terracotta' : 'sage'}>
                          {short ? 'Shortage' : 'Available'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: AVERAGES & WASTAGE */}
      {tab === 'averages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-navy">Actual Cloth Used per Piece</h2>
              <p className="text-xs text-slate-muted">Returned usable cloth is subtracted before calculating average.</p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setLogOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Log Issue / Return
            </Button>
          </div>

          {financials.reconciliationRows.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">
              No floor material issues logged yet for this project.
            </Card>
          ) : (
            <Card padded={false} className="overflow-hidden">
              <div className="touch-scroll-x">
                <table className="w-full text-sm">
                  <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Item</th>
                      <th className="text-right px-4 py-3 font-medium">Issued</th>
                      <th className="text-right px-4 py-3 font-medium">Returned</th>
                      <th className="text-right px-4 py-3 font-medium">Net Used</th>
                      <th className="text-right px-4 py-3 font-medium">Planned Avg</th>
                      <th className="text-right px-4 py-3 font-medium">Actual Avg</th>
                      <th className="text-right px-4 py-3 font-medium">Wastage</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm">
                    {financials.reconciliationRows.map((r) => (
                      <tr key={r.usageId}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-ink">{r.itemName}</div>
                          <div className="text-[11px] text-slate-subtle">{r.productName} • {r.finalGoodPcs} good pcs</div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatQty(r.issuedQty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatQty(r.usableReturnedQty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">{formatQty(r.netUsed)} {r.unit}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{r.plannedAvg.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-navy">{r.actualAvg.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <div className={r.status === 'Over-Wastage Alert' ? 'text-terracotta-text font-semibold' : ''}>
                            {formatINR(r.wastageCost, 0)}
                          </div>
                          <div className="text-[11px] text-slate-subtle">{r.wastagePct.toFixed(1)}%</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            tone={
                              r.status === 'Over-Wastage Alert'
                                ? 'terracotta'
                                : r.status === 'Watch'
                                ? 'ochre'
                                : r.status === 'Pending Output'
                                ? 'linen'
                                : 'sage'
                            }
                          >
                            {r.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Packing Material Remaining */}
          {packingRows.length > 0 && (
            <Card>
              <h3 className="font-serif text-base font-medium text-navy mb-2">
                Packing Material Remaining
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {packingRows.map((p) => (
                  <div key={p.inventoryItemId} className="rounded-[12px] border border-border-warm bg-canvas p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-ink">{p.name}</span>
                      <Badge tone={p.status === 'Shortage' ? 'terracotta' : p.status === 'Low' ? 'ochre' : 'sage'}>
                        {p.status}
                      </Badge>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-slate-muted tabular-nums">
                      <span>Store Left: <strong>{formatQty(p.remainingQty)}</strong></span>
                      <span>On Floor: <strong>{formatQty(p.remainingOnFloor)}</strong></span>
                      <span className="col-span-2 text-navy font-medium">
                        Est. Ready to Pack: {p.estGarmentsCanPack.toLocaleString('en-IN')} pcs
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 4: BILLS, FEES & EXPENSES */}
      {tab === 'bills' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <h3 className="font-serif text-base font-medium text-navy mb-3">Product / Job-Work Fees</h3>
            {projectFees.length === 0 ? (
              <p className="text-xs text-slate-subtle">No product fees logged for this order.</p>
            ) : (
              <div className="divide-y divide-border-warm text-sm">
                {projectFees.map((f) => (
                  <div key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-ink">{f.operation}</div>
                      <div className="text-xs text-slate-subtle">{vendorMap.get(f.vendorId)?.name} • {f.qty} × ₹{f.rate}</div>
                    </div>
                    <span className="font-semibold tabular-nums text-navy">{formatINR(getProjectFeeAmount(f), 0)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h3 className="font-serif text-base font-medium text-navy mb-3">Direct Expenses &amp; Karigar Wages</h3>
            <div className="divide-y divide-border-warm text-sm">
              {projectExpenses.map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-ink">{e.category}</div>
                    <div className="text-xs text-slate-subtle">{e.description}</div>
                  </div>
                  <span className="font-semibold tabular-nums">{formatINR(e.amount, 0)}</span>
                </div>
              ))}
              {projectWages.map((w) => {
                const emp = state.employees.find((e) => e.id === w.employeeId);
                return (
                  <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-ink">{emp?.name} — {w.operation}</div>
                      <div className="text-xs text-slate-subtle">{w.qty} pcs × ₹{w.rate}</div>
                    </div>
                    <span className="font-semibold tabular-nums">{formatINR(w.qty * w.rate, 0)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: COSTING & P&L */}
      {tab === 'pnl' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-navy">Project P&amp;L Statement</h2>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Revenue (ex-GST)</span>
                <span className="font-semibold text-navy">{formatINR(financials.revenueExGst)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Standard Material Cost (BOM × Good Pcs)</span>
                <span>{formatINR(financials.standardMaterialCost)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Material Variance / Wastage Overuse</span>
                <span className={financials.materialVarianceCost > 0 ? 'text-terracotta-text font-medium' : ''}>
                  {formatINR(financials.materialVarianceCost)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-y border-border-warm bg-canvas/80 px-2 -mx-2 rounded">
                <span className="font-medium text-navy">Total Actual Consumed Material</span>
                <span className="font-semibold text-navy">{formatINR(financials.actualConsumedMaterialCost)}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-sage-text">
                {financials.invariantCheckDiff < 0.01 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Reconciliation verified: Standard + Variance === Actual Consumed (₹0.00 double-count)
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-terracotta-text" />
                    Diff: {financials.invariantCheckDiff.toFixed(2)}
                  </>
                )}
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Job-Work / Product Fees</span>
                <span>{formatINR(financials.jobWorkFees)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Piece-Rate Karigar Wages</span>
                <span>{formatINR(financials.pieceRateLabor)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Direct Project Expenses</span>
                <span>{formatINR(financials.directExpenses)}</span>
              </div>
              <div className="flex justify-between py-2 border-t border-border-warm font-semibold">
                <span className="text-navy">Gross Profit ({financials.grossMarginPct.toFixed(1)}%)</span>
                <span className={financials.grossProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}>
                  {formatINR(financials.grossProfit)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-muted">Allocated Overhead &amp; Salaries</span>
                <span>{formatINR(financials.allocatedOverhead)}</span>
              </div>
              <div className="flex justify-between py-2 border-t border-border-strong font-serif text-lg">
                <span className="text-navy font-medium">Net Project Profit ({financials.netMarginPct.toFixed(1)}%)</span>
                <span className={`font-semibold ${financials.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                  {formatINR(financials.netProfit)}
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="font-serif text-lg font-medium text-navy mb-2">Profit Bridge</h2>
            <p className="text-xs text-slate-muted mb-3">Visual breakdown from order revenue to net profit</p>
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterfallData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E2DA" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v: number) => [formatINR(v, 0), '']}
                    contentStyle={{ borderRadius: 10, border: '1px solid #E7E2DA', fontSize: 12 }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {waterfallData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Issue / Return Material Sheet */}
      <SheetModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Issue / Return Material"
        subtitle="Returned usable cloth is automatically subtracted before computing Actual Avg."
      >
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Product Line</label>
            <select
              className="atelier-input"
              value={logLineId || project.products[0]?.id || ''}
              onChange={(e) => setLogLineId(e.target.value)}
            >
              {project.products.map((l) => (
                <option key={l.id} value={l.id}>
                  {productMap.get(l.productId)?.name} ({l.colorVariant})
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-muted">Material / Item</label>
              <button
                type="button"
                onClick={() => setQuickAddMatOpen((v) => !v)}
                className="text-[11px] font-semibold text-navy hover:underline"
              >
                {quickAddMatOpen ? 'Cancel quick add' : '+ Quick Add Material'}
              </button>
            </div>

            {state.inventory.length === 0 && !quickAddMatOpen ? (
              <div className="rounded-[10px] border border-ochre-border bg-ochre-bg p-3 text-xs text-ochre-text space-y-2">
                <p>No materials in your Store yet. Add a cloth, trim, or packing item right here.</p>
                <Button variant="primary" size="sm" onClick={() => setQuickAddMatOpen(true)}>
                  <Plus className="w-3.5 h-3.5" /> Add First Material
                </Button>
              </div>
            ) : (
              <select
                className="atelier-input"
                value={logItemId || state.inventory[0]?.id || ''}
                onChange={(e) => setLogItemId(e.target.value)}
              >
                {state.inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.clothCode ? `[${i.clothCode}] ` : ''}{i.name} ({i.unit})
                  </option>
                ))}
              </select>
            )}

            {quickAddMatOpen && (
              <div className="mt-2 rounded-[10px] border border-border-warm bg-canvas p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="atelier-input min-h-[38px] text-xs"
                    placeholder="Material name (e.g. Khaki Cloth)"
                    value={qmName}
                    onChange={(e) => setQmName(e.target.value)}
                  />
                  <input
                    className="atelier-input min-h-[38px] text-xs"
                    placeholder="Cloth code (optional)"
                    value={qmCode}
                    onChange={(e) => setQmCode(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    className="atelier-input min-h-[38px] text-xs"
                    value={qmUnit}
                    onChange={(e) => setQmUnit(e.target.value as typeof qmUnit)}
                  >
                    <option value="meters">meters</option>
                    <option value="kg">kg</option>
                    <option value="pcs">pcs</option>
                    <option value="boxes">boxes</option>
                    <option value="cones">cones</option>
                    <option value="rolls">rolls</option>
                  </select>
                  <input
                    type="number"
                    className="atelier-input min-h-[38px] text-xs tabular-nums"
                    placeholder="Rate ₹"
                    value={qmRate}
                    onChange={(e) => setQmRate(e.target.value)}
                  />
                  <input
                    type="number"
                    className="atelier-input min-h-[38px] text-xs tabular-nums"
                    placeholder="Opening qty"
                    value={qmStock}
                    onChange={(e) => setQmStock(e.target.value)}
                  />
                </div>
                <Button
                  variant="brass"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    if (!qmName.trim()) return;
                    const created = addInventoryItem({
                      sku: qmCode.trim() || `MAT-${Date.now().toString().slice(-4)}`,
                      clothCode: qmCode.trim() || undefined,
                      name: qmName.trim(),
                      group: 'fabric',
                      unit: qmUnit,
                      specOrSize: 'Standard',
                      openingQty: Number(qmStock) || 0,
                      inQty: 0,
                      issuedQty: 0,
                      returnedUsableQty: 0,
                      scrapQty: 0,
                      reorderLevel: 10,
                      weightedAvgRate: Number(qmRate) || 0,
                    });
                    setLogItemId(created.id);
                    setQmName('');
                    setQmCode('');
                    setQmRate('');
                    setQmStock('');
                    setQuickAddMatOpen(false);
                  }}
                >
                  Save &amp; Select Material
                </Button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="atelier-label">Issued</label>
              <input
                type="number"
                placeholder="0"
                className="atelier-input tabular-nums"
                value={issuedQty}
                onChange={(e) => setIssuedQty(e.target.value)}
              />
            </div>
            <div>
              <label className="atelier-label">Returned</label>
              <input
                type="number"
                placeholder="0"
                className="atelier-input tabular-nums"
                value={usableReturnedQty}
                onChange={(e) => setUsableReturnedQty(e.target.value)}
              />
            </div>
            <div>
              <label className="atelier-label">Scrap</label>
              <input
                type="number"
                placeholder="0"
                className="atelier-input tabular-nums"
                value={explicitScrapQty}
                onChange={(e) => setExplicitScrapQty(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="atelier-label">Notes</label>
            <input
              className="atelier-input"
              placeholder="e.g. Returned intact end-bit to store"
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
            />
          </div>
          <Button variant="primary" className="w-full" onClick={handleLogUsage}>
            Save &amp; Update Average
          </Button>
        </div>
      </SheetModal>

      {/* Stage Expense Sheet (Auto-attributes to Project + Product + Stage!) */}
      <SheetModal
        open={Boolean(stageExpTarget)}
        onClose={() => setStageExpTarget(null)}
        title={`Log ${stageExpTarget?.stage || ''} Expense`}
        subtitle={`Directly posts into ${project.code} — zero confusion about which project or stage owns this cost.`}
      >
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Amount (₹)</label>
            <input type="number" placeholder="0" className="atelier-input tabular-nums" value={stageExpAmt} onChange={(e) => setStageExpAmt(e.target.value)} />
          </div>
          <div>
            <label className="atelier-label">Description</label>
            <input className="atelier-input" value={stageExpDesc} onChange={(e) => setStageExpDesc(e.target.value)} />
          </div>
          <div>
            <label className="atelier-label">Payment Mode</label>
            <select className="atelier-input" value={stageExpMode} onChange={(e) => setStageExpMode(e.target.value as PaymentMode)}>
              {['UPI', 'Cash', 'NEFT/RTGS', 'Bank', 'Cheque'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              const amt = Math.max(0, Number(stageExpAmt) || 0);
              if (!stageExpTarget || amt <= 0) return;
              addExpense({
                date: todayISO(),
                time: nowTimeHHMM(),
                category: stageExpTarget.stage === 'Transport to Factory' ? 'Porter/Freight' : 'Misc',
                description: stageExpDesc || `${stageExpTarget.stage} expense`,
                projectId: project.id,
                projectProductId: stageExpTarget.lineId,
                stage: stageExpTarget.stage,
                amount: amt,
                mode: stageExpMode,
                billAvailable: false,
                loggedBy: 'Admin',
              });
              setStageExpTarget(null);
            }}
          >
            Save Expense to {stageExpTarget?.stage}
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
