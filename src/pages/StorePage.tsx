import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  getItemRemainingStock,
  getItemStockStatus,
  getItemStockValue,
  getStoreEstimatedGarmentsReadyToPack,
} from '@/lib/calculations';
import { formatDateShort, formatINR, formatINRCompact, formatQty, nowTimeHHMM, todayISO } from '@/lib/format';
import { Badge, Button, Card, PageHeader, SheetModal, StatCard, UnderlineTabs } from '@/components/ui/Atelier';

export const StorePage: React.FC = () => {
  const { state, addStockMovement, addInventoryItem, deleteInventoryItem } = useERP();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');

  const [newItemOpen, setNewItemOpen] = useState(false);
  const [niName, setNiName] = useState('');
  const [niClothCode, setNiClothCode] = useState('');
  const [niQuality, setNiQuality] = useState('');
  const [niGroup, setNiGroup] = useState<'fabric' | 'trim' | 'packing'>('fabric');
  const [niUnit, setNiUnit] = useState<'meters' | 'kg' | 'pcs' | 'boxes' | 'cones' | 'rolls'>('meters');
  const [niAltUnit, setNiAltUnit] = useState('');
  const [niFreight, setNiFreight] = useState('');
  const [niRate, setNiRate] = useState(150);
  const [niQty, setNiQty] = useState(100);

  const [moveOpen, setMoveOpen] = useState(false);
  const [itemId, setItemId] = useState(state.inventory[0]?.id || '');
  const [moveType, setMoveType] = useState<'Purchase In' | 'Issue' | 'Return Usable' | 'Scrap / Wastage'>('Purchase In');
  const [qty, setQty] = useState(100);
  const [rate, setRate] = useState(145);
  const [refNote, setRefNote] = useState('');

  const totalValue = useMemo(
    () => state.inventory.reduce((s, i) => s + getItemStockValue(i), 0),
    [state.inventory]
  );
  const lowCount = useMemo(
    () => state.inventory.filter((i) => getItemStockStatus(i) !== 'In Stock').length,
    [state.inventory]
  );
  const garmentsReadyToPack = useMemo(
    () => getStoreEstimatedGarmentsReadyToPack(state),
    [state]
  );

  // Reserved stock across all active (non-completed) projects based on BOM
  const reservedMap = useMemo(() => {
    const map = new Map<string, number>();
    const prodMap = new Map(state.products.map((p) => [p.id, p]));
    for (const prj of state.projects) {
      if (prj.status === 'Completed' || prj.status === 'Dispatched') continue;
      for (const line of prj.products) {
        const tmpl = prodMap.get(line.productId);
        if (!tmpl) continue;
        for (const bom of tmpl.bomLines) {
          const remainingUnits = Math.max(0, line.totalUnits - line.qcPassedQty);
          map.set(bom.inventoryItemId, (map.get(bom.inventoryItemId) || 0) + bom.qtyPerPiece * remainingUnits);
        }
      }
    }
    return map;
  }, [state.projects, state.products]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.inventory.filter((i) => {
      if (tab === 'fabrics' && i.group !== 'fabric') return false;
      if (tab === 'trims' && i.group !== 'trim') return false;
      if (tab === 'packing' && i.group !== 'packing') return false;
      if (tab === 'low' && getItemStockStatus(i) === 'In Stock') return false;
      if (q && !`${i.sku} ${i.clothCode || ''} ${i.quality || ''} ${i.name} ${i.specOrSize}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.inventory, tab, query]);

  const handleSaveMovement = () => {
    if (!itemId || qty <= 0) return;
    addStockMovement({
      date: todayISO(),
      time: nowTimeHHMM(),
      inventoryItemId: itemId,
      type: moveType,
      qty,
      unitRate: rate,
      refNote: refNote || `${moveType} entry`,
      loggedBy: 'Storekeeper',
    });
    setMoveOpen(false);
    setRefNote('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Materials & Packing Store"
        subtitle="Track cloth codes, rolls, trims, remaining polybags/cartons, and low-stock reorder levels."
        actions={
          <>
            <Button variant="secondary" onClick={() => setNewItemOpen(true)}>
              <Plus className="w-4 h-4" /> New Cloth / Item
            </Button>
            <Button variant="primary" onClick={() => setMoveOpen(true)}>
              <Plus className="w-4 h-4" /> Stock In / Issue
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total Store Items" value={`${state.inventory.length}`} sublabel="Fabrics, trims & packing" />
        <StatCard label="Total Stock Value" value={formatINRCompact(totalValue)} sublabel="Weighted avg valuation" tone="navy" />
        <StatCard label="Low Stock Alerts" value={`${lowCount}`} sublabel="At or below reorder level" tone={lowCount > 0 ? 'ochre' : 'sage'} />
        <StatCard label="Est. Ready to Pack" value={garmentsReadyToPack.toLocaleString('en-IN')} sublabel="Based on polybags remaining" tone="sage" />
      </div>

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All Stock', count: state.inventory.length },
          { id: 'fabrics', label: 'Fabrics (Rolls)' },
          { id: 'trims', label: 'Trims' },
          { id: 'packing', label: 'Packing Remaining' },
          { id: 'low', label: 'Low Stock Alerts', count: lowCount },
          { id: 'history', label: 'Stock History', count: state.stockMovements.length },
        ]}
      />

      {tab === 'history' ? (
        <Card padded={false} className="overflow-hidden">
          <div className="touch-scroll-x">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-left px-4 py-3 font-medium">Item</th>
                  <th className="text-left px-4 py-3 font-medium">Type</th>
                  <th className="text-right px-4 py-3 font-medium">Qty</th>
                  <th className="text-left px-4 py-3 font-medium">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {state.stockMovements.map((m) => {
                  const inv = state.inventory.find((i) => i.id === m.inventoryItemId);
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-muted">{formatDateShort(m.date)} • {m.time}</td>
                      <td className="px-4 py-3 font-medium text-slate-ink">{inv?.name || m.inventoryItemId}</td>
                      <td className="px-4 py-3"><Badge tone={m.type === 'Purchase In' || m.type === 'Return Usable' ? 'sage' : 'brass'}>{m.type}</Badge></td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatQty(m.qty)} {inv?.unit}</td>
                      <td className="px-4 py-3 text-xs text-slate-muted">{m.refNote}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="atelier-input pl-10"
              placeholder="Search SKU, fabric, polybag size…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {/* Desktop Table */}
          <Card padded={false} className="hidden md:block overflow-hidden">
            <div className="touch-scroll-x">
              <table className="w-full text-sm">
                <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">SKU / Item</th>
                    <th className="text-left px-4 py-3 font-medium">Group</th>
                    <th className="text-right px-4 py-3 font-medium">In</th>
                    <th className="text-right px-4 py-3 font-medium">Issued</th>
                    <th className="text-right px-4 py-3 font-medium">Returned</th>
                    <th className="text-right px-4 py-3 font-medium">On Hand</th>
                    <th className="text-right px-4 py-3 font-medium">Reserved</th>
                    <th className="text-right px-4 py-3 font-medium">Free</th>
                    <th className="text-right px-4 py-3 font-medium">Avg Rate</th>
                    <th className="text-right px-4 py-3 font-medium">Value</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {filteredItems.map((i) => {
                    const rem = getItemRemainingStock(i);
                    const reserved = Math.round((reservedMap.get(i.id) || 0) * 100) / 100;
                    const free = rem - reserved;
                    const status = getItemStockStatus(i);
                    return (
                      <tr key={i.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-ink flex items-center gap-2 flex-wrap">
                            <span>{i.name}</span>
                            {i.clothCode && <Badge tone="navy">{i.clothCode}</Badge>}
                          </div>
                          <div className="text-[11px] text-slate-subtle">
                            {i.sku} • {i.quality ? `${i.quality} • ` : ''}{i.specOrSize}
                          </div>
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-muted">{i.group}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatQty(i.inQty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatQty(i.issuedQty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatQty(i.returnedUsableQty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-navy">
                          {formatQty(rem)} {i.unit}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ochre-text">
                          {reserved > 0 ? formatQty(reserved) : '—'}
                        </td>
                        <td className={`px-4 py-3 text-right tabular-nums font-semibold ${free < 0 ? 'text-terracotta-text' : 'text-sage-text'}`}>
                          {formatQty(free)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <div>₹{i.weightedAvgRate}</div>
                          {i.freightCostPerUnit ? (
                            <div className="text-[10px] text-brass-dark">Landed ₹{i.weightedAvgRate + i.freightCostPerUnit}</div>
                          ) : null}
                          {i.altUnit ? (
                            <div className="text-[10px] text-slate-subtle">Alt: {i.altUnit}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatINR(getItemStockValue(i), 0)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Badge tone={status === 'In Stock' ? 'sage' : status === 'Low Stock' ? 'ochre' : 'terracotta'}>
                              {status}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => deleteInventoryItem(i.id)}
                              className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg transition"
                              title="Delete item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredItems.map((i) => {
              const rem = getItemRemainingStock(i);
              const status = getItemStockStatus(i);
              return (
                <Card key={i.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-ink truncate">{i.name}</div>
                      <div className="text-[11px] text-slate-subtle">{i.sku} • {i.specOrSize}</div>
                    </div>
                    <Badge tone={status === 'In Stock' ? 'sage' : status === 'Low Stock' ? 'ochre' : 'terracotta'}>
                      {status}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-end pt-2 border-t border-border-warm tabular-nums">
                    <div>
                      <span className="text-[10px] text-slate-subtle block">Remaining</span>
                      <span className="text-base font-semibold text-navy">{formatQty(rem)} {i.unit}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-subtle block">Stock Value</span>
                      <span className="text-sm font-medium">{formatINR(getItemStockValue(i), 0)}</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Fabric Rolls Preview */}
      {tab === 'fabrics' && (
        <Card>
          <h3 className="font-serif text-base font-medium text-navy mb-3">Fabric Roll / Than Ledger</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {state.fabricRolls.map((r) => (
              <div key={r.id} className="rounded-[12px] border border-border-warm bg-canvas p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-navy">{r.rollNo}</span>
                  <Badge tone={r.status === 'Available' ? 'sage' : 'ochre'}>{r.status}</Badge>
                </div>
                <div className="text-slate-muted">{r.lotNo} • {r.gsm} GSM</div>
                <div className="text-slate-subtle">{r.shade}</div>
                <div className="font-semibold tabular-nums pt-1">{r.qty} {r.unit}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <SheetModal open={moveOpen} onClose={() => setMoveOpen(false)} title="Record Stock Movement">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Item</label>
            <select className="atelier-input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
              {state.inventory.map((i) => (
                <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Action</label>
              <select className="atelier-input" value={moveType} onChange={(e) => setMoveType(e.target.value as typeof moveType)}>
                <option value="Purchase In">Purchase In</option>
                <option value="Issue">Issue to Floor</option>
                <option value="Return Usable">Return Usable</option>
                <option value="Scrap / Wastage">Scrap / Wastage</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Quantity</label>
              <input type="number" className="atelier-input tabular-nums" value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} />
            </div>
          </div>
          <div>
            <label className="atelier-label">Rate (₹) — for Purchases</label>
            <input type="number" className="atelier-input tabular-nums" value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} />
          </div>
          <div>
            <label className="atelier-label">Reference / Note</label>
            <input className="atelier-input" placeholder="Bill # or project code" value={refNote} onChange={(e) => setRefNote(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={handleSaveMovement}>Save Stock Entry</Button>
        </div>
      </SheetModal>

      <SheetModal open={newItemOpen} onClose={() => setNewItemOpen(false)} title="Add New Cloth / Component" subtitle="Assign a cloth code & quality so purchases and products stay linked.">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Component / Cloth Name</label>
            <input className="atelier-input" placeholder="e.g. Khaki Cotton Drill Fabric" value={niName} onChange={(e) => setNiName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Cloth Code (for fabrics)</label>
              <input className="atelier-input" placeholder="e.g. CL-KH-260" value={niClothCode} onChange={(e) => setNiClothCode(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Material Quality</label>
              <input className="atelier-input" placeholder="e.g. 260 GSM Twill" value={niQuality} onChange={(e) => setNiQuality(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Group</label>
              <select className="atelier-input" value={niGroup} onChange={(e) => setNiGroup(e.target.value as typeof niGroup)}>
                <option value="fabric">Fabric</option>
                <option value="trim">Trim / Accessory</option>
                <option value="packing">Packing Material</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Unit</label>
              <select className="atelier-input" value={niUnit} onChange={(e) => setNiUnit(e.target.value as typeof niUnit)}>
                <option value="meters">meters</option>
                <option value="kg">kg</option>
                <option value="pcs">pcs</option>
                <option value="boxes">boxes</option>
                <option value="cones">cones</option>
                <option value="rolls">rolls</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Opening Qty</label>
              <input type="number" className="atelier-input tabular-nums" value={niQty} onChange={(e) => setNiQty(Number(e.target.value) || 0)} />
            </div>
            <div>
              <label className="atelier-label">Rate (₹ / unit)</label>
              <input type="number" className="atelier-input tabular-nums" value={niRate} onChange={(e) => setNiRate(Number(e.target.value) || 0)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Alternate Unit (optional)</label>
              <input className="atelier-input" placeholder="e.g. kg / cone / gross" value={niAltUnit} onChange={(e) => setNiAltUnit(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Freight / Unit (₹, landed)</label>
              <input type="number" className="atelier-input tabular-nums" placeholder="0" value={niFreight} onChange={(e) => setNiFreight(e.target.value)} />
            </div>
          </div>
          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              if (!niName.trim()) return;
              addInventoryItem({
                sku: niClothCode.trim() || `ITM-${Date.now().toString().slice(-4)}`,
                clothCode: niClothCode.trim() || undefined,
                quality: niQuality.trim() || undefined,
                name: niName.trim(),
                group: niGroup,
                unit: niUnit,
                altUnit: niAltUnit.trim() || undefined,
                freightCostPerUnit: Number(niFreight) || undefined,
                specOrSize: niQuality.trim() || 'Standard',
                openingQty: niQty,
                inQty: 0,
                issuedQty: 0,
                returnedUsableQty: 0,
                scrapQty: 0,
                reorderLevel: Math.max(10, Math.round(niQty * 0.2)),
                weightedAvgRate: niRate,
              });
              setNewItemOpen(false);
              setNiName('');
              setNiClothCode('');
              setNiQuality('');
              setNiAltUnit('');
              setNiFreight('');
            }}
          >
            Save to Inventory
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
