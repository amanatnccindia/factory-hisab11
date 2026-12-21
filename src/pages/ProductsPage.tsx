import React, { useMemo, useState } from 'react';
import { Calculator, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { getItemRemainingStock, getPlannedStandardUnitCost } from '@/lib/calculations';
import { formatINR, formatQty, generateId } from '@/lib/format';
import { Badge, Button, Card, PageHeader, SheetModal } from '@/components/ui/Atelier';

export const ProductsPage: React.FC = () => {
  const { state, addProductTemplate, deleteProductTemplate } = useERP();
  const inventoryMap = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [designName, setDesignName] = useState('');
  const [designNotes, setDesignNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [line, setLine] = useState<'Tracksuits' | 'Uniforms' | 'T-Shirts' | 'Custom'>('Custom');
  const [saleRate, setSaleRate] = useState(550);
  const [primaryClothId, setPrimaryClothId] = useState(state.inventory[0]?.id || '');
  const [clothQtyPerPc, setClothQtyPerPc] = useState(1.4);

  // Requirement Calculator state
  const [calcProductId, setCalcProductId] = useState(state.products[0]?.id || '');
  const [calcQty, setCalcQty] = useState(500);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAdd = () => {
    if (!name.trim()) return;
    const cloth = inventoryMap.get(primaryClothId);
    addProductTemplate({
      code: `VL-${line.slice(0, 2).toUpperCase()}-${String(state.products.length + 1).padStart(2, '0')}`,
      name: name.trim(),
      line,
      unitLabel: line === 'T-Shirts' ? 'pc' : 'set',
      description: designNotes || 'Custom garment template with image, design notes, and component BOM.',
      designName: designName.trim() || `${name.trim()} Design v1`,
      designNotes: designNotes.trim(),
      imageUrl: imageUrl || undefined,
      defaultSaleRate: saleRate,
      bomLines: cloth
        ? [
            {
              id: generateId('bm'),
              inventoryItemId: cloth.id,
              group: cloth.group,
              qtyPerPiece: clothQtyPerPc,
              unit: cloth.unit,
              wastageAllowancePct: 2.5,
            },
          ]
        : [],
      defaultFees: [
        { id: generateId('df'), operation: 'Cutting', ratePerPiece: 18 },
        { id: generateId('df'), operation: 'Stitching', ratePerPiece: 90 },
      ],
    });
    setOpen(false);
    setName('');
    setDesignName('');
    setDesignNotes('');
    setImageUrl('');
  };

  const calcProduct = state.products.find((p) => p.id === calcProductId) || state.products[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products & Designs"
        subtitle="Product catalog with images, design details, cloth codes, component BOMs, and automatic quantity calculator."
        actions={
          <Button variant="primary" onClick={() => setOpen(true)}>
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
                <h2 className="text-sm font-bold text-navy">Quick Component Requirement Calculator</h2>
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
                min={1}
                className="atelier-input w-24 min-h-[38px] text-xs tabular-nums"
                value={calcQty}
                onChange={(e) => setCalcQty(Math.max(1, Number(e.target.value) || 0))}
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

      {/* Product Cards with Images, Designs & Cloth Codes */}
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
              {/* Product Image */}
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
                <button
                  type="button"
                  onClick={() => deleteProductTemplate(prod.id)}
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-terracotta-bg text-slate-subtle hover:text-terracotta-text flex items-center justify-center shadow-sm transition"
                  title="Delete product"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-4 flex-1 flex flex-col space-y-3">
                <div>
                  <h2 className="text-lg font-bold text-navy">{prod.name}</h2>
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
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add Product Modal with Image Upload + Cloth Code */}
      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add New Product"
        subtitle="Upload product image, add design notes, and link primary cloth code."
      >
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Product Image</label>
            <label className="flex items-center justify-center gap-2 rounded-[10px] border border-dashed border-border-strong bg-canvas p-4 cursor-pointer hover:bg-linen/60 transition text-xs text-slate-muted">
              <Upload className="w-4 h-4 text-brass-dark" />
              <span>{imageUrl ? 'Image attached — tap to change' : 'Upload photo (JPG/PNG)'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            {imageUrl && (
              <img src={imageUrl} alt="Preview" className="mt-2 h-28 w-full object-cover rounded-[10px] border border-border-warm" />
            )}
          </div>
          <div>
            <label className="atelier-label">Product Name</label>
            <input className="atelier-input" placeholder="e.g. NCC Uniform Set" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Line / Category</label>
              <select className="atelier-input" value={line} onChange={(e) => setLine(e.target.value as typeof line)}>
                <option value="Tracksuits">Tracksuits</option>
                <option value="Uniforms">Uniforms</option>
                <option value="T-Shirts">T-Shirts</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Default Sale Rate (₹)</label>
              <input type="number" className="atelier-input tabular-nums" value={saleRate} onChange={(e) => setSaleRate(Number(e.target.value) || 0)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Primary Cloth (with Cloth Code)</label>
              <select className="atelier-input" value={primaryClothId} onChange={(e) => setPrimaryClothId(e.target.value)}>
                {state.inventory.filter((i) => i.group === 'fabric').map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.clothCode ? `${i.clothCode} — ` : ''}{i.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="atelier-label">Qty per 1 Piece</label>
              <input type="number" step="0.05" className="atelier-input tabular-nums" value={clothQtyPerPc} onChange={(e) => setClothQtyPerPc(Number(e.target.value) || 1)} />
            </div>
          </div>
          <div>
            <label className="atelier-label">Design Name</label>
            <input className="atelier-input" placeholder="e.g. Khaki Parade Pattern v1" value={designName} onChange={(e) => setDesignName(e.target.value)} />
          </div>
          <div>
            <label className="atelier-label">Design Notes</label>
            <textarea className="atelier-input min-h-[70px]" placeholder="Piping, collar style, embroidery position, buttons…" value={designNotes} onChange={(e) => setDesignNotes(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={handleAdd}>Save Product to Catalog</Button>
        </div>
      </SheetModal>
    </div>
  );
};
