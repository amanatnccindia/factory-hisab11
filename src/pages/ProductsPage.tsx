import React, { useMemo, useState } from 'react';
import { Calculator, Layers, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { getItemRemainingStock, getPlannedStandardUnitCost } from '@/lib/calculations';
import { formatINR, formatQty, generateId } from '@/lib/format';
import type { BOMLine, ProductTemplate, UnitType } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal } from '@/components/ui/Atelier';

const DEFAULT_CATEGORIES = ['Tracksuits', 'Uniforms', 'T-Shirts', 'Caps', 'Custom'];
const NEW_CATEGORY_VALUE = '__new_category__';

export const ProductsPage: React.FC = () => {
  const {
    state,
    addProductTemplate,
    updateProductTemplate,
    deleteProductTemplate,
    addInventoryItem,
    pushToast,
  } = useERP();

  const inventoryMap = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );

  const fabricItems = useMemo(
    () => state.inventory.filter((i) => i.group === 'fabric'),
    [state.inventory]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const p of state.products) {
      if (p.line && p.line.trim()) set.add(p.line.trim());
    }
    return Array.from(set);
  }, [state.products]);

  // Modal state (shared for Add & Edit)
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [designName, setDesignName] = useState('');
  const [designNotes, setDesignNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [line, setLine] = useState('Custom');
  const [customCategory, setCustomCategory] = useState('');
  const [unitLabel, setUnitLabel] = useState<'set' | 'pc'>('pc');
  const [saleRateStr, setSaleRateStr] = useState('550');
  const [primaryClothId, setPrimaryClothId] = useState('');
  const [clothQtyStr, setClothQtyStr] = useState('1.4');
  const [extraBomLines, setExtraBomLines] = useState<BOMLine[]>([]);

  // Inline "Create New Primary Cloth" state
  const [showNewCloth, setShowNewCloth] = useState(false);
  const [ncName, setNcName] = useState('');
  const [ncCode, setNcCode] = useState('');
  const [ncUnit, setNcUnit] = useState<UnitType>('meters');
  const [ncRateStr, setNcRateStr] = useState('');
  const [ncQtyStr, setNcQtyStr] = useState('');

  // Quick Add BOM line (extra trims/packing) inside Edit/Add modal
  const [addBomItemId, setAddBomItemId] = useState('');
  const [addBomQtyStr, setAddBomQtyStr] = useState('');

  // Requirement Calculator state
  const [calcProductId, setCalcProductId] = useState(state.products[0]?.id || '');
  const [calcQtyStr, setCalcQtyStr] = useState('500');

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setDesignName('');
    setDesignNotes('');
    setImageUrl('');
    setLine('Custom');
    setCustomCategory('');
    setUnitLabel('pc');
    setSaleRateStr('');
    const firstFabric = fabricItems[0]?.id || '';
    setPrimaryClothId(firstFabric);
    setClothQtyStr('1');
    setExtraBomLines([]);
    // Prompt automatically to create a primary cloth if store has none yet!
    setShowNewCloth(fabricItems.length === 0);
    setNcName('');
    setNcCode('');
    setNcRateStr('');
    setNcQtyStr('');
    setOpen(true);
  };

  const openEditModal = (prod: ProductTemplate) => {
    setEditingId(prod.id);
    setName(prod.name);
    setDesignName(prod.designName || '');
    setDesignNotes(prod.designNotes || prod.description || '');
    setImageUrl(prod.imageUrl || '');
    setLine(prod.line || 'Custom');
    setCustomCategory('');
    setUnitLabel(prod.unitLabel || 'pc');
    setSaleRateStr(String(prod.defaultSaleRate || ''));
    const firstBom = prod.bomLines[0];
    setPrimaryClothId(firstBom?.inventoryItemId || fabricItems[0]?.id || '');
    setClothQtyStr(firstBom ? String(firstBom.qtyPerPiece) : '1');
    setExtraBomLines(prod.bomLines.slice(1));
    setShowNewCloth(false);
    setOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateInlineCloth = () => {
    if (!ncName.trim()) {
      pushToast({ title: 'Enter cloth name first', tone: 'warning' });
      return;
    }
    const created = addInventoryItem({
      sku: ncCode.trim() ? `FAB-${ncCode.trim().toUpperCase()}` : `FAB-${String(state.inventory.length + 1).padStart(3, '0')}`,
      clothCode: ncCode.trim().toUpperCase() || undefined,
      name: ncName.trim(),
      group: 'fabric',
      unit: ncUnit,
      specOrSize: 'Primary Cloth',
      openingQty: Number(ncQtyStr) || 0,
      inQty: 0,
      issuedQty: 0,
      returnedUsableQty: 0,
      scrapQty: 0,
      reorderLevel: 50,
      weightedAvgRate: Number(ncRateStr) || 0,
    });
    setPrimaryClothId(created.id);
    setShowNewCloth(false);
    setNcName('');
    setNcCode('');
    setNcRateStr('');
    setNcQtyStr('');
  };

  const handleAddExtraBom = () => {
    const item = inventoryMap.get(addBomItemId);
    const qty = Number(addBomQtyStr);
    if (!item || !qty || qty <= 0) return;
    setExtraBomLines((prev) => [
      ...prev,
      {
        id: generateId('bm'),
        inventoryItemId: item.id,
        group: item.group,
        qtyPerPiece: qty,
        unit: item.unit,
        wastageAllowancePct: 2,
      },
    ]);
    setAddBomItemId('');
    setAddBomQtyStr('');
  };

  const handleSave = () => {
    if (!name.trim()) {
      pushToast({ title: 'Enter product name', tone: 'warning' });
      return;
    }
    const resolvedCategory =
      line === NEW_CATEGORY_VALUE ? customCategory.trim() || 'Custom' : line;

    // Auto-create inline cloth if user filled the box and didn't click the small Create button yet
    let finalClothId = primaryClothId;
    if (showNewCloth && ncName.trim()) {
      const created = addInventoryItem({
        sku: ncCode.trim() ? `FAB-${ncCode.trim().toUpperCase()}` : `FAB-${String(state.inventory.length + 1).padStart(3, '0')}`,
        clothCode: ncCode.trim().toUpperCase() || undefined,
        name: ncName.trim(),
        group: 'fabric',
        unit: ncUnit,
        specOrSize: 'Primary Cloth',
        openingQty: Number(ncQtyStr) || 0,
        inQty: 0,
        issuedQty: 0,
        returnedUsableQty: 0,
        scrapQty: 0,
        reorderLevel: 50,
        weightedAvgRate: Number(ncRateStr) || 0,
      });
      finalClothId = created.id;
    }

    const cloth = inventoryMap.get(finalClothId) || (finalClothId ? { id: finalClothId, group: 'fabric' as const, unit: ncUnit } : undefined);
    const qtyVal = Number(clothQtyStr) || 0;
    const primaryBom: BOMLine[] =
      cloth && qtyVal > 0
        ? [
            {
              id: generateId('bm'),
              inventoryItemId: cloth.id,
              group: cloth.group,
              qtyPerPiece: qtyVal,
              unit: cloth.unit,
              wastageAllowancePct: 2.5,
            },
          ]
        : [];

    const saleRateNum = Number(saleRateStr) || 0;

    if (editingId) {
      const existing = state.products.find((p) => p.id === editingId);
      if (existing) {
        updateProductTemplate({
          ...existing,
          name: name.trim(),
          line: resolvedCategory,
          unitLabel,
          description: designNotes.trim() || existing.description,
          designName: designName.trim() || `${name.trim()} Design v1`,
          designNotes: designNotes.trim(),
          imageUrl: imageUrl || undefined,
          defaultSaleRate: saleRateNum,
          bomLines: [...primaryBom, ...extraBomLines],
        });
      }
    } else {
      addProductTemplate({
        code: `VL-${resolvedCategory.slice(0, 2).toUpperCase()}-${String(state.products.length + 1).padStart(2, '0')}`,
        name: name.trim(),
        line: resolvedCategory,
        unitLabel,
        description: designNotes.trim() || 'Custom garment template with image, design notes, and component BOM.',
        designName: designName.trim() || `${name.trim()} Design v1`,
        designNotes: designNotes.trim(),
        imageUrl: imageUrl || undefined,
        defaultSaleRate: saleRateNum,
        bomLines: [...primaryBom, ...extraBomLines],
        defaultFees: [
          { id: generateId('df'), operation: 'Cutting', ratePerPiece: 18 },
          { id: generateId('df'), operation: 'Stitching', ratePerPiece: 90 },
        ],
      });
    }

    setOpen(false);
    setEditingId(null);
  };

  const calcProduct = state.products.find((p) => p.id === calcProductId) || state.products[0];
  const calcQty = Math.max(0, Number(calcQtyStr) || 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products & Designs"
        subtitle="Product catalog with images, editable categories, primary cloth codes, component BOMs, and automatic quantity calculator."
        actions={
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Add Product
          </Button>
        }
      />

      {/* Quick Requirement Calculator */}
      {calcProduct && (
        <Card className="space-y-3 border-brass/30 bg-brass-soft/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-brass-dark shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-ink">Quick Component Requirement Calculator</h2>
                <p className="text-xs text-slate-muted">Pick a product &amp; order quantity to see exact cloth/trim/packing needed vs. Store Stock.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                className="atelier-input w-auto min-h-[38px] text-xs"
                value={calcProductId}
                onChange={(e) => setCalcProductId(e.target.value)}
              >
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                className="atelier-input w-24 min-h-[38px] text-xs tabular-nums"
                value={calcQtyStr}
                onChange={(e) => setCalcQtyStr(e.target.value)}
                placeholder="Qty"
              />
              <span className="text-xs text-slate-muted">pcs/sets</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
            {calcProduct.bomLines.slice(0, 8).map((b) => {
              const item = inventoryMap.get(b.inventoryItemId);
              const needed = b.qtyPerPiece * calcQty;
              const stock = item ? getItemRemainingStock(item) : 0;
              const short = stock < needed;
              return (
                <div
                  key={b.id}
                  className={`rounded-[10px] border p-2.5 text-xs ${
                    short ? 'border-terracotta-border bg-terracotta-bg/60' : 'border-border-warm bg-white'
                  }`}
                >
                  <div className="font-semibold text-slate-ink truncate">{item?.name || b.inventoryItemId}</div>
                  {item?.clothCode && (
                    <div className="text-[10px] text-brass-dark font-medium">Cloth Code: {item.clothCode}</div>
                  )}
                  <div className="flex justify-between mt-1 tabular-nums text-[11px]">
                    <span className="text-slate-muted">Need: <strong>{formatQty(needed)} {b.unit}</strong></span>
                    <span className={short ? 'text-terracotta-text font-semibold' : 'text-sage-text'}>
                      Stock: {formatQty(stock)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Product Cards with Edit + Delete + Images + Cloth Codes */}
      {state.products.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="text-sm text-slate-muted">No products added yet. Start by adding your first product, category, and primary cloth.</p>
          <Button variant="primary" onClick={openAddModal}>
            <Plus className="w-4 h-4" /> Create First Product
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {state.products.map((prod) => {
            const std = getPlannedStandardUnitCost(prod, inventoryMap);
            const estMargin =
              prod.defaultSaleRate > 0
                ? ((prod.defaultSaleRate - std.totalCost) / prod.defaultSaleRate) * 100
                : 0;
            const fabricCodes = prod.bomLines
              .map((b) => inventoryMap.get(b.inventoryItemId)?.clothCode)
              .filter(Boolean);

            return (
              <Card key={prod.id} padded={false} className="overflow-hidden flex flex-col">
                <div className="h-[155px] w-full bg-linen border-b border-border-warm overflow-hidden relative">
                  {prod.imageUrl ? (
                    <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-subtle gap-1">
                      <Layers className="w-7 h-7" />
                      <span className="text-xs">No image uploaded</span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                    <Badge tone="brass">{prod.line}</Badge>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(prod)}
                      className="w-8 h-8 rounded-full bg-white/95 hover:bg-navy-soft text-navy flex items-center justify-center shadow-sm transition"
                      title="Edit product"
                      aria-label={`Edit ${prod.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProductTemplate(prod.id)}
                      className="w-8 h-8 rounded-full bg-white/95 hover:bg-terracotta-bg text-slate-subtle hover:text-terracotta-text flex items-center justify-center shadow-sm transition"
                      title="Delete product"
                      aria-label={`Delete ${prod.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col space-y-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-ink">{prod.name}</h2>
                    <p className="text-xs text-slate-subtle mt-0.5">
                      {prod.code} {prod.designName ? `• ${prod.designName}` : ''}
                    </p>
                    {fabricCodes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {fabricCodes.map((cc) => (
                          <Badge key={cc} tone="navy">Cloth: {cc}</Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-muted leading-relaxed">
                    {prod.designNotes || prod.description}
                  </p>

                  <div className="rounded-[10px] bg-canvas border border-border-warm p-3 space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-muted">Material Cost / {prod.unitLabel}</span>
                      <span className="font-medium">{formatINR(std.materialCost, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-muted">Operation Fees / {prod.unitLabel}</span>
                      <span className="font-medium">{formatINR(std.feeCost, 2)}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-border-warm font-bold text-navy">
                      <span>Standard Unit Cost</span>
                      <span>{formatINR(std.totalCost, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-muted">Default Sale Rate</span>
                      <span className="text-sage-text font-semibold">
                        {formatINR(prod.defaultSaleRate, 0)} ({estMargin.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs mt-auto">
                    <div className="font-bold text-slate-muted uppercase tracking-wide text-[10px]">
                      Components per 1 {prod.unitLabel} ({prod.bomLines.length})
                    </div>
                    <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
                      {prod.bomLines.map((b) => {
                        const inv = inventoryMap.get(b.inventoryItemId);
                        return (
                          <div key={b.id} className="flex justify-between gap-2 text-slate-ink">
                            <span className="truncate">{inv?.name || b.inventoryItemId}</span>
                            <span className="tabular-nums text-slate-subtle shrink-0">
                              {formatQty(b.qtyPerPiece, 2)} {b.unit}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <Button variant="secondary" size="sm" className="w-full" onClick={() => openEditModal(prod)}>
                    <Pencil className="w-3.5 h-3.5" /> Edit Product &amp; Cloth
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal with Inline New Category + Inline New Primary Cloth */}
      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'Edit Product' : 'Add New Product'}
        subtitle="Upload image, pick or create a category, link or create primary cloth, and edit BOM components."
      >
        <div className="space-y-3.5">
          <div>
            <label className="atelier-label">Product Image</label>
            <label className="flex items-center justify-center gap-2 rounded-[10px] border border-dashed border-border-strong bg-canvas p-3.5 cursor-pointer hover:bg-linen/60 transition text-xs text-slate-muted">
              <Upload className="w-4 h-4 text-brass-dark" />
              <span>{imageUrl ? 'Image attached — tap to change' : 'Upload photo (JPG/PNG)'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            {imageUrl && (
              <div className="relative mt-2">
                <img src={imageUrl} alt="Preview" className="h-28 w-full object-cover rounded-[10px] border border-border-warm" />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="absolute top-1.5 right-1.5 text-[10px] font-semibold bg-white/95 text-terracotta-text px-2 py-0.5 rounded-full shadow"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="atelier-label">Product Name</label>
            <input
              className="atelier-input"
              placeholder="e.g. Rawat Sir Cap, NCC Uniform Set"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Line / Category with "+ Create New Category" */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Line / Category</label>
              <select
                className="atelier-input"
                value={line}
                onChange={(e) => setLine(e.target.value)}
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value={NEW_CATEGORY_VALUE}>+ Create New Category…</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Default Sale Rate (₹)</label>
              <input
                type="number"
                className="atelier-input tabular-nums"
                placeholder="e.g. 550"
                value={saleRateStr}
                onChange={(e) => setSaleRateStr(e.target.value)}
              />
            </div>
          </div>

          {line === NEW_CATEGORY_VALUE && (
            <div className="rounded-xl border border-navy/30 bg-navy-soft/40 p-3 space-y-1.5">
              <label className="atelier-label mb-0 text-navy">New Product Category Name</label>
              <input
                className="atelier-input bg-white"
                placeholder="e.g. NCC Caps, Berets, Blazers, Belts…"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {/* Unit label toggle */}
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-muted font-medium">Measured per:</span>
            {(['pc', 'set'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnitLabel(u)}
                className={`px-3 py-1 rounded-full border font-medium transition ${
                  unitLabel === u
                    ? 'bg-navy text-white border-navy'
                    : 'bg-white text-slate-muted border-border-warm'
                }`}
              >
                1 {u}
              </button>
            ))}
          </div>

          {/* Primary Cloth + Inline "+ Create New Primary Cloth" */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="atelier-label mb-0">Primary Cloth (Cloth Code)</label>
                  <button
                    type="button"
                    onClick={() => setShowNewCloth((v) => !v)}
                    className="text-[11px] font-semibold text-navy hover:underline"
                  >
                    {showNewCloth ? 'Cancel' : '+ New Cloth'}
                  </button>
                </div>
                <select
                  className="atelier-input"
                  value={primaryClothId}
                  onChange={(e) => {
                    if (e.target.value === '__new_cloth__') {
                      setShowNewCloth(true);
                    } else {
                      setPrimaryClothId(e.target.value);
                      setShowNewCloth(false);
                    }
                  }}
                >
                  <option value="">— Select cloth or create new —</option>
                  {fabricItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.clothCode ? `${i.clothCode} — ` : ''}{i.name} (₹{i.weightedAvgRate}/{i.unit})
                    </option>
                  ))}
                  <option value="__new_cloth__">+ Create New Primary Cloth…</option>
                </select>
              </div>
              <div>
                <label className="atelier-label">Qty per 1 {unitLabel}</label>
                <input
                  type="number"
                  step="0.05"
                  className="atelier-input tabular-nums"
                  placeholder="e.g. 0.4 or 1.4"
                  value={clothQtyStr}
                  onChange={(e) => setClothQtyStr(e.target.value)}
                />
              </div>
            </div>

            {showNewCloth && (
              <div className="rounded-xl border border-navy/30 bg-navy-soft/35 p-3 space-y-2.5">
                <div className="text-xs font-bold text-navy">
                  Create New Primary Cloth (auto-added to Store &amp; linked here)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="atelier-label">Cloth Name</label>
                    <input
                      className="atelier-input bg-white"
                      placeholder="e.g. Navy Wool Serge"
                      value={ncName}
                      onChange={(e) => setNcName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="atelier-label">Cloth Code</label>
                    <input
                      className="atelier-input bg-white"
                      placeholder="e.g. NCC-NVY-01"
                      value={ncCode}
                      onChange={(e) => setNcCode(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="atelier-label">Unit</label>
                    <select className="atelier-input bg-white" value={ncUnit} onChange={(e) => setNcUnit(e.target.value as UnitType)}>
                      <option value="meters">meters</option>
                      <option value="kg">kg</option>
                      <option value="rolls">rolls</option>
                      <option value="pcs">pcs</option>
                    </select>
                  </div>
                  <div>
                    <label className="atelier-label">Rate (₹)</label>
                    <input
                      type="number"
                      className="atelier-input bg-white tabular-nums"
                      placeholder="₹/unit"
                      value={ncRateStr}
                      onChange={(e) => setNcRateStr(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="atelier-label">Opening Qty</label>
                    <input
                      type="number"
                      className="atelier-input bg-white tabular-nums"
                      placeholder="0"
                      value={ncQtyStr}
                      onChange={(e) => setNcQtyStr(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={handleCreateInlineCloth}>
                  <Plus className="w-3.5 h-3.5" /> Add Cloth &amp; Select
                </Button>
              </div>
            )}
          </div>

          {/* Extra BOM Components (trims, badges, packing) */}
          <div className="rounded-xl border border-border-warm bg-canvas p-3 space-y-2">
            <div className="text-xs font-bold text-slate-ink">Extra Components / Trims (Optional)</div>
            {extraBomLines.length > 0 && (
              <div className="space-y-1 text-xs">
                {extraBomLines.map((b) => {
                  const inv = inventoryMap.get(b.inventoryItemId);
                  return (
                    <div key={b.id} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-border-warm">
                      <span className="truncate">{inv?.name || b.inventoryItemId} — {b.qtyPerPiece} {b.unit}</span>
                      <button
                        type="button"
                        onClick={() => setExtraBomLines((prev) => prev.filter((x) => x.id !== b.id))}
                        className="text-slate-subtle hover:text-terracotta-text"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {state.inventory.length > 0 && (
              <div className="flex items-center gap-2">
                <select className="atelier-input flex-1 min-h-[36px] text-xs bg-white" value={addBomItemId} onChange={(e) => setAddBomItemId(e.target.value)}>
                  <option value="">Add trim / packing…</option>
                  {state.inventory.map((i) => (
                    <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.05"
                  className="atelier-input w-20 min-h-[36px] text-xs bg-white tabular-nums"
                  placeholder="Qty"
                  value={addBomQtyStr}
                  onChange={(e) => setAddBomQtyStr(e.target.value)}
                />
                <Button type="button" variant="secondary" size="sm" onClick={handleAddExtraBom}>Add</Button>
              </div>
            )}
          </div>

          <div>
            <label className="atelier-label">Design Name</label>
            <input
              className="atelier-input"
              placeholder="e.g. Khaki Parade Pattern v1"
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
            />
          </div>
          <div>
            <label className="atelier-label">Design Notes</label>
            <textarea
              className="atelier-input min-h-[70px]"
              placeholder="Piping, collar style, embroidery position, buttons…"
              value={designNotes}
              onChange={(e) => setDesignNotes(e.target.value)}
            />
          </div>

          <Button variant="primary" className="w-full" onClick={handleSave}>
            {editingId ? 'Save Changes' : 'Save Product to Catalog'}
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
