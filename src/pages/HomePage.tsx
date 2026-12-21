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
  PackageCheck,
  Plus,
  TrendingUp,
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
const MIX_COLORS = ['#0A84FF', '#0EA5E9', '#34C759', '#64748B'];

export const HomePage: React.FC = () => {
  const { state } = useERP();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('All Time');

  const filteredProjects = useMemo(() => {
    if (period === 'All Time') return state.projects;
    const now = new Date('2026-12-21');
    const monthsBack =
      period === '3 Months' ? 3 : period === '6 Months' ? 6 : 12;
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
    };
  }, [filteredProjects, state]);

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { month: string; Revenue: number; Cost: number; Profit: number }>();
    const months = ['Sep', 'Oct', 'Nov', 'Dec'];
    for (const m of months) {
      map.set(m, { month: m, Revenue: 0, Cost: 0, Profit: 0 });
    }
    for (const p of filteredProjects) {
      const f = computeProjectFinancials(p, state);
      const monthIdx = new Date(p.date).getMonth();
      const label = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][monthIdx] || 'Dec';
      const existing = map.get(label) || { month: label, Revenue: 0, Cost: 0, Profit: 0 };
      const cost = f.actualConsumedMaterialCost + f.jobWorkFees + f.pieceRateLabor + f.directExpenses + f.allocatedOverhead;
      existing.Revenue += Math.round(f.revenueExGst);
      existing.Cost += Math.round(cost);
      existing.Profit += Math.round(f.netProfit);
      map.set(label, existing);
    }
    return Array.from(map.values());
  }, [filteredProjects, state]);

  const productMix = useMemo(() => {
    const totals: Record<string, number> = { Tracksuits: 0, Uniforms: 0, 'T-Shirts': 0, Custom: 0 };
    const productMap = new Map(state.products.map((p) => [p.id, p]));
    for (const p of filteredProjects) {
      for (const l of p.products) {
        const line = productMap.get(l.productId)?.line || 'Custom';
        totals[line] = (totals[line] || 0) + l.totalUnits;
      }
    }
    return Object.entries(totals)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [filteredProjects, state.products]);

  const lowStockItems = useMemo(
    () =>
      state.inventory.filter(
        (i) => getItemStockStatus(i) !== 'In Stock'
      ),
    [state.inventory]
  );

  const clientMap = new Map(state.clients.map((c) => [c.id, c]));
  const today = todayISO();

  // Infographic Data: Where Every ₹100 Goes
  const moneyBreakdown = useMemo(() => {
    const stdMat = metrics.fin.reduce((s, f) => s + f.standardMaterialCost, 0);
    const wastage = metrics.fin.reduce((s, f) => s + f.wastageAndOveruseLoss, 0);
    const feesLabor = metrics.fin.reduce((s, f) => s + f.jobWorkFees + f.pieceRateLabor, 0);
    const overhead = metrics.fin.reduce((s, f) => s + f.directExpenses + f.allocatedOverhead, 0);
    const profit = Math.max(0, metrics.netProfit);
    return [
      { label: 'Cloth & Materials', value: stdMat, color: '#0A84FF' },
      { label: 'Fees & Tailoring', value: feesLabor, color: '#0EA5E9' },
      { label: 'Expenses & Overhead', value: overhead, color: '#64748B' },
      { label: 'Wastage Loss', value: wastage, color: '#E11D48' },
      { label: 'Profit Kept', value: profit, color: '#34C759' },
    ];
  }, [metrics]);

  // Infographic Data: 9-Stage Pipeline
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
  const onTimePct = totalStages > 0 ? ((totalStages - pipelineStats.reduce((s, c) => s + c.overdue, 0)) / totalStages) * 100 : 100;
  const healthyStockPct =
    state.inventory.length > 0
      ? ((state.inventory.length - lowStockItems.length) / state.inventory.length) * 100
      : 100;

  return (
    <div className="space-y-6">
      {/* Greeting & Period Pills */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.08em] text-brass-dark font-medium">
            Factory Overview
          </p>
          <h1 className="font-serif text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-navy leading-tight mt-0.5">
            Good morning, {state.settings.brandName}
          </h1>
          <p className="text-sm text-slate-muted mt-1">
            Tracksuits, Uniforms &amp; Polo T-Shirts — live costing, cloth averages, and Google Sheet sync.
          </p>
        </div>
        <div className="flex items-center gap-1.5 touch-scroll-x pb-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition min-h-[34px] ${
                period === p
                  ? 'bg-navy text-white shadow-sm'
                  : 'bg-white border border-border-warm text-slate-muted hover:text-navy'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: Operational Baseline */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label="Active / Total Projects"
          value={`${metrics.activeProjects} / ${filteredProjects.length}`}
          sublabel="Orders in pipeline"
          tone="navy"
        />
        <StatCard
          label="Total Units"
          value={metrics.totalUnits.toLocaleString('en-IN')}
          sublabel="Sets & pieces"
        />
        <StatCard
          label="Fabric Required"
          value={`${formatQty(metrics.fabricMeters, 0)} m`}
          sublabel="BOM baseline"
        />
        <StatCard
          label="Order Value"
          value={formatINRCompact(metrics.orderValue)}
          sublabel={formatINR(metrics.orderValue, 0)}
          tone="navy"
        />
        <StatCard
          label="Active Clients"
          value={`${metrics.activeClients}`}
          sublabel="Across states"
        />
        <StatCard
          label="Avg Order Value"
          value={formatINRCompact(metrics.avgOrderValue)}
          sublabel="Per project"
        />
      </div>

      {/* Row 2: Factory Money */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Expenses & Product Fees"
          value={formatINRCompact(metrics.totalFeesAndExp)}
          sublabel="Direct, overhead & job-work"
        />
        <StatCard
          label="Wastage Loss"
          value={formatINRCompact(metrics.totalWastage)}
          sublabel={`${metrics.wastagePct.toFixed(1)}% of material consumed`}
          tone={metrics.wastagePct > state.settings.wastageAlertThresholdPct ? 'terracotta' : 'ochre'}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <StatCard
          label="Pending Bills & Salaries"
          value={formatINRCompact(metrics.pendingBillsAndSalaries)}
          sublabel="After deductions & advances"
          tone="ochre"
        />
        <StatCard
          label="Net Profit / Loss"
          value={formatINRCompact(metrics.netProfit)}
          sublabel={`${metrics.netMarginPct.toFixed(1)}% net margin`}
          tone={metrics.netProfit >= 0 ? 'sage' : 'terracotta'}
          icon={<TrendingUp className="w-4 h-4" />}
        />
      </div>

      {/* Easy-to-Read Infographics Section */}
      <MoneyFlowInfographic
        title="Where Every ₹100 of Sales Goes"
        subtitle="Simple breakdown of material, tailoring, overhead, wastage, and profit you keep."
        total={metrics.orderValue}
        segments={moneyBreakdown}
      />

      <PipelineInfographic
        title="9-Stage Factory Production Flow"
        subtitle="Live view across all active orders — tap any stage to open deadlines & send WhatsApp reminders."
        steps={pipelineStats}
        onStepClick={() => navigate('/tasks')}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <GaugeCard
          label="Stages On Schedule"
          percent={onTimePct}
          sublabel={`${pipelineStats.reduce((s, c) => s + c.overdue, 0)} overdue stage tasks`}
          color={onTimePct >= 80 ? '#34C759' : '#E11D48'}
        />
        <GaugeCard
          label="Store Stock Health"
          percent={healthyStockPct}
          sublabel={`${lowStockItems.length} of ${state.inventory.length} items need reorder`}
          color={healthyStockPct >= 85 ? '#34C759' : '#D97706'}
        />
        <GaugeCard
          label="Net Profit Margin"
          percent={Math.max(0, metrics.netMarginPct)}
          sublabel={`Target 20%+ • Currently ${metrics.netMarginPct.toFixed(1)}%`}
          color={metrics.netMarginPct >= 20 ? '#34C759' : '#0A84FF'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-serif text-lg font-medium text-navy">
                Revenue vs. Actual Cost vs. Net Profit
              </h2>
              <p className="text-xs text-slate-muted mt-0.5">
                All figures ex-GST; wastage is already included inside Actual Cost (zero double-counting).
              </p>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0A84FF" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0A84FF" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="profFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34C759" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#34C759" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatINRCompact(v)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: '1px solid rgba(255,255,255,0.9)',
                    fontSize: 12,
                    background: 'rgba(255,255,255,0.92)',
                    backdropFilter: 'blur(12px)',
                  }}
                  formatter={(v: number) => [formatINR(v, 0), '']}
                />
                <Area type="monotone" dataKey="Revenue" stroke="#0A84FF" strokeWidth={2.5} fill="url(#revFill)" />
                <Area type="monotone" dataKey="Cost" stroke="#0EA5E9" strokeWidth={2} fill="none" strokeDasharray="4 3" />
                <Area type="monotone" dataKey="Profit" stroke="#34C759" strokeWidth={2.5} fill="url(#profFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col">
          <h2 className="font-serif text-lg font-medium text-navy">Product Mix</h2>
          <p className="text-xs text-slate-muted mt-0.5 mb-2">Units ordered across garment lines</p>
          <div className="h-[190px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={productMix}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {productMix.map((_, idx) => (
                    <Cell key={idx} fill={MIX_COLORS[idx % MIX_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #E7E2DA', fontSize: 12 }}
                  formatter={(val: number) => [`${val.toLocaleString('en-IN')} units`, '']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2 pt-3 border-t border-border-warm">
            {productMix.map((entry, idx) => (
              <div key={entry.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-ink">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: MIX_COLORS[idx % MIX_COLORS.length] }}
                  />
                  {entry.name}
                </span>
                <span className="font-medium tabular-nums text-navy">
                  {entry.value.toLocaleString('en-IN')} units
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Project Health & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-serif text-lg font-medium text-navy">Project Health</h2>
              <p className="text-xs text-slate-muted">Tap any project to inspect averages &amp; P&amp;L</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="divide-y divide-border-warm">
            {filteredProjects.map((p) => {
              const f = computeProjectFinancials(p, state);
              const client = clientMap.get(p.clientId);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/projects/${p.id}`)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-canvas/80 px-2 -mx-2 rounded-lg transition min-h-[56px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-navy">{p.code}</span>
                      {f.hasOverWastage && <Badge tone="terracotta">Over-Wastage</Badge>}
                      {!f.hasOverWastage && f.grossMarginPct >= 20 && <Badge tone="sage">Healthy</Badge>}
                    </div>
                    <div className="text-xs text-slate-muted truncate mt-0.5">
                      {client?.name} • {f.totalUnits} units
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className={`text-sm font-semibold ${f.netProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'}`}>
                      {formatINRCompact(f.netProfit)}
                    </div>
                    <div className="text-[11px] text-slate-subtle">
                      {f.netMarginPct.toFixed(1)}% margin
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-serif text-lg font-medium text-navy">Low Stock &amp; Packing Alerts</h2>
              <p className="text-xs text-slate-muted">Reorder trims &amp; polybags before packing halts</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/store')}>
              Open Store <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {lowStockItems.length === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-sage-text bg-sage-bg border border-sage-border rounded-[12px] p-4">
              <PackageCheck className="w-5 h-5 shrink-0" />
              All fabrics, trims, and packing materials are comfortably above reorder levels.
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStockItems.map((item) => {
                const rem = getItemRemainingStock(item);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] border border-ochre-border bg-ochre-bg/60 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-ink truncate">{item.name}</div>
                      <div className="text-[11px] text-ochre-text mt-0.5">
                        {item.sku} • Reorder at {item.reorderLevel} {item.unit}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-terracotta-text tabular-nums">
                        {formatQty(rem)} {item.unit}
                      </div>
                      <Badge tone="terracotta">Low Stock</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-border-warm flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => navigate('/projects/new')}>
              <Plus className="w-3.5 h-3.5" /> New Order / Project
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/bills')}>
              Log Bill / Expense
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
