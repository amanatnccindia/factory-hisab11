import type {
  Bill,
  ERPState,
  InventoryItem,
  OverheadAllocationRule,
  Payment,
  ProductTemplate,
  Project,
  ProjectFee,
  ProjectProductLine,
  SalaryRun,
  SizeGrid,
} from '@/types/erp';

export function sumSizeGrid(sizes: SizeGrid): number {
  return (
    (Number(sizes.XS) || 0) +
    (Number(sizes.S) || 0) +
    (Number(sizes.M) || 0) +
    (Number(sizes.L) || 0) +
    (Number(sizes.XL) || 0) +
    (Number(sizes.XXL) || 0) +
    (Number(sizes.Custom) || 0)
  );
}

export function getItemRemainingStock(item: InventoryItem): number {
  return (
    item.openingQty +
    item.inQty -
    item.issuedQty +
    item.returnedUsableQty -
    item.scrapQty
  );
}

export function getItemStockValue(item: InventoryItem): number {
  return Math.max(0, getItemRemainingStock(item)) * item.weightedAvgRate;
}

export function getItemStockStatus(
  item: InventoryItem
): 'In Stock' | 'Low Stock' | 'Out of Stock' {
  const remaining = getItemRemainingStock(item);
  if (remaining <= 0) return 'Out of Stock';
  if (remaining <= item.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export function getLineRevenueExGst(line: ProjectProductLine): number {
  const gross = line.totalUnits * line.saleRate;
  if (!line.rateIncludesGst || line.gstRatePct <= 0) {
    return gross;
  }
  return gross / (1 + line.gstRatePct / 100);
}

export function getLineGstAmount(line: ProjectProductLine, gstMode: Project['gstMode']): number {
  if (gstMode === 'Ex-GST' || line.gstRatePct <= 0) return 0;
  const exGst = getLineRevenueExGst(line);
  return exGst * (line.gstRatePct / 100);
}

export function getLineRevenueInclGst(line: ProjectProductLine, gstMode: Project['gstMode']): number {
  return getLineRevenueExGst(line) + getLineGstAmount(line, gstMode);
}

export function getPlannedStandardUnitCost(
  product: ProductTemplate,
  inventoryMap: Map<string, InventoryItem>
): { materialCost: number; feeCost: number; totalCost: number; fabricMeters: number } {
  let materialCost = 0;
  let fabricMeters = 0;
  for (const bom of product.bomLines) {
    const item = inventoryMap.get(bom.inventoryItemId);
    const rate =
      bom.unitRate !== undefined && bom.unitRate > 0
        ? bom.unitRate
        : item
        ? item.weightedAvgRate
        : 0;
    materialCost += bom.qtyPerPiece * rate;
    if (bom.group === 'fabric' && (bom.unit === 'meters' || bom.unit === 'rolls')) {
      fabricMeters += bom.qtyPerPiece;
    }
  }
  const feeCost = product.defaultFees.reduce((acc, f) => acc + f.ratePerPiece, 0);
  return {
    materialCost,
    feeCost,
    totalCost: materialCost + feeCost,
    fabricMeters,
  };
}

export interface WastageReconciliationRow {
  usageId: string;
  date: string;
  projectId: string;
  projectProductId: string;
  productName: string;
  inventoryItemId: string;
  itemName: string;
  unit: string;
  group: string;
  unitRate: number;
  issuedQty: number;
  usableReturnedQty: number;
  netUsed: number;
  finalGoodPcs: number;
  rejectedPcs: number;
  plannedAvg: number;
  actualAvg: number;
  variancePerPc: number;
  plannedTotalQty: number;
  wastageQty: number;
  explicitScrapQty: number;
  wastagePct: number;
  standardCost: number;
  actualConsumedCost: number;
  wastageCost: number;
  status: 'Within Target' | 'Watch' | 'Over-Wastage Alert' | 'Pending Output';
}

export function calculateUsageRow(params: {
  usageId: string;
  date: string;
  projectId: string;
  projectProductId: string;
  productName: string;
  item: InventoryItem;
  issuedQty: number;
  usableReturnedQty: number;
  explicitScrapQty: number;
  finalGoodPcs: number;
  rejectedPcs: number;
  plannedAvg: number;
  wastageThresholdPct: number;
}): WastageReconciliationRow {
  const {
    usageId,
    date,
    projectId,
    projectProductId,
    productName,
    item,
    issuedQty,
    usableReturnedQty,
    explicitScrapQty,
    finalGoodPcs,
    rejectedPcs,
    plannedAvg,
    wastageThresholdPct,
  } = params;

  const netUsed = Math.max(0, issuedQty - usableReturnedQty);
  const actualAvg = finalGoodPcs > 0 ? netUsed / finalGoodPcs : 0;
  const variancePerPc = finalGoodPcs > 0 ? actualAvg - plannedAvg : 0;
  const plannedTotalQty = plannedAvg * finalGoodPcs;
  const overuseQty = finalGoodPcs > 0 ? netUsed - plannedTotalQty : 0;
  const wastageQty = Math.max(0, overuseQty) + Math.max(0, explicitScrapQty);
  const wastagePct =
    plannedTotalQty > 0 ? ((Math.max(0, overuseQty)) / plannedTotalQty) * 100 : 0;

  // Accounting invariant: standardCost + varianceCost === actualConsumedCost
  const standardCost = plannedTotalQty * item.weightedAvgRate;
  const actualConsumedCost = netUsed * item.weightedAvgRate;
  const wastageCost = Math.max(0, actualConsumedCost - standardCost);

  let status: WastageReconciliationRow['status'] = 'Within Target';
  if (finalGoodPcs <= 0) {
    status = 'Pending Output';
  } else if (wastagePct > wastageThresholdPct) {
    status = 'Over-Wastage Alert';
  } else if (wastagePct > wastageThresholdPct * 0.6) {
    status = 'Watch';
  }

  return {
    usageId,
    date,
    projectId,
    projectProductId,
    productName,
    inventoryItemId: item.id,
    itemName: item.name,
    unit: item.unit,
    group: item.group,
    unitRate: item.weightedAvgRate,
    issuedQty,
    usableReturnedQty,
    netUsed,
    finalGoodPcs,
    rejectedPcs,
    plannedAvg,
    actualAvg,
    variancePerPc,
    plannedTotalQty,
    wastageQty,
    explicitScrapQty,
    wastagePct,
    standardCost,
    actualConsumedCost,
    wastageCost,
    status,
  };
}

export function getBillGrossSubtotal(bill: Bill): number {
  return bill.items.reduce((sum, item) => sum + item.qty * item.rate, 0);
}

export function getBillGrossTotal(bill: Bill): number {
  return getBillGrossSubtotal(bill) + (bill.gstAmount || 0);
}

export function getBillDeductionsTotal(bill: Bill): number {
  return bill.deductions.reduce((sum, d) => sum + d.amount, 0);
}

export function getBillNetPayable(bill: Bill): number {
  return Math.max(0, getBillGrossTotal(bill) - getBillDeductionsTotal(bill));
}

export function getBillPaidTotal(billId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.targetType === 'bill' && p.targetId === billId)
    .reduce((sum, p) => sum + p.amount, 0);
}

export function getBillBalanceDue(bill: Bill, payments: Payment[]): number {
  return Math.max(0, getBillNetPayable(bill) - getBillPaidTotal(bill.id, payments));
}

export function getBillStatus(
  bill: Bill,
  payments: Payment[],
  todayStr: string
): 'Paid' | 'Partial' | 'Unpaid' | 'Overdue' {
  const net = getBillNetPayable(bill);
  const paid = getBillPaidTotal(bill.id, payments);
  const balance = Math.max(0, net - paid);
  if (balance <= 0.01) return 'Paid';
  if (bill.dueDate && bill.dueDate < todayStr) return 'Overdue';
  if (paid > 0) return 'Partial';
  return 'Unpaid';
}

export function getProjectFeeAmount(fee: ProjectFee): number {
  if (fee.flatOverride !== undefined && fee.flatOverride > 0) {
    return fee.flatOverride;
  }
  return fee.qty * fee.rate;
}

export function getSalaryGross(run: SalaryRun, monthlySalary: number): number {
  const base = run.workingDays > 0 ? (monthlySalary * run.daysPresent) / run.workingDays : monthlySalary;
  return base + run.overtimeAmount + run.bonusAmount;
}

export function getSalaryNetPayable(run: SalaryRun, monthlySalary: number): number {
  const gross = getSalaryGross(run, monthlySalary);
  return Math.max(0, gross - run.advanceDeduction - run.otherDeduction);
}

export interface ProjectFinancialSummary {
  projectId: string;
  projectCode: string;
  totalUnits: number;
  finalGoodUnits: number;
  rejectedUnits: number;
  packedUnits: number;
  fabricRequiredMeters: number;
  revenueExGst: number;
  revenueInclGst: number;
  gstTotal: number;
  plannedMaterialCost: number; // BOM * ordered units
  standardMaterialCost: number; // BOM * final good units (or ordered if not logged yet)
  actualConsumedMaterialCost: number;
  materialVarianceCost: number; // Actual consumed - Standard
  rejectedSalvageNetLoss: number;
  wastageAndOveruseLoss: number; // materialVariance + rejectedSalvageNetLoss
  invariantCheckDiff: number; // standard + materialVariance - actualConsumed === 0
  wastagePct: number;
  jobWorkFees: number;
  pieceRateLabor: number;
  directExpenses: number;
  grossProfit: number;
  grossMarginPct: number;
  allocatedOverhead: number;
  netProfit: number;
  netMarginPct: number;
  hasOverWastage: boolean;
  reconciliationRows: WastageReconciliationRow[];
  estimatedStandardCostOnly: boolean;
}

export function computeProjectFinancials(
  project: Project,
  state: ERPState,
  allocationRule: OverheadAllocationRule = state.settings.defaultOverheadRule
): ProjectFinancialSummary {
  const inventoryMap = new Map(state.inventory.map((i) => [i.id, i]));
  const productMap = new Map(state.products.map((p) => [p.id, p]));

  let totalUnits = 0;
  let finalGoodUnits = 0;
  let rejectedUnits = 0;
  let packedUnits = 0;
  let fabricRequiredMeters = 0;
  let revenueExGst = 0;
  let gstTotal = 0;
  let plannedMaterialCost = 0;
  let rejectedSalvageNetLoss = 0;

  for (const line of project.products) {
    totalUnits += line.totalUnits;
    finalGoodUnits += line.qcPassedQty;
    rejectedUnits += line.rejectedQty;
    packedUnits += line.packedQty;
    revenueExGst += getLineRevenueExGst(line);
    gstTotal += getLineGstAmount(line, project.gstMode);

    const tpl = productMap.get(line.productId);
    if (tpl) {
      const std = getPlannedStandardUnitCost(tpl, inventoryMap);
      plannedMaterialCost += std.materialCost * line.totalUnits;
      fabricRequiredMeters += std.fabricMeters * line.totalUnits;
      if (line.rejectedQty > 0) {
        rejectedSalvageNetLoss += Math.max(
          0,
          line.rejectedQty * (std.totalCost - (line.salvageValuePerRejected || 0))
        );
      }
    }
  }

  // Reconciliation rows from productionUsage
  const projectUsage = state.productionUsage.filter((u) => u.projectId === project.id);
  const reconciliationRows: WastageReconciliationRow[] = [];

  for (const entry of projectUsage) {
    const line = project.products.find((p) => p.id === entry.projectProductId);
    const tpl = line ? productMap.get(line.productId) : undefined;
    const item = inventoryMap.get(entry.inventoryItemId);
    if (!item) continue;
    const bom = tpl?.bomLines.find((b) => b.inventoryItemId === item.id);
    const plannedAvg = bom ? bom.qtyPerPiece : 0;
    const fg = line ? line.qcPassedQty : 0;
    const rej = line ? line.rejectedQty : 0;

    reconciliationRows.push(
      calculateUsageRow({
        usageId: entry.id,
        date: entry.date,
        projectId: project.id,
        projectProductId: entry.projectProductId,
        productName: tpl?.name || 'Custom Product',
        item,
        issuedQty: entry.issuedQty,
        usableReturnedQty: entry.usableReturnedQty,
        explicitScrapQty: entry.explicitScrapQty,
        finalGoodPcs: fg,
        rejectedPcs: rej,
        plannedAvg,
        wastageThresholdPct: state.settings.wastageAlertThresholdPct,
      })
    );
  }

  // Material cost accounting invariant (Zero double-counting)
  let standardMaterialCost = 0;
  let actualConsumedMaterialCost = 0;
  let materialVarianceCost = 0;
  let estimatedStandardCostOnly = false;

  if (reconciliationRows.length > 0 && reconciliationRows.some((r) => r.finalGoodPcs > 0)) {
    // Include logged items exactly: Standard + Variance === Actual Consumed
    const loggedKeys = new Set(
      reconciliationRows.map((r) => `${r.projectProductId}:${r.inventoryItemId}`)
    );

    for (const r of reconciliationRows) {
      if (r.finalGoodPcs > 0) {
        standardMaterialCost += r.standardCost;
        actualConsumedMaterialCost += r.actualConsumedCost;
        materialVarianceCost += r.actualConsumedCost - r.standardCost;
      }
    }

    // For unlogged BOM items on lines that have production, count them at standard (0 variance)
    for (const line of project.products) {
      const tpl = productMap.get(line.productId);
      if (!tpl) continue;
      const basisQty = line.qcPassedQty > 0 ? line.qcPassedQty : line.totalUnits;
      for (const bom of tpl.bomLines) {
        const key = `${line.id}:${bom.inventoryItemId}`;
        if (loggedKeys.has(key)) continue;
        const item = inventoryMap.get(bom.inventoryItemId);
        const rate = item ? item.weightedAvgRate : 0;
        const std = bom.qtyPerPiece * basisQty * rate;
        standardMaterialCost += std;
        actualConsumedMaterialCost += std;
      }
    }
  } else {
    // No finished output logged yet: use planned standard cost cleanly
    standardMaterialCost = plannedMaterialCost;
    actualConsumedMaterialCost = plannedMaterialCost;
    materialVarianceCost = 0;
    estimatedStandardCostOnly = true;
  }

  const wastageAndOveruseLoss = Math.max(0, materialVarianceCost) + rejectedSalvageNetLoss;
  const invariantCheckDiff = Math.abs(
    standardMaterialCost + materialVarianceCost - actualConsumedMaterialCost
  );
  const wastagePct =
    standardMaterialCost > 0
      ? (Math.max(0, materialVarianceCost) / standardMaterialCost) * 100
      : 0;

  // Product / Job-work fees
  const jobWorkFees = state.projectFees
    .filter((f) => f.projectId === project.id)
    .reduce((sum, f) => sum + getProjectFeeAmount(f), 0);

  // Piece-rate karigar labor
  const pieceRateLabor = state.pieceRateLogs
    .filter((l) => l.projectId === project.id)
    .reduce((sum, l) => sum + l.qty * l.rate, 0);

  // Direct expenses tagged to project
  const directExpenses = state.expenses
    .filter((e) => e.projectId === project.id)
    .reduce((sum, e) => sum + e.amount, 0);

  // Gross Profit strictly uses Actual Consumed Material (never adds wastage twice!)
  const grossProfit =
    revenueExGst -
    actualConsumedMaterialCost -
    jobWorkFees -
    pieceRateLabor -
    directExpenses;

  const grossMarginPct = revenueExGst > 0 ? (grossProfit / revenueExGst) * 100 : 0;

  // Overhead & fixed salaries pool
  const totalOverheadPool =
    state.expenses.filter((e) => !e.projectId).reduce((sum, e) => sum + e.amount, 0) +
    state.salaryRuns.reduce((sum, run) => {
      const emp = state.employees.find((e) => e.id === run.employeeId);
      return sum + getSalaryNetPayable(run, emp?.monthlySalary || 0);
    }, 0);

  let allocatedOverhead = 0;
  if (allocationRule !== 'None' && totalOverheadPool > 0) {
    if (allocationRule === 'Revenue Share') {
      const totalRev = state.projects.reduce(
        (sum, p) => sum + p.products.reduce((s, l) => s + getLineRevenueExGst(l), 0),
        0
      );
      if (totalRev > 0) {
        allocatedOverhead = totalOverheadPool * (revenueExGst / totalRev);
      }
    } else if (allocationRule === 'Units') {
      const allUnits = state.projects.reduce(
        (sum, p) => sum + p.products.reduce((s, l) => s + l.totalUnits, 0),
        0
      );
      if (allUnits > 0) {
        allocatedOverhead = totalOverheadPool * (totalUnits / allUnits);
      }
    }
  }

  const netProfit = grossProfit - allocatedOverhead;
  const netMarginPct = revenueExGst > 0 ? (netProfit / revenueExGst) * 100 : 0;
  const hasOverWastage = reconciliationRows.some(
    (r) => r.status === 'Over-Wastage Alert'
  );

  return {
    projectId: project.id,
    projectCode: project.code,
    totalUnits,
    finalGoodUnits,
    rejectedUnits,
    packedUnits,
    fabricRequiredMeters,
    revenueExGst,
    revenueInclGst: revenueExGst + gstTotal,
    gstTotal,
    plannedMaterialCost,
    standardMaterialCost,
    actualConsumedMaterialCost,
    materialVarianceCost,
    rejectedSalvageNetLoss,
    wastageAndOveruseLoss,
    invariantCheckDiff,
    wastagePct,
    jobWorkFees,
    pieceRateLabor,
    directExpenses,
    grossProfit,
    grossMarginPct,
    allocatedOverhead,
    netProfit,
    netMarginPct,
    hasOverWastage,
    reconciliationRows,
    estimatedStandardCostOnly,
  };
}

export interface PackingRemainingSummary {
  inventoryItemId: string;
  name: string;
  specOrSize: string;
  unit: string;
  remainingQty: number;
  issuedToActive: number;
  usedForPacked: number;
  remainingOnFloor: number;
  estGarmentsCanPack: number;
  status: 'Ready' | 'Low' | 'Shortage';
}

export function computePackingRemaining(
  project: Project,
  state: ERPState
): PackingRemainingSummary[] {
  const productMap = new Map(state.products.map((p) => [p.id, p]));
  const packingItems = state.inventory.filter((i) => i.group === 'packing');
  const results: PackingRemainingSummary[] = [];

  for (const item of packingItems) {
    // Calculate how many units per garment are needed across this project's products
    let neededPerPackTotal = 0;
    let usedForPacked = 0;
    let lineCount = 0;

    for (const line of project.products) {
      const tpl = productMap.get(line.productId);
      const bom = tpl?.bomLines.find(
        (b) => b.inventoryItemId === item.id && b.group === 'packing'
      );
      if (bom) {
        neededPerPackTotal += bom.qtyPerPiece;
        usedForPacked += bom.qtyPerPiece * line.packedQty;
        lineCount += 1;
      }
    }

    if (lineCount === 0) continue;

    const avgNeededPerPc = neededPerPackTotal / lineCount;
    const issuedToActive = state.productionUsage
      .filter((u) => u.projectId === project.id && u.inventoryItemId === item.id)
      .reduce((s, u) => s + Math.max(0, u.issuedQty - u.usableReturnedQty), 0);

    const remainingQty = getItemRemainingStock(item);
    const remainingOnFloor = Math.max(0, issuedToActive - usedForPacked);
    const estGarmentsCanPack =
      avgNeededPerPc > 0
        ? Math.floor((remainingQty + remainingOnFloor) / avgNeededPerPc)
        : 0;

    const totalRemainingUnitsToPack = project.products.reduce(
      (s, l) => s + Math.max(0, l.totalUnits - l.packedQty),
      0
    );

    let status: PackingRemainingSummary['status'] = 'Ready';
    if (remainingQty <= 0 && remainingOnFloor <= 0) {
      status = 'Shortage';
    } else if (estGarmentsCanPack < totalRemainingUnitsToPack || remainingQty <= item.reorderLevel) {
      status = 'Low';
    }

    results.push({
      inventoryItemId: item.id,
      name: item.name,
      specOrSize: item.specOrSize,
      unit: item.unit,
      remainingQty,
      issuedToActive,
      usedForPacked,
      remainingOnFloor,
      estGarmentsCanPack,
      status,
    });
  }

  return results;
}

export function getStoreEstimatedGarmentsReadyToPack(state: ERPState): number {
  const polybags = state.inventory.filter(
    (i) => i.group === 'packing' && i.name.toLowerCase().includes('polybag')
  );
  if (polybags.length === 0) return 0;
  return polybags.reduce((sum, item) => sum + Math.max(0, getItemRemainingStock(item)), 0);
}
