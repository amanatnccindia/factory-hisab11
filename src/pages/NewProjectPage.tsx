import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  getItemRemainingStock,
  getPlannedStandardUnitCost,
  sumSizeGrid,
} from '@/lib/calculations';
import { formatINR, formatQty, generateId, todayISO, nowTimeHHMM } from '@/lib/format';
import type { GstMode, ProjectStatus, SizeGrid } from '@/types/erp';
import {
  Button,
  Card,
  PageHeader,
  SheetModal,
} from '@/components/ui/Atelier';

interface DraftLine {
  id: string;
  productId: string;
  colorVariant: string;
  sizes: SizeGrid;
  saleRate: number;
  rateIncludesGst: boolean;
  gstRatePct: number;
  expandedBom: boolean;
}

const EMPTY_SIZES: SizeGrid = { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0, Custom: 0 };

export const NewProjectPage: React.FC = () => {
  const { state, addProject, addClient, getNextProjectCode, pushToast } = useERP();
  const navigate = useNavigate();

  const [code, setCode] = useState(getNextProjectCode());
  const [clientId, setClientId] = useState(state.clients[0]?.id || '');
  const [salespersonId, setSalespersonId] = useState(
    state.clients[0]?.defaultSalespersonId || state.salespersons[0]?.id || ''
  );
  const [date, setDate] = useState(todayISO());
  const [deliveryDate, setDeliveryDate] = useState('2027-01-25');
  const [status, setStatus] = useState<ProjectStatus>('Confirmed');
  const [gstMode, setGstMode] = useState<GstMode>('CGST+SGST');
  const [notes, setNotes] = useState('');

  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: generateId('dl'),
      productId: state.products[0]?.id || '',
      colorVariant: 'Heritage Navy',
      sizes: { XS: 0, S: 30, M: 70, L: 80, XL: 40, XXL: 20, Custom: 0 },
      saleRate: state.products[0]?.defaultSaleRate || 785,
      rateIncludesGst: false,
      gstRatePct: state.settings.defaultGstRate,
      expandedBom: false,
    },
  ]);

  // Quick Add Client modal
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientState, setNewClientState] = useState('Delhi');
  const [newClientPhone, setNewClientPhone] = useState('');

  const selectedClient = state.clients.find((c) => c.id === clientId);
  const inventoryMap = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );
  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  const summary = useMemo(() => {
    let totalUnits = 0;
    let totalFabricMeters = 0;
    let totalEstCost = 0;
    let orderValueExGst = 0;

    for (const l of lines) {
      const qty = sumSizeGrid(l.sizes);
      totalUnits += qty;
      const rev = l.rateIncludesGst && l.gstRatePct > 0
        ? (qty * l.saleRate) / (1 + l.gstRatePct / 100)
        : qty * l.saleRate;
      orderValueExGst += rev;

      const tpl = productMap.get(l.productId);
      if (tpl) {
        const std = getPlannedStandardUnitCost(tpl, inventoryMap);
        totalFabricMeters += std.fabricMeters * qty;
        totalEstCost += std.totalCost * qty;
      }
    }

    const estProfit = orderValueExGst - totalEstCost;
    const estMargin = orderValueExGst > 0 ? (estProfit / orderValueExGst) * 100 : 0;

    return { totalUnits, totalFabricMeters, totalEstCost, orderValueExGst, estProfit, estMargin };
  }, [lines, productMap, inventoryMap]);

  const handleClientChange = (id: string) => {
    setClientId(id);
    const c = state.clients.find((cl) => cl.id === id);
    if (c?.defaultSalespersonId) setSalespersonId(c.defaultSalespersonId);
    if (c?.state) setGstMode(c.state === 'Delhi' ? 'CGST+SGST' : 'IGST');
  };

  const handleFillDemo = () => {
    setLines([
      {
        id: generateId('dl'),
        productId: 'prod-ts',
        colorVariant: 'Navy / Brass Piping',
        sizes: { XS: 0, S: 40, M: 80, L: 80, XL: 40, XXL: 10, Custom: 0 },
        saleRate: 795,
        rateIncludesGst: false,
        gstRatePct: 5,
        expandedBom: false,
      },
      {
        id: generateId('dl'),
        productId: 'prod-tsrt',
        colorVariant: 'Ivory White',
        sizes: { XS: 0, S: 50, M: 100, L: 100, XL: 50, XXL: 0, Custom: 0 },
        saleRate: 375,
        rateIncludesGst: false,
        gstRatePct: 5,
        expandedBom: false,
      },
    ]);
    setNotes('Annual corporate sports day bundle — packed size-wise in 5-ply cartons.');
    pushToast({ title: 'Filled demo multi-product example', tone: 'info' });
  };

  const handleDuplicateLast = () => {
    const last = state.projects[0];
    if (!last) return;
    setClientId(last.clientId);
    setSalespersonId(last.salespersonId);
    setGstMode(last.gstMode);
    setLines(
      last.products.map((p) => ({
        id: generateId('dl'),
        productId: p.productId,
        colorVariant: p.colorVariant,
        sizes: { ...p.sizes },
        saleRate: p.saleRate,
        rateIncludesGst: p.rateIncludesGst,
        gstRatePct: p.gstRatePct,
        expandedBom: false,
      }))
    );
    pushToast({ title: `Copied items from ${last.code}`, tone: 'info' });
  };

  const handleAddLine = () => {
    const tpl = state.products[1] || state.products[0];
    setLines((prev) => [
      ...prev,
      {
        id: generateId('dl'),
        productId: tpl?.id || '',
        colorVariant: '',
        sizes: { ...EMPTY_SIZES, M: 50, L: 50 },
        saleRate: tpl?.defaultSaleRate || 500,
        rateIncludesGst: false,
        gstRatePct: state.settings.defaultGstRate,
        expandedBom: false,
      },
    ]);
  };

  const handleSave = () => {
    if (!clientId) {
      pushToast({ title: 'Please select a client', tone: 'warning' });
      return;
    }
    if (summary.totalUnits <= 0) {
      pushToast({ title: 'Add at least 1 unit across sizes', tone: 'warning' });
      return;
    }

    const saved = addProject({
      code: code.trim() || getNextProjectCode(),
      date,
      time: nowTimeHHMM(),
      deliveryDate,
      clientId,
      salespersonId,
      status,
      gstMode,
      notes,
      createdBy: 'Owner',
      products: lines
        .filter((l) => sumSizeGrid(l.sizes) > 0)
        .map((l) => ({
          id: generateId('pp'),
          productId: l.productId,
          colorVariant: l.colorVariant || 'Standard',
          sizes: l.sizes,
          totalUnits: sumSizeGrid(l.sizes),
          saleRate: l.saleRate,
          rateIncludesGst: l.rateIncludesGst,
          gstRatePct: l.gstRatePct,
          cutQty: 0,
          stitchedQty: 0,
          qcPassedQty: 0,
          rejectedQty: 0,
          salvageValuePerRejected: 0,
          packedQty: 0,
          dispatchedQty: 0,
        })),
    });
    navigate(`/projects/${saved.id}`);
  };

  const handleCreateClient = () => {
    if (!newClientName.trim()) return;
    const c = addClient({
      name: newClientName.trim(),
      contactPerson: '',
      phone: newClientPhone,
      state: newClientState,
      gstin: '',
      defaultSalespersonId: state.salespersons[0]?.id || '',
    });
    setClientId(c.id);
    setClientModalOpen(false);
    setNewClientName('');
    setNewClientPhone('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="New Order / Project"
        subtitle="Combine Tracksuits, Uniforms, and T-Shirts together inside a single project order."
        actions={
          <>
            <Button variant="brass" size="sm" onClick={handleFillDemo}>
              <Sparkles className="w-3.5 h-3.5" /> Fill Demo Example
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDuplicateLast}>
              <Copy className="w-3.5 h-3.5" /> Duplicate Last
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setNotes('');
                setLines([
                  {
                    id: generateId('dl'),
                    productId: state.products[0]?.id || '',
                    colorVariant: '',
                    sizes: { ...EMPTY_SIZES },
                    saleRate: state.products[0]?.defaultSaleRate || 0,
                    rateIncludesGst: false,
                    gstRatePct: 5,
                    expandedBom: false,
                  },
                ]);
              }}
            >
              Clear
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <h2 className="font-serif text-lg font-medium text-navy mb-4">Order Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="atelier-label">Project Code</label>
                <input
                  className="atelier-input tabular-nums font-medium"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-muted">Client</label>
                  <button
                    type="button"
                    onClick={() => setClientModalOpen(true)}
                    className="text-[11px] font-medium text-brass-dark hover:underline"
                  >
                    + Quick Add Client
                  </button>
                </div>
                <select
                  className="atelier-input"
                  value={clientId}
                  onChange={(e) => handleClientChange(e.target.value)}
                >
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.state})
                    </option>
                  ))}
                </select>
                {selectedClient && (
                  <p className="atelier-helper">State auto-filled: {selectedClient.state}</p>
                )}
              </div>
              <div>
                <label className="atelier-label">Salesperson</label>
                <select
                  className="atelier-input"
                  value={salespersonId}
                  onChange={(e) => setSalespersonId(e.target.value)}
                >
                  {state.salespersons.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} — {sp.region}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="atelier-label">Order Status</label>
                <select
                  className="atelier-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                >
                  {['Draft', 'Confirmed', 'Cutting', 'Stitching', 'Finishing', 'Packing'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="atelier-label">Order Date</label>
                <input
                  type="date"
                  className="atelier-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label className="atelier-label">Delivery Date</label>
                <input
                  type="date"
                  className="atelier-input"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
              <div>
                <label className="atelier-label">GST Mode</label>
                <select
                  className="atelier-input"
                  value={gstMode}
                  onChange={(e) => setGstMode(e.target.value as GstMode)}
                >
                  <option value="CGST+SGST">CGST + SGST (Intra-State)</option>
                  <option value="IGST">IGST (Inter-State)</option>
                  <option value="Ex-GST">Ex-GST / Estimate Only</option>
                </select>
              </div>
              <div>
                <label className="atelier-label">Notes</label>
                <input
                  className="atelier-input"
                  placeholder="Optional packing / logo instructions"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </Card>

          {/* Multi-Product Builder */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-medium text-navy">
                Product Lines ({lines.length})
              </h2>
              <Button variant="secondary" size="sm" onClick={handleAddLine}>
                <Plus className="w-3.5 h-3.5" /> Add Product Line
              </Button>
            </div>

            {lines.map((line, idx) => {
              const tpl = productMap.get(line.productId);
              const lineUnits = sumSizeGrid(line.sizes);
              const std = tpl ? getPlannedStandardUnitCost(tpl, inventoryMap) : null;

              return (
                <Card key={line.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {tpl?.imageUrl && (
                        <img
                          src={tpl.imageUrl}
                          alt={tpl.name}
                          className="w-14 h-12 rounded-[9px] object-cover border border-border-warm shrink-0"
                        />
                      )}
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-brass-dark">
                          Line {idx + 1}
                        </span>
                        <h3 className="text-base font-bold text-navy">
                          {tpl?.name || 'Select Product'}
                        </h3>
                        {tpl?.designName && (
                          <p className="text-[11px] text-slate-subtle">{tpl.designName}</p>
                        )}
                      </div>
                    </div>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                        className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg transition"
                        aria-label="Remove product line"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="atelier-label">Product Template</label>
                      <select
                        className="atelier-input"
                        value={line.productId}
                        onChange={(e) => {
                          const newTpl = productMap.get(e.target.value);
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id
                                ? {
                                    ...l,
                                    productId: e.target.value,
                                    saleRate: newTpl?.defaultSaleRate || l.saleRate,
                                  }
                                : l
                            )
                          );
                        }}
                      >
                        {state.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.line})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="atelier-label">Color / Variant</label>
                      <input
                        className="atelier-input"
                        placeholder="e.g. Navy / Gold Piping"
                        value={line.colorVariant}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, colorVariant: e.target.value } : l
                            )
                          )
                        }
                      />
                    </div>
                    <div>
                      <label className="atelier-label">Sale Rate (₹ / {tpl?.unitLabel || 'pc'})</label>
                      <input
                        type="number"
                        placeholder="0"
                        className="atelier-input tabular-nums"
                        value={line.saleRate === 0 ? '' : line.saleRate}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id
                                ? { ...l, saleRate: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) }
                                : l
                            )
                          )
                        }
                      />
                    </div>
                  </div>

                  {/* Interactive Size Grid */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-slate-muted">
                        Size Breakdown
                      </label>
                      <span className="text-xs font-semibold text-navy tabular-nums">
                        Line Total: {lineUnits} {tpl?.unitLabel || 'pcs'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                      {(Object.keys(EMPTY_SIZES) as Array<keyof SizeGrid>).map((sz) => (
                        <div key={sz}>
                          <div className="text-[11px] font-medium text-slate-subtle text-center mb-1">
                            {sz}
                          </div>
                          <input
                            type="number"
                            min={0}
                            className="atelier-input text-center px-2 tabular-nums"
                            value={line.sizes[sz] || ''}
                            placeholder="0"
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id
                                    ? {
                                        ...l,
                                        sizes: {
                                          ...l.sizes,
                                          [sz]: Math.max(0, Number(e.target.value) || 0),
                                        },
                                      }
                                    : l
                                )
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Progressive Disclosure BOM Preview */}
                  {tpl && (
                    <div className="border-t border-border-warm pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.id === line.id ? { ...l, expandedBom: !l.expandedBom } : l
                            )
                          )
                        }
                        className="flex items-center gap-1.5 text-xs font-medium text-navy hover:text-brass-dark transition"
                      >
                        {line.expandedBom ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        Preview Needed Materials &amp; Est. Cost ({std ? formatINR(std.totalCost * lineUnits, 0) : '—'})
                      </button>
                      {line.expandedBom && (
                        <div className="mt-3 rounded-[10px] bg-canvas border border-border-warm p-3 space-y-1.5 text-xs">
                          {tpl.bomLines.map((b) => {
                            const inv = inventoryMap.get(b.inventoryItemId);
                            const need = b.qtyPerPiece * lineUnits;
                            const stock = inv ? getItemRemainingStock(inv) : 0;
                            const short = stock < need;
                            return (
                              <div key={b.id} className="flex items-center justify-between gap-2">
                                <span className="text-slate-ink">
                                  {inv?.clothCode ? <strong className="text-navy mr-1">[{inv.clothCode}]</strong> : null}
                                  {inv?.name || b.inventoryItemId}
                                </span>
                                <span className={`tabular-nums shrink-0 ${short ? 'text-terracotta-text font-semibold' : 'text-slate-muted'}`}>
                                  Need {formatQty(need)} {b.unit} • Stock {formatQty(stock)} {short ? '(Short!)' : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>

        {/* Sticky Right Live Summary Card */}
        <div className="lg:sticky lg:top-[84px]">
          <Card className="space-y-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-brass-dark">
                Live Order Summary
              </span>
              <h2 className="font-serif text-xl font-medium text-navy mt-0.5">{code}</h2>
            </div>

            <div className="space-y-2.5 text-sm border-y border-border-warm py-3.5">
              <div className="flex justify-between">
                <span className="text-slate-muted">Product Lines</span>
                <span className="font-medium tabular-nums">{lines.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-muted">Total Units</span>
                <span className="font-medium tabular-nums">{summary.totalUnits.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-muted">Est. Fabric Needed</span>
                <span className="font-medium tabular-nums">{formatQty(summary.totalFabricMeters, 1)} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-muted">Est. Material &amp; Fee Cost</span>
                <span className="font-medium tabular-nums">{formatINR(summary.totalEstCost, 0)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border-warm">
                <span className="font-medium text-navy">Order Value (ex-GST)</span>
                <span className="font-serif text-lg font-medium text-navy tabular-nums">
                  {formatINR(summary.orderValueExGst, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-muted">Est. Gross Profit</span>
                <span
                  className={`font-semibold tabular-nums ${
                    summary.estProfit >= 0 ? 'text-sage-text' : 'text-terracotta-text'
                  }`}
                >
                  {formatINR(summary.estProfit, 0)} ({summary.estMargin.toFixed(1)}%)
                </span>
              </div>
            </div>

            <Button variant="primary" className="w-full" onClick={handleSave}>
              Save Project &amp; Sync Sheet
            </Button>
            <p className="text-[11px] text-slate-subtle text-center leading-snug">
              Saves immediately to the ledger and queues an automatic update for Google Sheets.
            </p>
          </Card>
        </div>
      </div>

      {/* Quick Add Client Bottom Sheet */}
      <SheetModal
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="Quick Add Client"
        subtitle="Add a new school, club, corporate or wholesale buyer."
      >
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Client Name</label>
            <input
              className="atelier-input"
              placeholder="e.g. Modern Public School"
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
            />
          </div>
          <div>
            <label className="atelier-label">State</label>
            <select
              className="atelier-input"
              value={newClientState}
              onChange={(e) => setNewClientState(e.target.value)}
            >
              {['Delhi', 'Uttar Pradesh', 'Maharashtra', 'Gujarat', 'Haryana', 'Rajasthan', 'Karnataka', 'Punjab'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="atelier-label">Phone</label>
            <input
              className="atelier-input"
              placeholder="+91 98..."
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
            />
          </div>
          <Button variant="primary" className="w-full mt-2" onClick={handleCreateClient}>
            Add Client
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
