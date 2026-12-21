import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Palette,
  Play,
  Plus,
  Scissors,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { downloadCsvFile } from '@/lib/csv';
import { formatDateShort, todayISO } from '@/lib/format';
import type { AqlInspectionRecord, CollectionRecord, CutPlanRecord, SewingLineRecord } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal, StatCard } from '@/components/ui/Atelier';

/* ========================= 1. COLLECTIONS ========================= */
export const CollectionsPage: React.FC = () => {
  const { state, addCollection, updateCollection, deleteCollection, pushToast } = useERP();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [season, setSeason] = useState('SS27');
  const [buyer, setBuyer] = useState('');
  const [styles, setStyles] = useState('12');
  const [launchDate, setLaunchDate] = useState(todayISO());

  const collections = state.collections || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collections.filter(
      (c) => !q || `${c.code} ${c.name} ${c.season} ${c.buyerName}`.toLowerCase().includes(q)
    );
  }, [collections, search]);

  const totalStyles = collections.reduce((s, c) => s + c.stylesCount, 0);
  const currentMonth = todayISO().slice(0, 7);
  const launchesThisMonth = collections.filter((c) => c.launchDate.startsWith(currentMonth)).length;

  const handleSave = () => {
    if (!name.trim()) return;
    addCollection({
      code: `COL-${season}-${String(collections.length + 1).padStart(3, '0')}`,
      name: name.trim(),
      season,
      buyerName: buyer.trim() || 'In-House',
      stylesCount: Number(styles) || 1,
      status: 'Design',
      launchDate,
      progressPct: 10,
    });
    setName('');
    setBuyer('');
    setOpen(false);
  };

  const exportCsv = () => {
    downloadCsvFile(
      'collections.csv',
      ['Code', 'Name', 'Season', 'Buyer', 'Styles', 'Status', 'Launch Date', 'Progress %'],
      filtered.map((c) => [c.code, c.name, c.season, c.buyerName, c.stylesCount, c.status, c.launchDate, `${c.progressPct}%`])
    );
    pushToast({ title: 'Exported Collections CSV', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Collections"
        subtitle="Season collection planning and style launch tracking."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}><Download className="w-3.5 h-3.5" /> Export</Button>
            <Button variant="primary" size="sm" onClick={() => setOpen(true)}><Plus className="w-3.5 h-3.5" /> New Collection</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Active Collections" value={`${collections.filter((c) => c.status !== 'Shipped').length}`} sublabel="In pipeline" tone="ochre" icon={<Palette className="w-4 h-4" />} />
        <StatCard label="Total Styles" value={`${totalStyles}`} sublabel="Across all buyers" tone="navy" />
        <StatCard label="Launches This Month" value={`${launchesThisMonth}`} sublabel="Scheduled" tone="default" />
        <StatCard label="Shipped" value={`${collections.filter((c) => c.status === 'Shipped').length}`} sublabel="Completed seasons" tone="sage" />
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="p-3.5 border-b border-border-warm flex flex-wrap items-center justify-between gap-3">
          <input className="atelier-input max-w-xs min-h-[38px]" placeholder="Search collection, buyer, season…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <span className="text-xs text-slate-subtle">{filtered.length} records</span>
        </div>
        <div className="touch-scroll-x">
          <table className="w-full text-sm">
            <thead className="bg-canvas border-b border-border-warm text-[11px] uppercase tracking-wide text-slate-subtle">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Collection</th>
                <th className="text-left px-4 py-3 font-semibold">Name</th>
                <th className="text-left px-4 py-3 font-semibold">Season</th>
                <th className="text-left px-4 py-3 font-semibold">Buyer</th>
                <th className="text-right px-4 py-3 font-semibold">Styles</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold">Launch Date</th>
                <th className="text-left px-4 py-3 font-semibold">Progress</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-slate-subtle">No collections yet. Click <strong>New Collection</strong> to plan a season drop.</td></tr>
              ) : filtered.map((c) => (
                <tr key={c.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3 font-semibold text-slate-ink whitespace-nowrap">{c.code}</td>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">{c.season}</td>
                  <td className="px-4 py-3">{c.buyerName}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">{c.stylesCount}</td>
                  <td className="px-4 py-3">
                    <select
                      className="atelier-input w-auto min-h-[32px] text-xs py-0.5 px-2"
                      value={c.status}
                      onChange={(e) => {
                        const st = e.target.value as CollectionRecord['status'];
                        const pct = st === 'Shipped' ? 100 : st === 'Production' ? 70 : st === 'Sampling' ? 40 : 15;
                        updateCollection(c.id, { status: st, progressPct: pct });
                      }}
                    >
                      <option value="Design">Design</option>
                      <option value="Sampling">Sampling</option>
                      <option value="Production">Production</option>
                      <option value="Shipped">Shipped</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-muted">{formatDateShort(c.launchDate)}</td>
                  <td className="px-4 py-3 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-linen overflow-hidden">
                        <div className="h-full rounded-full bg-[#EC4899]" style={{ width: `${c.progressPct}%` }} />
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-slate-ink">{c.progressPct}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => deleteCollection(c.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <SheetModal open={open} onClose={() => setOpen(false)} title="New Season Collection">
        <div className="space-y-3">
          <div><label className="atelier-label">Collection Name</label><input className="atelier-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Winter Tracksuit Range" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">Season</label><input className="atelier-input" value={season} onChange={(e) => setSeason(e.target.value)} placeholder="SS27 / FW26" /></div>
            <div><label className="atelier-label">Buyer</label><input className="atelier-input" value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="School / Brand / Dept" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">Styles Count</label><input type="number" className="atelier-input" value={styles} onChange={(e) => setStyles(e.target.value)} /></div>
            <div><label className="atelier-label">Launch Date</label><input type="date" className="atelier-input" value={launchDate} onChange={(e) => setLaunchDate(e.target.value)} /></div>
          </div>
          <Button variant="primary" className="w-full" onClick={handleSave}>Save Collection</Button>
        </div>
      </SheetModal>
    </div>
  );
};

/* ========================= 2. CUTTING ROOM ========================= */
export const CuttingRoomPage: React.FC = () => {
  const { state, addCutPlan, updateCutPlanStatus, deleteCutPlan } = useERP();
  const [open, setOpen] = useState(false);
  const [styleName, setStyleName] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [fabricSpec, setFabricSpec] = useState('Cotton Jersey 180gsm');
  const [tableName, setTableName] = useState('Table 1');
  const [timeSlot, setTimeSlot] = useState('09:00 – 12:30');
  const [layers, setLayers] = useState('80');
  const [plannedPcs, setPlannedPcs] = useState('1200');
  const [sizesCount, setSizesCount] = useState('6');

  const plans = state.cutPlans || [];
  const totalPlanned = plans.reduce((s, p) => s + p.plannedPcs, 0);
  const delayedCount = plans.filter((p) => p.status === 'Delayed').length;
  const avgEff = plans.length > 0 ? Math.round(plans.reduce((s, p) => s + p.efficiencyPct, 0) / plans.length) : 0;

  const handleSave = () => {
    if (!styleName.trim()) return;
    addCutPlan({
      planCode: `CUT-${todayISO().slice(5).replace('-', '')}-${String(plans.length + 1).padStart(3, '0')}`,
      date: todayISO(),
      timeSlot,
      buyerName: buyerName.trim() || 'In-House',
      styleName: styleName.trim(),
      fabricSpec: fabricSpec.trim() || 'Standard Cloth',
      tableName,
      layers: Number(layers) || 1,
      plannedPcs: Number(plannedPcs) || 0,
      actualPcs: 0,
      sizesCount: Number(sizesCount) || 5,
      efficiencyPct: 0,
      status: 'Scheduled',
    });
    setStyleName('');
    setBuyerName('');
    setOpen(false);
  };

  const slotColor = (status: CutPlanRecord['status']) => {
    if (status === 'Completed') return 'bg-sage-bg border-sage-border text-sage-text';
    if (status === 'Active') return 'bg-[#2563EB] border-[#2563EB] text-white';
    if (status === 'Delayed') return 'bg-[#F59E0B] border-[#F59E0B] text-white';
    return 'bg-[#64748B] border-[#64748B] text-white';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cutting Room"
        subtitle="Cut plan scheduling, layer planning, and marker efficiency."
        actions={
          <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Cut Plan
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Cutting Tables" value={`${new Set(plans.map((p) => p.tableName)).size || 0}`} sublabel="Active tables" tone="ochre" icon={<Scissors className="w-4 h-4" />} />
        <StatCard label="Planned Today" value={totalPlanned.toLocaleString('en-IN')} sublabel="Total pcs" tone="navy" />
        <StatCard label="Avg Efficiency" value={`${avgEff}%`} sublabel="Marker utilization" tone="sage" />
        <StatCard label="Delayed Jobs" value={`${delayedCount}`} sublabel="Needs attention" tone={delayedCount > 0 ? 'terracotta' : 'default'} icon={<AlertTriangle className="w-4 h-4" />} />
      </div>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm font-bold text-slate-ink">Today&apos;s Cut Schedule ({formatDateShort(todayISO())})</div>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone="navy">{plans.filter((p) => p.status === 'Active').length} Active</Badge>
            <Badge tone="terracotta">{delayedCount} Delayed</Badge>
          </div>
        </div>
        {plans.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-subtle">No cut plans scheduled yet. Click <strong>Add Cut Plan</strong> to schedule cutting tables.</div>
        ) : (
          <div className="space-y-3">
            {plans.map((p) => (
              <div key={p.id} className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${slotColor(p.status)}`}>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{p.styleName}</span>
                    <span className="text-[11px] opacity-85">({p.planCode})</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/15 font-medium">{p.timeSlot}</span>
                  </div>
                  <div className="text-xs opacity-90 mt-1">
                    {p.buyerName} · {p.tableName} · {p.fabricSpec} · {p.layers} layers · {p.plannedPcs.toLocaleString('en-IN')} pcs · {p.sizesCount} sizes
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    className="rounded-lg bg-white/95 text-slate-ink text-xs font-medium px-2.5 py-1.5 border border-black/10"
                    value={p.status}
                    onChange={(e) => updateCutPlanStatus(p.id, e.target.value as CutPlanRecord['status'], e.target.value === 'Completed' ? p.plannedPcs : p.actualPcs)}
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Active">Active</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <button type="button" onClick={() => deleteCutPlan(p.id)} className="p-1.5 rounded-lg bg-black/10 hover:bg-black/20">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <SheetModal open={open} onClose={() => setOpen(false)} title="Add Cut Plan">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">Style / Garment</label><input className="atelier-input" value={styleName} onChange={(e) => setStyleName(e.target.value)} placeholder="Polo T-Shirt" /></div>
            <div><label className="atelier-label">Buyer / Project</label><input className="atelier-input" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="ABC School" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">Fabric Spec / GSM</label><input className="atelier-input" value={fabricSpec} onChange={(e) => setFabricSpec(e.target.value)} /></div>
            <div><label className="atelier-label">Cutting Table</label><input className="atelier-input" value={tableName} onChange={(e) => setTableName(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="atelier-label">Layers</label><input type="number" className="atelier-input" value={layers} onChange={(e) => setLayers(e.target.value)} /></div>
            <div><label className="atelier-label">Planned Pcs</label><input type="number" className="atelier-input" value={plannedPcs} onChange={(e) => setPlannedPcs(e.target.value)} /></div>
            <div><label className="atelier-label">Sizes</label><input type="number" className="atelier-input" value={sizesCount} onChange={(e) => setSizesCount(e.target.value)} /></div>
          </div>
          <div><label className="atelier-label">Time Slot</label><input className="atelier-input" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} placeholder="09:00 – 12:30" /></div>
          <Button variant="primary" className="w-full" onClick={handleSave}>Schedule Cut Plan</Button>
        </div>
      </SheetModal>
    </div>
  );
};

/* ========================= 3. SEWING LINES ========================= */
export const SewingLinesPage: React.FC = () => {
  const { state, addSewingLine, updateSewingLine, deleteSewingLine } = useERP();
  const [open, setOpen] = useState(false);
  const [lineName, setLineName] = useState('');
  const [productType, setProductType] = useState('Tracksuits');
  const [currentPo, setCurrentPo] = useState('');
  const [operators, setOperators] = useState('22');
  const [outputPerHr, setOutputPerHr] = useState('110');
  const [targetPerHr, setTargetPerHr] = useState('125');
  const [dhuPct, setDhuPct] = useState('2.8');

  const lines = state.sewingLines || [];
  const totalOps = lines.reduce((s, l) => s + l.operators, 0);
  const avgEff = lines.length > 0
    ? (lines.reduce((s, l) => s + (l.targetPerHr > 0 ? (l.outputPerHr / l.targetPerHr) * 100 : 0), 0) / lines.length)
    : 0;
  const avgDhu = lines.length > 0 ? lines.reduce((s, l) => s + l.dhuPct, 0) / lines.length : 0;

  const handleSave = () => {
    if (!lineName.trim()) return;
    const out = Number(outputPerHr) || 0;
    const tgt = Number(targetPerHr) || 1;
    const dhu = Number(dhuPct) || 0;
    addSewingLine({
      lineName: lineName.trim(),
      productType,
      status: out === 0 ? 'Idle' : dhu > 4 || out < tgt * 0.75 ? 'Warning' : 'Running',
      currentPo: currentPo.trim() || 'Awaiting Cut Panels',
      operators: Number(operators) || 0,
      outputPerHr: out,
      targetPerHr: tgt,
      dhuPct: dhu,
      progressPct: Math.min(100, Math.round((out / tgt) * 75)),
    });
    setLineName('');
    setCurrentPo('');
    setOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sewing Lines"
        subtitle="Real-time production monitoring, Output/Hr vs Target, and DHU % tracking."
        actions={
          <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Sewing Line
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Active Lines" value={`${lines.filter((l) => l.status !== 'Idle').length}`} sublabel={`of ${lines.length} total`} tone="ochre" />
        <StatCard label="Operators" value={`${totalOps}`} sublabel="On floor" tone="navy" icon={<Users className="w-4 h-4" />} />
        <StatCard label="Line Efficiency" value={`${avgEff.toFixed(1)}%`} sublabel="Output ÷ Target" tone="sage" />
        <StatCard label="Avg DHU" value={`${avgDhu.toFixed(1)}%`} sublabel="Defects per 100 units" tone={avgDhu > 4 ? 'terracotta' : 'ochre'} icon={<AlertTriangle className="w-4 h-4" />} />
      </div>

      {lines.length === 0 ? (
        <Card className="py-10 text-center text-sm text-slate-subtle">No sewing lines configured yet. Click <strong>Add Sewing Line</strong> to monitor live line efficiency.</Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {lines.map((l) => {
            const eff = l.targetPerHr > 0 ? Math.round((l.outputPerHr / l.targetPerHr) * 100) : 0;
            return (
              <Card key={l.id} className={l.status === 'Warning' ? 'border-ochre-border bg-ochre-bg/20' : ''}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${l.status === 'Running' ? 'bg-sage-bg text-sage-text' : l.status === 'Warning' ? 'bg-ochre-bg text-ochre-text' : 'bg-linen text-slate-subtle'}`}>
                      {l.status === 'Warning' ? <AlertTriangle className="w-4 h-4" /> : l.status === 'Idle' ? <Clock className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-ink truncate">{l.lineName}</div>
                      <div className="text-[11px] text-slate-subtle">{l.productType} · {l.operators} ops</div>
                    </div>
                  </div>
                  <Badge tone={l.status === 'Running' ? 'sage' : l.status === 'Warning' ? 'ochre' : 'linen'}>{l.status}</Badge>
                </div>

                <div className="text-xs text-slate-muted mt-3 truncate">Current: <strong className="text-slate-ink">{l.currentPo}</strong></div>

                <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                  <div className="rounded-lg bg-canvas p-2">
                    <div className="text-slate-subtle text-[10px]">Output / Hr</div>
                    <div className="font-bold text-slate-ink tabular-nums">{l.outputPerHr} <span className="font-normal text-slate-subtle">/ {l.targetPerHr}</span></div>
                  </div>
                  <div className="rounded-lg bg-canvas p-2">
                    <div className="text-slate-subtle text-[10px]">DHU %</div>
                    <div className={`font-bold tabular-nums ${l.dhuPct > 4 ? 'text-terracotta-text' : 'text-slate-ink'}`}>{l.dhuPct}%</div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-subtle">Efficiency</span>
                    <span className="font-bold text-slate-ink tabular-nums">{eff}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-linen overflow-hidden">
                    <div
                      className={`h-full rounded-full ${l.status === 'Warning' ? 'bg-[#F59E0B]' : l.status === 'Idle' ? 'bg-slate-subtle/40' : 'bg-[#16A34A]'}`}
                      style={{ width: `${Math.min(100, eff)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-border-warm">
                  <select
                    className="text-[11px] bg-transparent font-medium text-slate-muted outline-none"
                    value={l.status}
                    onChange={(e) => updateSewingLine(l.id, { status: e.target.value as SewingLineRecord['status'] })}
                  >
                    <option value="Running">Running</option>
                    <option value="Warning">Warning</option>
                    <option value="Idle">Idle</option>
                  </select>
                  <button type="button" onClick={() => deleteSewingLine(l.id)} className="text-slate-subtle hover:text-terracotta-text">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <SheetModal open={open} onClose={() => setOpen(false)} title="Add Sewing Line">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">Line Name</label><input className="atelier-input" value={lineName} onChange={(e) => setLineName(e.target.value)} placeholder="Line 1 - Tracksuits" /></div>
            <div><label className="atelier-label">Product Type</label><input className="atelier-input" value={productType} onChange={(e) => setProductType(e.target.value)} /></div>
          </div>
          <div><label className="atelier-label">Current PO / Order</label><input className="atelier-input" value={currentPo} onChange={(e) => setCurrentPo(e.target.value)} placeholder="PRJ-2026-0001" /></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className="atelier-label">Operators</label><input type="number" className="atelier-input" value={operators} onChange={(e) => setOperators(e.target.value)} /></div>
            <div><label className="atelier-label">Output/Hr</label><input type="number" className="atelier-input" value={outputPerHr} onChange={(e) => setOutputPerHr(e.target.value)} /></div>
            <div><label className="atelier-label">Target/Hr</label><input type="number" className="atelier-input" value={targetPerHr} onChange={(e) => setTargetPerHr(e.target.value)} /></div>
            <div><label className="atelier-label">DHU %</label><input type="number" step="0.1" className="atelier-input" value={dhuPct} onChange={(e) => setDhuPct(e.target.value)} /></div>
          </div>
          <Button variant="primary" className="w-full" onClick={handleSave}>Save Line</Button>
        </div>
      </SheetModal>
    </div>
  );
};

/* ========================= 4. QUALITY (AQL) ========================= */
export const QualityAqlPage: React.FC = () => {
  const { state, addAqlInspection, deleteAqlInspection, pushToast } = useERP();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [poNumber, setPoNumber] = useState(state.projects[0]?.code || 'PRJ-2026-0001');
  const [buyerName, setBuyerName] = useState('');
  const [styleName, setStyleName] = useState('');
  const [lotSize, setLotSize] = useState('1000');
  const [sampleSize, setSampleSize] = useState('80');
  const [defectsCount, setDefectsCount] = useState('2');
  const [aqlLevel, setAqlLevel] = useState<AqlInspectionRecord['aqlLevel']>('2.5');
  const [result, setResult] = useState<AqlInspectionRecord['result']>('Pass');

  const records = state.aqlInspections || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(
      (r) => !q || `${r.inspectionNo} ${r.poNumber} ${r.buyerName} ${r.styleName} ${r.result}`.toLowerCase().includes(q)
    );
  }, [records, search]);

  const passCount = records.filter((r) => r.result === 'Pass').length;
  const failCount = records.filter((r) => r.result === 'Fail').length;
  const passRate = records.length > 0 ? ((passCount / records.length) * 100).toFixed(1) : '0.0';
  const avgDhu = records.length > 0 ? (records.reduce((s, r) => s + r.dhuPct, 0) / records.length).toFixed(1) : '0.0';

  const handleSave = () => {
    const sample = Number(sampleSize) || 1;
    const defects = Number(defectsCount) || 0;
    const dhuPct = Math.round((defects / sample) * 1000) / 10;
    addAqlInspection({
      inspectionNo: `AQL-${new Date().getFullYear()}-${String(records.length + 1).padStart(4, '0')}`,
      date: todayISO(),
      poNumber: poNumber.trim() || '—',
      buyerName: buyerName.trim() || 'Buyer',
      styleName: styleName.trim() || 'Garment Lot',
      lotSize: Number(lotSize) || 0,
      sampleSize: sample,
      defectsCount: defects,
      dhuPct,
      aqlLevel,
      result,
    });
    setStyleName('');
    setBuyerName('');
    setOpen(false);
  };

  const exportCsv = () => {
    downloadCsvFile(
      'aql-quality-inspections.csv',
      ['Inspection #', 'PO Number', 'Buyer', 'Style', 'Lot Size', 'Sample', 'Defects', 'DHU %', 'AQL Level', 'Result', 'Date'],
      filtered.map((r) => [r.inspectionNo, r.poNumber, r.buyerName, r.styleName, r.lotSize, r.sampleSize, r.defectsCount, `${r.dhuPct}%`, r.aqlLevel, r.result, r.date])
    );
    pushToast({ title: 'Exported AQL Quality Report CSV', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quality (AQL)"
        subtitle="Acceptance Quality Level inspections, lot pass rates, and defect (DHU %) tracking."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}><Download className="w-3.5 h-3.5" /> Export Report</Button>
            <Button variant="primary" size="sm" onClick={() => setOpen(true)}><Plus className="w-3.5 h-3.5" /> Log AQL Check</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Inspections Logged" value={`${records.length}`} sublabel="Total lots checked" tone="ochre" icon={<ShieldCheck className="w-4 h-4" />} />
        <StatCard label="Pass Rate" value={`${passRate}%`} sublabel={`${passCount} passed`} tone="sage" icon={<CheckCircle2 className="w-4 h-4" />} />
        <StatCard label="Failed" value={`${failCount}`} sublabel="Rework / hold" tone={failCount > 0 ? 'terracotta' : 'default'} icon={<XCircle className="w-4 h-4" />} />
        <StatCard label="Avg DHU" value={`${avgDhu}%`} sublabel="Defect percentage" tone="ochre" icon={<AlertTriangle className="w-4 h-4" />} />
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="p-3.5 border-b border-border-warm flex flex-wrap items-center justify-between gap-3">
          <input className="atelier-input max-w-xs min-h-[38px]" placeholder="Search inspection, PO, buyer, style…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <span className="text-xs text-slate-subtle">{filtered.length} records</span>
        </div>
        <div className="touch-scroll-x">
          <table className="w-full text-sm">
            <thead className="bg-canvas border-b border-border-warm text-[11px] uppercase tracking-wide text-slate-subtle">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Inspection #</th>
                <th className="text-left px-4 py-3 font-semibold">PO Number</th>
                <th className="text-left px-4 py-3 font-semibold">Buyer</th>
                <th className="text-left px-4 py-3 font-semibold">Style</th>
                <th className="text-right px-3 py-3 font-semibold">Lot Size</th>
                <th className="text-right px-3 py-3 font-semibold">Sample</th>
                <th className="text-right px-3 py-3 font-semibold">Defects</th>
                <th className="text-center px-3 py-3 font-semibold">AQL</th>
                <th className="text-center px-3 py-3 font-semibold">Result</th>
                <th className="text-left px-4 py-3 font-semibold">Date</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm tabular-nums">
              {filtered.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-10 text-center text-slate-subtle">No AQL inspections logged yet. Click <strong>Log AQL Check</strong> to inspect a batch.</td></tr>
              ) : filtered.map((r) => (
                <tr key={r.id} className="hover:bg-canvas/60">
                  <td className="px-4 py-3 font-semibold text-slate-ink whitespace-nowrap">{r.inspectionNo}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.poNumber}</td>
                  <td className="px-4 py-3">{r.buyerName}</td>
                  <td className="px-4 py-3">{r.styleName}</td>
                  <td className="px-3 py-3 text-right">{r.lotSize.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-3 text-right">{r.sampleSize.toLocaleString('en-IN')}</td>
                  <td className={`px-3 py-3 text-right font-semibold ${r.dhuPct > Number(r.aqlLevel) ? 'text-terracotta-text' : 'text-slate-ink'}`}>
                    {r.defectsCount} ({r.dhuPct}%)
                  </td>
                  <td className="px-3 py-3 text-center">{r.aqlLevel}</td>
                  <td className="px-3 py-3 text-center">
                    <Badge tone={r.result === 'Pass' ? 'sage' : r.result === 'Fail' ? 'terracotta' : 'ochre'}>{r.result}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-muted">{formatDateShort(r.date)}</td>
                  <td className="px-3 py-3 text-right">
                    <button type="button" onClick={() => deleteAqlInspection(r.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <SheetModal open={open} onClose={() => setOpen(false)} title="Log AQL Quality Inspection">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="atelier-label">PO Number</label><input className="atelier-input" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} /></div>
            <div><label className="atelier-label">Buyer</label><input className="atelier-input" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Buyer / Client" /></div>
          </div>
          <div><label className="atelier-label">Style Name</label><input className="atelier-input" value={styleName} onChange={(e) => setStyleName(e.target.value)} placeholder="e.g. Tracksuit Set Navy" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="atelier-label">Lot Size</label><input type="number" className="atelier-input" value={lotSize} onChange={(e) => setLotSize(e.target.value)} /></div>
            <div><label className="atelier-label">Sample Size</label><input type="number" className="atelier-input" value={sampleSize} onChange={(e) => setSampleSize(e.target.value)} /></div>
            <div><label className="atelier-label">Defects Found</label><input type="number" className="atelier-input" value={defectsCount} onChange={(e) => setDefectsCount(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">AQL Level</label>
              <select className="atelier-input" value={aqlLevel} onChange={(e) => setAqlLevel(e.target.value as AqlInspectionRecord['aqlLevel'])}>
                <option value="1.5">1.5 (Strict)</option>
                <option value="2.5">2.5 (Standard)</option>
                <option value="4.0">4.0 (Relaxed)</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Result</label>
              <select className="atelier-input" value={result} onChange={(e) => setResult(e.target.value as AqlInspectionRecord['result'])}>
                <option value="Pass">Pass</option>
                <option value="Fail">Fail</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
          <Button variant="primary" className="w-full" onClick={handleSave}>Save AQL Inspection</Button>
        </div>
      </SheetModal>
    </div>
  );
};
