import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Plus, Trash2, Wrench, Truck, ArrowRightLeft } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { formatDateShort, formatINR, nowTimeHHMM, todayISO } from '@/lib/format';
import type { DispatchRecord, MachineRecord, ManufacturingStageName, SampleRecord, UnitType } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal, StatCard, UnderlineTabs } from '@/components/ui/Atelier';

export const OperationsPage: React.FC = () => {
  const {
    state,
    addSample,
    updateSampleStatus,
    deleteSample,
    addPurchaseOrder,
    convertPoToBill,
    deletePurchaseOrder,
    addRack,
    updateRackUsed,
    deleteRack,
    addPieceRateLog,
    addHandover,
    acceptHandover,
    deleteHandover,
    addDispatch,
    updateDispatchStatus,
    deleteDispatch,
    addMachine,
    updateMachineStatus,
    deleteMachine,
  } = useERP();

  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ['sampling', 'po', 'racks', 'terminal', 'handovers', 'dispatch', 'machines'];
  const tabParam = searchParams.get('tab');
  const [tab, setTabState] = useState(tabParam && validTabs.includes(tabParam) ? tabParam : 'sampling');

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam) && tabParam !== tab) {
      setTabState(tabParam);
    }
  }, [tabParam]);

  const setTab = (next: string) => {
    setTabState(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  // Sampling form (2-type Government / Tender workflow: Pitch Sample + PO-Specific Logo Sample)
  const [smpOpen, setSmpOpen] = useState(false);
  const [smpType, setSmpType] = useState<NonNullable<SampleRecord['sampleType']>>('Pitch Sample (Before PO)');
  const [smpStyle, setSmpStyle] = useState('');
  const [smpBuyer, setSmpBuyer] = useState('');
  const [smpStage, setSmpStage] = useState<SampleRecord['stage']>('Proto');
  const [smpLogo, setSmpLogo] = useState('');
  const [smpSizes, setSmpSizes] = useState('');
  const [smpQty, setSmpQty] = useState('4');
  const [smpDue, setSmpDue] = useState(todayISO());
  const [smpCourier, setSmpCourier] = useState('');

  // PO form
  const [poOpen, setPoOpen] = useState(false);
  const [poVendor, setPoVendor] = useState('');
  const [poItem, setPoItem] = useState('');
  const [poQty, setPoQty] = useState('');
  const [poUnit, setPoUnit] = useState<UnitType>('meters');
  const [poRate, setPoRate] = useState('');
  const [poFreight, setPoFreight] = useState('');

  // Rack form
  const [rkOpen, setRkOpen] = useState(false);
  const [rkZone, setRkZone] = useState('Zone A');
  const [rkCode, setRkCode] = useState('');
  const [rkCap, setRkCap] = useState('50');

  // Operator terminal state
  const [opWorkerId, setOpWorkerId] = useState(state.employees[0]?.id || '');
  const [opProjectId, setOpProjectId] = useState(state.projects[0]?.id || '');
  const [opName, setOpName] = useState('Stitching');
  const [opQty, setOpQty] = useState('');
  const [opTarget, setOpTarget] = useState('100');
  const [opRate, setOpRate] = useState('');

  // Handover form
  const [hoOpen, setHoOpen] = useState(false);
  const [hoProject, setHoProject] = useState(state.projects[0]?.code || 'PRJ-2026-0001');
  const [hoFrom, setHoFrom] = useState<ManufacturingStageName>('Cutting');
  const [hoTo, setHoTo] = useState<ManufacturingStageName>('Stitching');
  const [hoQty, setHoQty] = useState('');
  const [hoBy, setHoBy] = useState('');
  const [hoRecv, setHoRecv] = useState('');

  // Dispatch form
  const [dsOpen, setDsOpen] = useState(false);
  const [dsProject, setDsProject] = useState(state.projects[0]?.code || 'PRJ-2026-0001');
  const [dsBuyer, setDsBuyer] = useState('');
  const [dsCartons, setDsCartons] = useState('');
  const [dsUnits, setDsUnits] = useState('');
  const [dsTransporter, setDsTransporter] = useState('');
  const [dsLr, setDsLr] = useState('');

  // Machine form
  const [mcOpen, setMcOpen] = useState(false);
  const [mcCode, setMcCode] = useState('');
  const [mcName, setMcName] = useState('');
  const [mcType, setMcType] = useState<MachineRecord['type']>('Sewing');

  const samples = state.samples || [];
  const pos = state.purchaseOrders || [];
  const racks = state.racks || [];
  const handovers = state.handovers || [];
  const dispatches = state.dispatches || [];
  const machines = state.machines || [];

  const pendingHandovers = handovers.filter((h) => h.status === 'Pending').length;
  const effPct = Number(opTarget) > 0 ? Math.min(150, Math.round(((Number(opQty) || 0) / Number(opTarget)) * 100)) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shop-Floor Operations Hub"
        subtitle="Sampling & Buyer Approvals, Purchase Orders, Cutting Racks, Operator Scan Terminal, Department Handovers, Dispatch & Machines."
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'sampling', label: 'Sampling & Approvals', count: samples.length },
          { id: 'po', label: 'Purchase Orders', count: pos.length },
          { id: 'racks', label: 'Racks & Bundles', count: racks.length },
          { id: 'terminal', label: 'Operator Terminal' },
          { id: 'handovers', label: 'Handovers', count: pendingHandovers },
          { id: 'dispatch', label: 'Dispatch', count: dispatches.length },
          { id: 'machines', label: 'Machines', count: machines.length },
        ]}
      />

      {/* 1. SAMPLING & BUYER APPROVALS */}
      {tab === 'sampling' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Track Proto, Fit, Salesman, Size Set, PP &amp; TOP samples before locking bulk cutting.</p>
            <Button variant="primary" size="sm" onClick={() => setSmpOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> New Sample
            </Button>
          </div>
          {samples.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No samples yet. Click <strong>New Sample</strong> to track your first buyer sample round.</Card>
          ) : (
            <div className="space-y-2.5">
              {samples.map((s) => (
                <Card key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-navy">{s.sampleCode}</span>
                      <Badge tone={s.sampleType?.includes('PO-Specific') ? 'brass' : 'linen'}>
                        {s.sampleType || 'Pitch Sample (Before PO)'}
                      </Badge>
                      <Badge tone="navy">{s.stage}</Badge>
                      <Badge tone={s.status === 'Approved' ? 'sage' : s.status === 'Rejected' ? 'terracotta' : 'ochre'}>{s.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-muted mt-1">
                      {s.styleName} • Buyer: <strong>{s.buyerName}</strong> • {s.qty} pcs • Due {formatDateShort(s.dueDate)}
                      {s.logoSpec ? ` • Logo: ${s.logoSpec}` : ''}
                      {s.sizeSetNotes ? ` • Sizes: ${s.sizeSetNotes}` : ''}
                      {s.courier ? ` • ${s.courier} ${s.trackingNo || ''}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      className="atelier-input w-auto min-h-[36px] text-xs py-1"
                      value={s.status}
                      onChange={(e) => updateSampleStatus(s.id, e.target.value as SampleRecord['status'])}
                    >
                      <option value="Awaiting Buyer">Awaiting Buyer</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Resubmitted">Resubmitted</option>
                    </select>
                    <button type="button" onClick={() => deleteSample(s.id)} className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. PURCHASE ORDERS */}
      {tab === 'po' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Create supplier POs with freight cost and convert to Bills in 1 click (auto-folds landed freight).</p>
            <Button variant="primary" size="sm" onClick={() => setPoOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> New PO
            </Button>
          </div>
          {pos.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No purchase orders yet.</Card>
          ) : (
            <div className="space-y-2.5">
              {pos.map((po) => {
                const total = po.qty * po.rate + po.freightCost;
                return (
                  <Card key={po.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-navy">{po.poNo}</span>
                        <Badge tone={po.status === 'Converted to Bill' ? 'sage' : 'navy'}>{po.status}</Badge>
                      </div>
                      <div className="text-xs text-slate-muted mt-1">
                        {po.vendorName} • {po.itemName} • {po.qty} {po.unit} @ ₹{po.rate} + Freight ₹{po.freightCost} = <strong>{formatINR(total, 0)}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Purchase Order ${po.poNo}\nVendor: ${po.vendorName}\nItem: ${po.itemName}\nQty: ${po.qty} ${po.unit} @ ₹${po.rate}\nFreight: ₹${po.freightCost}\nTotal: ₹${Math.round(total).toLocaleString('en-IN')}\n\nPlease confirm dispatch schedule.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-sage-bg text-sage-text border border-sage-text/15 hover:opacity-90"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp PO
                      </a>
                      {po.status === 'Open' && (
                        <Button variant="brass" size="sm" onClick={() => convertPoToBill(po.id)}>Convert → Bill</Button>
                      )}
                      <button type="button" onClick={() => deletePurchaseOrder(po.id)} className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. RACKS & BUNDLES */}
      {tab === 'racks' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Visualize bundle storage occupancy across cutting-room zones and racks.</p>
            <Button variant="primary" size="sm" onClick={() => setRkOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Rack
            </Button>
          </div>
          {racks.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No cutting racks configured yet.</Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {racks.map((r) => {
                const pct = r.capacityBundles > 0 ? Math.min(100, Math.round((r.usedBundles / r.capacityBundles) * 100)) : 0;
                return (
                  <Card key={r.id} className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[11px] font-semibold text-brass-dark uppercase">{r.zone}</div>
                        <h3 className="text-lg font-bold text-navy">{r.rackCode}</h3>
                      </div>
                      <button type="button" onClick={() => deleteRack(r.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="h-2.5 rounded-full bg-linen overflow-hidden">
                      <div className={`h-full rounded-full ${pct >= 90 ? 'bg-terracotta-text' : 'bg-navy'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="tabular-nums text-slate-muted">{r.usedBundles} / {r.capacityBundles} bundles ({pct}%)</span>
                      <input
                        type="number"
                        className="atelier-input w-20 min-h-[32px] text-xs px-2 tabular-nums"
                        value={r.usedBundles === 0 ? '' : r.usedBundles}
                        placeholder="0"
                        onChange={(e) => updateRackUsed(r.id, e.target.value === '' ? 0 : Number(e.target.value))}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. OPERATOR TERMINAL */}
      {tab === 'terminal' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 space-y-3">
            <h2 className="text-base font-bold text-navy">Operator Piece-Rate Output Terminal</h2>
            <p className="text-xs text-slate-muted">3-step floor entry: select Worker → Project → Operation → Qty. Final-operation output counts once (zero double-count).</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="atelier-label">1. Worker / Tailor</label>
                <select className="atelier-input" value={opWorkerId} onChange={(e) => setOpWorkerId(e.target.value)}>
                  <option value="">Select worker…</option>
                  {state.employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="atelier-label">2. Project</label>
                <select className="atelier-input" value={opProjectId} onChange={(e) => setOpProjectId(e.target.value)}>
                  <option value="">Select project…</option>
                  {state.projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="atelier-label">3. Operation</label>
                <select className="atelier-input" value={opName} onChange={(e) => setOpName(e.target.value)}>
                  {['Cutting', 'Stitching', 'Embroidery', 'Finishing', 'Press & Packing'].map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="atelier-label">Rate (₹ / piece)</label>
                <input type="number" placeholder="0" className="atelier-input tabular-nums" value={opRate} onChange={(e) => setOpRate(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">Pieces Completed</label>
                <input type="number" placeholder="0" className="atelier-input tabular-nums" value={opQty} onChange={(e) => setOpQty(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">Daily Target (for Efficiency %)</label>
                <input type="number" placeholder="100" className="atelier-input tabular-nums" value={opTarget} onChange={(e) => setOpTarget(e.target.value)} />
              </div>
            </div>
            <Button
              variant="primary"
              className="w-full"
              onClick={() => {
                const qtyNum = Number(opQty) || 0;
                const rateNum = Number(opRate) || 0;
                if (!opWorkerId || !opProjectId || qtyNum <= 0) return;
                const prj = state.projects.find((p) => p.id === opProjectId);
                addPieceRateLog({
                  date: todayISO(),
                  time: nowTimeHHMM(),
                  employeeId: opWorkerId,
                  projectId: opProjectId,
                  projectProductId: prj?.products[0]?.id || '',
                  operation: opName,
                  qty: qtyNum,
                  rate: rateNum,
                  paidAmount: 0,
                });
                setOpQty('');
              }}
            >
              Log Output &amp; Post Piece-Rate Wage
            </Button>
          </Card>

          <div className="space-y-3">
            <StatCard label="Live Session Pieces" value={`${Number(opQty) || 0}`} sublabel={`${opName} output`} tone="navy" />
            <StatCard label="Calculated Wage" value={formatINR((Number(opQty) || 0) * (Number(opRate) || 0), 0)} sublabel="Auto-posts to Project P&L" tone="sage" />
            <StatCard label="Line Efficiency" value={`${effPct}%`} sublabel={`vs target of ${Number(opTarget) || 0} pcs`} tone={effPct >= 80 ? 'sage' : 'ochre'} />
          </div>
        </div>
      )}

      {/* 5. DEPARTMENT HANDOVERS */}
      {tab === 'handovers' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Sign off bundles moving between Cutting → Embroidery → Stitching → Finishing → Packing.</p>
            <Button variant="primary" size="sm" onClick={() => setHoOpen(true)}>
              <ArrowRightLeft className="w-3.5 h-3.5" /> New Handover
            </Button>
          </div>
          {handovers.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No pending handovers.</Card>
          ) : (
            <div className="space-y-2.5">
              {handovers.map((h) => (
                <Card key={h.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-navy">{h.projectCode}</span>
                      <Badge tone="navy">{h.fromStage} → {h.toStage}</Badge>
                      <Badge tone={h.status === 'Accepted' ? 'sage' : 'ochre'}>{h.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-muted mt-1">{h.qty} pcs • From: {h.handedBy} → To: {h.receivedBy} • {formatDateShort(h.date)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {h.status === 'Pending' && (
                      <Button variant="primary" size="sm" onClick={() => acceptHandover(h.id)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Sign Off
                      </Button>
                    )}
                    <button type="button" onClick={() => deleteHandover(h.id)} className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. DISPATCH & DELIVERY */}
      {tab === 'dispatch' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Track packed cartons, transporter LR/tracking #, and delivery status.</p>
            <Button variant="primary" size="sm" onClick={() => setDsOpen(true)}>
              <Truck className="w-3.5 h-3.5" /> Log Dispatch
            </Button>
          </div>
          {dispatches.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No dispatches logged yet.</Card>
          ) : (
            <div className="space-y-2.5">
              {dispatches.map((d) => (
                <Card key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-navy">{d.projectCode}</span>
                      <Badge tone={d.status === 'Delivered' ? 'sage' : d.status === 'Held' ? 'terracotta' : 'navy'}>{d.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-muted mt-1">{d.buyerName} • {d.cartons} cartons ({d.unitsShipped} pcs) • {d.transporter} • LR: {d.lrTrackingNo || '—'}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select className="atelier-input w-auto min-h-[36px] text-xs py-1" value={d.status} onChange={(e) => updateDispatchStatus(d.id, e.target.value as DispatchRecord['status'])}>
                      <option value="Ready">Ready</option>
                      <option value="Dispatched">Dispatched</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Held">Held</option>
                    </select>
                    <button type="button" onClick={() => deleteDispatch(d.id)} className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. MACHINE MAINTENANCE */}
      {tab === 'machines' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Track sewing, overlock, flatlock, embroidery, and cutting machine servicing &amp; repair costs.</p>
            <Button variant="primary" size="sm" onClick={() => setMcOpen(true)}>
              <Wrench className="w-3.5 h-3.5" /> Add Machine
            </Button>
          </div>
          {machines.length === 0 ? (
            <Card className="text-center py-8 text-sm text-slate-muted">No machines added yet.</Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {machines.map((m) => (
                <Card key={m.id} className="space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[11px] font-semibold text-brass-dark">{m.machineCode} • {m.type}</span>
                      <h3 className="text-base font-bold text-navy">{m.name}</h3>
                    </div>
                    <Badge tone={m.status === 'Running' ? 'sage' : m.status === 'Breakdown' ? 'terracotta' : 'ochre'}>{m.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-muted">Last service: {formatDateShort(m.lastServiceDate)} • Total repairs: {formatINR(m.repairCostTotal, 0)}</div>
                  <div className="flex items-center justify-between pt-2 border-t border-border-warm">
                    <select className="atelier-input w-auto min-h-[34px] text-xs py-1" value={m.status} onChange={(e) => updateMachineStatus(m.id, e.target.value as MachineRecord['status'])}>
                      <option value="Running">Running</option>
                      <option value="Maintenance Due">Maintenance Due</option>
                      <option value="Breakdown">Breakdown</option>
                    </select>
                    <button type="button" onClick={() => deleteMachine(m.id)} className="p-1.5 text-slate-subtle hover:text-terracotta-text">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      <SheetModal open={smpOpen} onClose={() => setSmpOpen(false)} title="New Buyer / Gov. Sample" subtitle="Track both Pitch Samples (before PO) and PO-Specific Logo Samples (must be approved before bulk work).">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Sampling Type</label>
            <select className="atelier-input" value={smpType} onChange={(e) => setSmpType(e.target.value as NonNullable<SampleRecord['sampleType']>)}>
              <option value="Pitch Sample (Before PO)">Pitch Sample (Before PO)</option>
              <option value="PO-Specific Sample (Logo / Tender)">PO-Specific Sample (Logo / Tender)</option>
            </select>
          </div>
          <input className="atelier-input" placeholder="Style name (e.g. NCC Cap v1)" value={smpStyle} onChange={(e) => setSmpStyle(e.target.value)} />
          <input className="atelier-input" placeholder="Buyer / Gov. Department name" value={smpBuyer} onChange={(e) => setSmpBuyer(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <select className="atelier-input" value={smpStage} onChange={(e) => setSmpStage(e.target.value as SampleRecord['stage'])}>
              {['Proto', 'Fit', 'Salesman', 'Size Set', 'PP', 'TOP'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input type="number" className="atelier-input" placeholder="Qty" value={smpQty} onChange={(e) => setSmpQty(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className="atelier-input" placeholder="Logo / Tender spec (optional)" value={smpLogo} onChange={(e) => setSmpLogo(e.target.value)} />
            <input className="atelier-input" placeholder="Size set (e.g. S, M, L, XL)" value={smpSizes} onChange={(e) => setSmpSizes(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" className="atelier-input" value={smpDue} onChange={(e) => setSmpDue(e.target.value)} />
            <input className="atelier-input" placeholder="Courier / tracking #" value={smpCourier} onChange={(e) => setSmpCourier(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={() => {
            if (!smpStyle.trim()) return;
            addSample({
              sampleCode: `SMP-${String(samples.length + 1).padStart(3, '0')}`,
              sampleType: smpType,
              styleName: smpStyle.trim(),
              buyerName: smpBuyer.trim() || 'Buyer',
              stage: smpStage,
              logoSpec: smpLogo.trim() || undefined,
              sizeSetNotes: smpSizes.trim() || undefined,
              qty: Number(smpQty) || 1,
              dueDate: smpDue,
              courier: smpCourier.trim(),
              status: 'Awaiting Buyer',
            });
            setSmpOpen(false);
            setSmpStyle('');
            setSmpBuyer('');
            setSmpLogo('');
            setSmpSizes('');
            setSmpCourier('');
          }}>Save Sample</Button>
        </div>
      </SheetModal>

      <SheetModal open={poOpen} onClose={() => setPoOpen(false)} title="New Purchase Order">
        <div className="space-y-3">
          <input className="atelier-input" placeholder="Supplier / Vendor Name" value={poVendor} onChange={(e) => setPoVendor(e.target.value)} />
          <input className="atelier-input" placeholder="Material / Cloth Name" value={poItem} onChange={(e) => setPoItem(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" className="atelier-input" placeholder="Qty" value={poQty} onChange={(e) => setPoQty(e.target.value)} />
            <select className="atelier-input" value={poUnit} onChange={(e) => setPoUnit(e.target.value as UnitType)}>
              {['meters', 'kg', 'pcs', 'boxes', 'cones', 'rolls'].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" className="atelier-input" placeholder="Rate ₹ / unit" value={poRate} onChange={(e) => setPoRate(e.target.value)} />
            <input type="number" className="atelier-input" placeholder="Freight Cost ₹" value={poFreight} onChange={(e) => setPoFreight(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={() => {
            if (!poItem.trim()) return;
            addPurchaseOrder({
              poNo: `PO-${String(pos.length + 1).padStart(4, '0')}`,
              date: todayISO(),
              vendorName: poVendor.trim() || 'Supplier',
              itemName: poItem.trim(),
              qty: Number(poQty) || 0,
              unit: poUnit,
              rate: Number(poRate) || 0,
              freightCost: Number(poFreight) || 0,
              status: 'Open',
            });
            setPoOpen(false);
            setPoVendor('');
            setPoItem('');
            setPoQty('');
            setPoRate('');
            setPoFreight('');
          }}>Create Purchase Order</Button>
        </div>
      </SheetModal>

      <SheetModal open={rkOpen} onClose={() => setRkOpen(false)} title="Add Cutting Rack">
        <div className="space-y-3">
          <input className="atelier-input" placeholder="Zone (e.g. Zone A)" value={rkZone} onChange={(e) => setRkZone(e.target.value)} />
          <input className="atelier-input" placeholder="Rack Code (e.g. A-01)" value={rkCode} onChange={(e) => setRkCode(e.target.value)} />
          <input type="number" className="atelier-input" placeholder="Max Bundles Capacity" value={rkCap} onChange={(e) => setRkCap(e.target.value)} />
          <Button variant="primary" className="w-full" onClick={() => {
            if (!rkCode.trim()) return;
            addRack({ zone: rkZone, rackCode: rkCode.trim(), capacityBundles: Number(rkCap) || 50, usedBundles: 0 });
            setRkOpen(false);
            setRkCode('');
          }}>Add Rack</Button>
        </div>
      </SheetModal>

      <SheetModal open={hoOpen} onClose={() => setHoOpen(false)} title="Log Department Handover">
        <div className="space-y-3">
          <input className="atelier-input" placeholder="Project Code" value={hoProject} onChange={(e) => setHoProject(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <select className="atelier-input" value={hoFrom} onChange={(e) => setHoFrom(e.target.value as ManufacturingStageName)}>
              {['Cutting', 'Arranging & Patterns', 'Embroidery', 'Stitching', 'Finishing', 'Packaging'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="atelier-input" value={hoTo} onChange={(e) => setHoTo(e.target.value as ManufacturingStageName)}>
              {['Arranging & Patterns', 'Embroidery', 'Stitching', 'Finishing', 'Packaging'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <input type="number" className="atelier-input" placeholder="Qty (pcs)" value={hoQty} onChange={(e) => setHoQty(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input className="atelier-input" placeholder="Handed by" value={hoBy} onChange={(e) => setHoBy(e.target.value)} />
            <input className="atelier-input" placeholder="Received by" value={hoRecv} onChange={(e) => setHoRecv(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={() => {
            addHandover({
              date: todayISO(),
              projectCode: hoProject,
              fromStage: hoFrom,
              toStage: hoTo,
              qty: Number(hoQty) || 0,
              handedBy: hoBy || 'Floor',
              receivedBy: hoRecv || 'Next Dept',
              status: 'Pending',
            });
            setHoOpen(false);
            setHoQty('');
          }}>Save Handover</Button>
        </div>
      </SheetModal>

      <SheetModal open={dsOpen} onClose={() => setDsOpen(false)} title="Log Dispatch & Delivery">
        <div className="space-y-3">
          <input className="atelier-input" placeholder="Project Code" value={dsProject} onChange={(e) => setDsProject(e.target.value)} />
          <input className="atelier-input" placeholder="Buyer Name" value={dsBuyer} onChange={(e) => setDsBuyer(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" className="atelier-input" placeholder="Cartons" value={dsCartons} onChange={(e) => setDsCartons(e.target.value)} />
            <input type="number" className="atelier-input" placeholder="Units Shipped" value={dsUnits} onChange={(e) => setDsUnits(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className="atelier-input" placeholder="Transporter" value={dsTransporter} onChange={(e) => setDsTransporter(e.target.value)} />
            <input className="atelier-input" placeholder="LR / Tracking #" value={dsLr} onChange={(e) => setDsLr(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={() => {
            addDispatch({
              date: todayISO(),
              projectCode: dsProject,
              buyerName: dsBuyer || 'Buyer',
              cartons: Number(dsCartons) || 0,
              unitsShipped: Number(dsUnits) || 0,
              transporter: dsTransporter || 'Transport',
              lrTrackingNo: dsLr,
              status: 'Dispatched',
            });
            setDsOpen(false);
            setDsBuyer('');
            setDsCartons('');
            setDsUnits('');
            setDsLr('');
          }}>Save Dispatch</Button>
        </div>
      </SheetModal>

      <SheetModal open={mcOpen} onClose={() => setMcOpen(false)} title="Add Machine">
        <div className="space-y-3">
          <input className="atelier-input" placeholder="Machine Code (e.g. M-01)" value={mcCode} onChange={(e) => setMcCode(e.target.value)} />
          <input className="atelier-input" placeholder="Name (e.g. Juki Single Needle)" value={mcName} onChange={(e) => setMcName(e.target.value)} />
          <select className="atelier-input" value={mcType} onChange={(e) => setMcType(e.target.value as MachineRecord['type'])}>
            {['Sewing', 'Overlock', 'Flatlock', 'Embroidery', 'Cutting', 'Iron / Press'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <Button variant="primary" className="w-full" onClick={() => {
            if (!mcName.trim()) return;
            addMachine({
              machineCode: mcCode.trim() || `M-${machines.length + 1}`,
              name: mcName.trim(),
              type: mcType,
              status: 'Running',
              lastServiceDate: todayISO(),
              repairCostTotal: 0,
            });
            setMcOpen(false);
            setMcCode('');
            setMcName('');
          }}>Add Machine</Button>
        </div>
      </SheetModal>
    </div>
  );
};
