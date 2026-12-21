import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Layers,
  Package,
  PackageCheck,
  Plus,
  Scissors,
  ShieldCheck,
  Shirt,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  computeProjectFinancials,
  getBillBalanceDue,
  getItemRemainingStock,
  getItemStockStatus,
  getSalaryNetPayable,
} from '@/lib/calculations';
import { formatINR, formatINRCompact, formatQty, todayISO } from '@/lib/format';
import { buildDefaultStageTasks, MANUFACTURING_STAGES } from '@/lib/stages';
import { Badge, Button, Card, StatCard } from '@/components/ui/Atelier';
import {
  GaugeCard,
  MoneyFlowInfographic,
  PipelineInfographic,
} from '@/components/ui/Infographics';

const PERIODS = ['All Time', '12 Months', '6 Months', '3 Months', 'This Year'] as const;

export const HomePage: React.FC = () => {
  const { state } = useERP();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('All Time');
  const today = todayISO();

  const filteredProjects = useMemo(() => {
    if (period === 'All Time') return state.projects;
    const now = new Date('2026-12-21');
    const monthsBack = period === '3 Months' ? 3 : period === '6 Months' ? 6 : 12;
    return state.projects.filter((p) => {
      const d = new Date(p.date);
      if (period === 'This Year') return d.getFullYear() === now.getFullYear();
      const diffMs = now.getTime() - d.getTime();
      return diffMs <= monthsBack * 31 * 24 * 60 * 60 * 1000;
    });
  }, [period, state.projects]);

  const metrics = useMemo(() => {
    const fin = filteredProjects.map((p) => computeProjectFinancials(p, state));
    const totalUnits = fin.reduce((s, f) => s + f.totalUnits, 0);
    const fabricMeters = fin.reduce((s, f) => s + f.fabricRequiredMeters, 0);
    const orderValue = fin.reduce((s, f) => s + f.revenueExGst, 0);
    const activeClients = new Set(filteredProjects.map((p) => p.clientId)).size;
    const activeProjects = filteredProjects.filter((p) => p.status !== 'Completed').length;
    const avgOrderValue = filteredProjects.length > 0 ? orderValue / filteredProjects.length : 0;

    const totalFeesAndExp =
      fin.reduce((s, f) => s + f.jobWorkFees + f.directExpenses, 0) +
      state.expenses.filter((e) => !e.projectId).reduce((s, e) => s + e.amount, 0);
    const totalWastage = fin.reduce((s, f) => s + f.wastageAndOveruseLoss, 0);
    const totalMaterial = fin.reduce((s, f) => s + f.actualConsumedMaterialCost, 0);
    const wastagePct = totalMaterial > 0 ? (totalWastage / totalMaterial) * 100 : 0;

    const pendingBills = state.bills.reduce(
      (s, b) => s + getBillBalanceDue(b, state.payments),
      0
    );
    const pendingSalaries =
      state.salaryRuns.reduce((s, r) => {
        const emp = state.employees.find((e) => e.id === r.employeeId);
        return s + Math.max(0, getSalaryNetPayable(r, emp?.monthlySalary || 0) - r.paidAmount);
      }, 0) +
      state.pieceRateLogs.reduce(
        (s, l) => s + Math.max(0, l.qty * l.rate - l.paidAmount),
        0
      );

    const netProfit = fin.reduce((s, f) => s + f.netProfit, 0);
    const netMarginPct = orderValue > 0 ? (netProfit / orderValue) * 100 : 0;

    // TextileFlow Top Pipeline Counts
    let cutTotal = 0;
    let sewnTotal = 0;
    let qcPassedTotal = 0;
    let packedTotal = 0;
    let dispatchedTotal = 0;
    for (const p of filteredProjects) {
      for (const l of p.products) {
        cutTotal += l.cutQty || 0;
        sewnTotal += l.stitchedQty || 0;
        qcPassedTotal += l.qcPassedQty || 0;
        packedTotal += l.packedQty || 0;
        dispatchedTotal += l.dispatchedQty || 0;
      }
    }

    return {
      fin,
      totalUnits,
      fabricMeters,
      orderValue,
      activeClients,
      activeProjects,
      avgOrderValue,
      totalFeesAndExp,
      totalWastage,
      wastagePct,
      pendingBillsAndSalaries: pendingBills + pendingSalaries,
      netProfit,
      netMarginPct,
      cutTotal,
      sewnTotal,
      qcPassedTotal,
      packedTotal,
      dispatchedTotal,
    };
  }, [filteredProjects, state]);

  // Order Status Donut (TextileFlow colors: Crimson, Amber, Violet, Sage)
  const orderStatusData = useMemo(() => {
    let delayed = 0;
    let pending = 0;
    let processing = 0;
    let completed = 0;
    for (const p of filteredProjects) {
      if (p.status === 'Completed' || p.status === 'Dispatched') {
        completed += 1;
      } else if (p.deliveryDate && p.deliveryDate < today) {
        delayed += 1;
      } else if (p.status === 'Draft' || p.status === 'Confirmed') {
        pending += 1;
      } else {
        processing += 1;
      }
    }
    return [
      { name: 'Delayed', value: delayed, color: '#B91C1C' },
      { name: 'Pending', value: pending, color: '#D97706' },
      { name: 'Processing', value: processing, color: '#8B3DFF' },
      { name: 'Completed', value: completed, color: '#15803D' },
    ];
  }, [filteredProjects, today]);

  const nonZeroStatusData = orderStatusData.filter((d) => d.value > 0);

  // Production / Financials Trend Chart
  const trendSeries = useMemo(() => {
    const map = new Map<string, { month: string; Revenue: number; Cost: number; Profit: number }>();
    const months = ['Sep', 'Oct', 'Nov', 'Dec'];
    for (const m of months) {
      map.set(m, { month: m, Revenue: 0, Cost: 0, Profit: 0 });
    }
    for (const p of filteredProjects) {
      const f = computeProjectFinancials(p, state);
      const monthIdx = new Date(p.date).getMonth();
      const label =
        ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][monthIdx] || 'Dec';
      const existing = map.get(label) || { month: label, Revenue: 0, Cost: 0, Profit: 0 };
      const cost =
        f.actualConsumedMaterialCost +
        f.jobWorkFees +
        f.pieceRateLabor +
        f.directExpenses +
        f.allocatedOverhead;
      existing.Revenue += Math.round(f.revenueExGst);
      existing.Cost += Math.round(cost);
      existing.Profit += Math.round(f.netProfit);
      map.set(label, existing);
    }
    return Array.from(map.values());
  }, [filteredProjects, state]);

  const lowStockItems = useMemo(
    () => state.inventory.filter((i) => getItemStockStatus(i) !== 'In Stock'),
    [state.inventory]
  );

  const clientMap = new Map(state.clients.map((c) => [c.id, c]));

  const ordersAtRisk = useMemo(() => {
    return filteredProjects
      .map((p) => {
        const f = computeProjectFinancials(p, state);
        const isOverdue = p.status !== 'Completed' && p.status !== 'Dispatched' && p.deliveryDate && p.deliveryDate < today;
        const reasons: string[] = [];
        if (isOverdue) reasons.push(`Due ${p.deliveryDate}`);
        if (f.hasOverWastage) reasons.push(`Over-wastage ${f.wastagePct.toFixed(1)}%`);
        return { project: p, fin: f, reasons };
      })
      .filter((x) => x.reasons.length > 0);
  }, [filteredProjects, state, today]);

  // Infographic Data: Where Every ₹100 Goes
  const moneyBreakdown = useMemo(() => {
    const stdMat = metrics.fin.reduce((s, f) => s + f.standardMaterialCost, 0);
    const wastage = metrics.fin.reduce((s, f) => s + f.wastageAndOveruseLoss, 0);
    const feesLabor = metrics.fin.reduce((s, f) => s + f.jobWorkFees + f.pieceRateLabor, 0);
    const overhead = metrics.fin.reduce((s, f) => s + f.directExpenses + f.allocatedOverhead, 0);
    const profit = Math.max(0, metrics.netProfit);
    return [
      { label: 'Cloth & Materials', value: stdMat, color: '#8B3DFF' },
      { label: 'Fees & Tailoring', value: feesLabor, color: '#D97706' },
      { label: 'Expenses & Overhead', value: overhead, color: '#64748B' },
      { label: 'Wastage Loss', value: wastage, color: '#B91C1C' },
      { label: 'Profit Kept', value: profit, color: '#15803D' },
    ];
  }, [metrics]);

  // 9-Stage Production Flow
  const pipelineStats = useMemo(() => {
    const counts = MANUFACTURING_STAGES.map((s) => ({
      name: s.name,
      label: s.shortLabel,
      done: 0,
      active: 0,
      overdue: 0,
    }));
    for (const p of state.projects) {
      if (p.status === 'Completed') continue;
      for (const l of p.products) {
        const tasks =
          l.stageTasks && l.stageTasks.length > 0
            ? l.stageTasks
            : buildDefaultStageTasks(p.date, l.id, true, state.employees);
        for (const t of tasks) {
          if (!t.required || t.status === 'Skipped') continue;
          const bucket = counts.find((c) => c.name === t.stage);
          if (!bucket) continue;
          if (t.status === 'Done') bucket.done += 1;
          else if (t.deadline && t.deadline < today) bucket.overdue += 1;
          else bucket.active += 1;
        }
      }
    }
    return counts;
  }, [state.projects, state.employees, today]);

  const totalStages = pipelineStats.reduce((s, c) => s + c.done + c.active + c.overdue, 0);
  const onTimePct =
    totalStages > 0
      ? ((totalStages - pipelineStats.reduce((s, c) => s + c.overdue, 0)) / totalStages) * 100
      : 100;
  const healthyStockPct =
    state.inventory.length > 0
      ? ((state.inventory.length - lowStockItems.length) / state.inventory.length) * 100
      : 100;

  const topSteps = [
    { label: 'Orders', value: `${filteredProjects.length}`, unit: 'orders', icon: ClipboardList, bg: '#FEF2F2', color: '#B91C1C', to: '/projects' },
    { label: 'BOM', value: `${state.products.length}`, unit: 'styles', icon: Layers, bg: '#F5F3FF', color: '#7C3AED', to: '/products' },
    { label: 'Cutting', value: metrics.cutTotal.toLocaleString('en-IN'), unit: 'pcs', icon: Scissors, bg: '#FFFBEB', color: '#D97706', to: '/cutting' },
    { label: 'Sewing', value: metrics.sewnTotal.toLocaleString('en-IN'), unit: 'pcs', icon: Shirt, bg: '#EFF6FF', color: '#2563EB', to: '/lines' },
    { label: 'QC (AQL)', value: metrics.qcPassedTotal.toLocaleString('en-IN'), unit: 'passed', icon: ShieldCheck, bg: '#FDF2F8', color: '#BE185D', to: '/quality' },
    { label: 'Packing', value: metrics.packedTotal.toLocaleString('en-IN'), unit: 'pcs', icon: Package, bg: '#ECFDF5', color: '#15803D', to: '/store' },
    { label: 'Dispatch', value: metrics.dispatchedTotal.toLocaleString('en-IN'), unit: 'sent', icon: Truck, bg: '#F1F5F9', color: '#334155', to: '/ops?tab=dispatch' },
  ];

  return (
    <div className="space-y-5">
      {/* Top Horizontal Pipeline Flow Strip (TextileFlow MFG style!) */}
      <div className="flex items-center gap-1.5 touch-scroll-x pb-1">
        {topSteps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <React.Fragment key={step.label}>
              <button
                type="button"
                onClick={() => navigate(step.to)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white border border-border-warm hover:border-navy/30 shadow-card transition shrink-0 lg:shrink lg:flex-1 min-w-[136px] lg:min-w-0 text-left"
              >
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: step.bg, color: step.color }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-medium text-slate-subtle leading-tight truncate">
                    {step.label}
                  </div>
                  <div className="text-[13.5px] font-bold text-slate-ink tabular-nums leading-tight mt-0.5 whitespace-nowrap">
                    {step.value}{' '}
                    <span className="text-[11px] font-normal text-slate-muted">{step.unit}</span>
                  </div>
                </div>
              </button>
              {idx < topSteps.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-subtle/55 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Period Selector & Quick CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 touch-scroll-x">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition min-h-[32px] ${
                period === p
                  ? 'bg-navy text-white shadow-sm'
                  : 'bg-white border border-border-warm text-slate-muted hover:text-slate-ink'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/bills')}>
            Log Bill / Expense
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/projects/new')}>
            <Plus className="w-3.5 h-3.5" /> New Project (₹)
          </Button>
        </div>
      </div>

      {/* Signature 2/3 + 1/3 Row: Production Trend & Order Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[17px] font-bold text-slate-ink">Production &amp; Revenue Trend</h2>
              <p className="text-xs text-slate-subtle mt-0.5">
                Revenue (INR ₹) · Actual Cost · Net Profit (wastage already included, zero double-counting)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-sage-text bg-sage-bg px-2.5 py-1 rounded-full shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
              {metrics.netMarginPct.toFixed(1)}% margin
            </span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendSeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="tfPurpleFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B3DFF" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#9E2A3B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6E8" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#84767A' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#84767A' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatINRCompact(v)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #EDE5E6',
                    fontSize: 12,
                    background: '#FFFFFF',
                  }}
                  formatter={(v: number) => [formatINR(v, 0), '']}
                />
                <Area type="monotone" dataKey="Revenue" stroke="#8B3DFF" strokeWidth={2.5} fill="url(#tfPurpleFill)" />
                <Area type="monotone" dataKey="Cost" stroke="#D97706" strokeWidth={2.2} fill="none" />
                <Area type="monotone" dataKey="Profit" stroke="#64748B" strokeWidth={2} strokeDasharray="4 4" fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-[17px] font-bold text-slate-ink">Order Status</h2>
          <p className="text-xs text-slate-subtle mt-0.5 mb-2">
            Distribution across {filteredProjects.length} orders
          </p>
          <div className="h-[195px] w-full flex-1 flex items-center justify-center">
            {nonZeroStatusData.length === 0 ? (
              <div className="text-center text-xs text-slate-subtle px-4">
                No orders yet.<br />Click <strong>New Project (₹)</strong> to start.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroStatusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {nonZeroStatusData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: 10, border: '1px solid #EDE5E6', fontSize: 12 }}
                    formatter={(val: number) => [`${val} orders`, '']}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-3 border-t border-border-warm">
            {orderStatusData.map((entry) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5 text-xs text-slate-muted">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: entry.color }} />
                {entry.name} <strong className="text-slate-ink tabular-nums">{entry.value}</strong>
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Signature 1/2 + 1/2 Row: Recent Buyer Orders & Orders at Risk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[16px] font-bold text-slate-ink">Recent Buyer Orders</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {filteredProjects.length === 0 ? (
            <p className="text-sm text-slate-subtle py-6 text-center">
              No buyer orders recorded yet. Everything starts fresh at ₹0.
            </p>
          ) : (
            <div className="divide-y divide-border-warm">
              {filteredProjects.slice(0, 5).map((p) => {
                const f = computeProjectFinancials(p, state);
                const client = clientMap.get(p.clientId);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/projects/${p.id}`)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-canvas px-2 -mx-2 rounded-xl transition min-h-[54px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-ink">{p.code}</span>
                        <Badge tone={p.status === 'Completed' ? 'sage' : p.status === 'Draft' ? 'linen' : 'brass'}>
                          {p.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-subtle truncate mt-0.5">
                        {client?.name || 'Client'} · {f.totalUnits.toLocaleString('en-IN')} pcs
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-bold text-slate-ink">{formatINRCompact(f.revenueExGst)}</div>
                      <div className={`text-[11px] font-medium ${f.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                        {f.netMarginPct.toFixed(1)}% margin
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[16px] font-bold text-slate-ink flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-ochre-text" />
              Orders at Risk &amp; Stock Alerts
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/store')}>
              Store <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {ordersAtRisk.length === 0 && lowStockItems.length === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-sage-text bg-sage-bg border border-sage-border rounded-xl p-4">
              <PackageCheck className="w-5 h-5 shrink-0" />
              No overdue orders, over-wastage alerts, or low-stock warnings right now.
            </div>
          ) : (
            <div className="space-y-2">
              {ordersAtRisk.slice(0, 3).map(({ project, reasons }) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => navigate(`/projects/${project.id}`)}
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-terracotta-border bg-terracotta-bg/60 px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-ink truncate">{project.code}</div>
                    <div className="text-[11px] text-terracotta-text">{reasons.join(' · ')}</div>
                  </div>
                  <Badge tone="terracotta">Risk</Badge>
                </button>
              ))}
              {lowStockItems.slice(0, 3).map((item) => {
                const rem = getItemRemainingStock(item);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-ochre-border bg-ochre-bg/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-ink truncate">{item.name}</div>
                      <div className="text-[11px] text-ochre-text">
                        Reorder at {item.reorderLevel} {item.unit}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-terracotta-text tabular-nums">
                        {formatQty(rem)} {item.unit}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* FlowSense-style Live Floor Row: Line Efficiency (%) + WIP by Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-[16px] font-bold text-slate-ink">Line Efficiency (%)</h2>
              <p className="text-xs text-slate-subtle">Live sewing line attainment vs. hourly target</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/lines')}>
              Open Lines <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {(state.sewingLines || []).length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-subtle">
              No sewing lines added yet. Click <strong>Open Lines</strong> to track live Line Efficiency % &amp; DHU.
            </div>
          ) : (
            <div className="space-y-3">
              {(state.sewingLines || []).slice(0, 6).map((line) => {
                const eff = line.targetPerHr > 0 ? Math.round((line.outputPerHr / line.targetPerHr) * 100) : 0;
                const barColor = eff >= 80 ? '#16A34A' : eff >= 65 ? '#F59E0B' : '#DC2626';
                return (
                  <div key={line.id} className="flex items-center gap-3 text-xs">
                    <span className="w-32 font-medium text-slate-ink truncate">{line.lineName}</span>
                    <div className="flex-1 h-3 rounded-full bg-linen overflow-hidden relative">
                      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, eff)}%`, background: barColor }} />
                    </div>
                    <span className="w-10 text-right font-bold tabular-nums" style={{ color: barColor }}>{eff}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-[16px] font-bold text-slate-ink">WIP by Stage (pcs)</h2>
              <p className="text-xs text-slate-subtle">Live units across shop floor</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/cutting')}>
              Cutting <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {(() => {
            const wipMax = Math.max(1, metrics.cutTotal, metrics.sewnTotal, metrics.qcPassedTotal, metrics.packedTotal);
            const rows = [
              { label: 'Cut', val: metrics.cutTotal, color: '#2563EB' },
              { label: 'Sewing', val: metrics.sewnTotal, color: '#F59E0B' },
              { label: 'QC Passed', val: metrics.qcPassedTotal, color: '#8B3DFF' },
              { label: 'Packing', val: metrics.packedTotal, color: '#16A34A' },
            ];
            return (
              <div className="space-y-3">
                {rows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-muted">{r.label}</span>
                      <span className="font-bold text-slate-ink tabular-nums">{r.val.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="h-2 rounded-full bg-linen overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(r.val / wipMax) * 100}%`, background: r.color }} />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </Card>
      </div>

      {/* INR Financial KPI Summary Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          label="Order Value (INR)"
          value={formatINRCompact(metrics.orderValue)}
          sublabel={formatINR(metrics.orderValue, 0)}
          tone="navy"
        />
        <StatCard
          label="Fabric Required"
          value={`${formatQty(metrics.fabricMeters, 0)} m`}
          sublabel="BOM baseline"
        />
        <StatCard
          label="Expenses & Job Fees"
          value={formatINRCompact(metrics.totalFeesAndExp)}
          sublabel="Direct & overhead"
        />
        <StatCard
          label="Wastage Loss (₹)"
          value={formatINRCompact(metrics.totalWastage)}
          sublabel={`${metrics.wastagePct.toFixed(1)}% of material`}
          tone={metrics.wastagePct > state.settings.wastageAlertThresholdPct ? 'terracotta' : 'ochre'}
        />
        <StatCard
          label="Pending Bills & Pay"
          value={formatINRCompact(metrics.pendingBillsAndSalaries)}
          sublabel="After deductions"
          tone="ochre"
        />
      </div>

      {/* Infographics Section */}
      <MoneyFlowInfographic
        title="Where Every ₹100 of Sales Goes"
        subtitle="Simple breakdown of cloth, tailoring, overhead, wastage, and profit you keep."
        total={metrics.orderValue}
        segments={moneyBreakdown}
      />

      <PipelineInfographic
        title="9-Stage Factory Production Flow"
        subtitle="Tap any stage to open deadlines & send WhatsApp reminders."
        steps={pipelineStats}
        onStepClick={() => navigate('/tasks')}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <GaugeCard
          label="Stages On Schedule"
          percent={onTimePct}
          sublabel={`${pipelineStats.reduce((s, c) => s + c.overdue, 0)} overdue tasks`}
          color={onTimePct >= 80 ? '#15803D' : '#B91C1C'}
        />
        <GaugeCard
          label="Store Stock Health"
          percent={healthyStockPct}
          sublabel={`${lowStockItems.length} of ${state.inventory.length} need reorder`}
          color={healthyStockPct >= 85 ? '#15803D' : '#D97706'}
        />
        <GaugeCard
          label="Net Profit Margin"
          percent={Math.max(0, metrics.netMarginPct)}
          sublabel={`Target 20%+ • Now ${metrics.netMarginPct.toFixed(1)}%`}
          color={metrics.netMarginPct >= 20 ? '#15803D' : '#8B3DFF'}
        />
      </div>
    </div>
  );
};
