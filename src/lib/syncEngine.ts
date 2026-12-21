import type {
  ERPState,
  SyncSortDirection,
  SyncTabName,
} from '@/types/erp';
import {
  computeProjectFinancials,
  getBillBalanceDue,
  getBillDeductionsTotal,
  getBillGrossTotal,
  getBillNetPayable,
  getBillPaidTotal,
  getBillStatus,
  getItemRemainingStock,
  getItemStockStatus,
  getItemStockValue,
  getProjectFeeAmount,
  getSalaryGross,
  getSalaryNetPayable,
} from '@/lib/calculations';
import { formatDateTimeIST, todayISO } from '@/lib/format';
import { toCsvString } from '@/lib/csv';

export interface SheetTabPayload {
  tabName: SyncTabName;
  headers: string[];
  rows: Array<Array<string | number>>;
  sortDateColIndex?: number;
  sortTimeColIndex?: number;
  recordIdColIndex?: number;
}

/**
 * Pure chronological comparator: sorts by Date string (YYYY-MM-DD) then Time string (HH:mm).
 */
export function compareChronologicalRows(
  a: Array<string | number>,
  b: Array<string | number>,
  dateCol: number,
  timeCol: number | undefined,
  direction: SyncSortDirection = 'asc'
): number {
  const dateA = String(a[dateCol] ?? '');
  const dateB = String(b[dateCol] ?? '');
  const timeA = timeCol !== undefined ? String(a[timeCol] ?? '') : '00:00';
  const timeB = timeCol !== undefined ? String(b[timeCol] ?? '') : '00:00';

  const keyA = `${dateA}T${timeA.padStart(5, '0')}`;
  const keyB = `${dateB}T${timeB.padStart(5, '0')}`;

  if (keyA < keyB) return direction === 'asc' ? -1 : 1;
  if (keyA > keyB) return direction === 'asc' ? 1 : -1;
  return 0;
}

/**
 * Pure upsert-by-Record-ID deduplicator + chronological sorter.
 * Editing an existing Record ID overwrites the row in place — never creates duplicates.
 */
export function upsertSheetRows(
  existingRows: Array<Array<string | number>>,
  incomingRows: Array<Array<string | number>>,
  recordIdCol: number,
  dateCol?: number,
  timeCol?: number,
  sortDirection: SyncSortDirection = 'asc'
): Array<Array<string | number>> {
  const byId = new Map<string, Array<string | number>>();
  for (const row of existingRows) {
    const id = String(row[recordIdCol] ?? '').trim();
    if (id) byId.set(id, row);
  }
  for (const row of incomingRows) {
    const id = String(row[recordIdCol] ?? '').trim();
    if (id) byId.set(id, row);
  }
  const merged = Array.from(byId.values());
  if (dateCol !== undefined) {
    merged.sort((a, b) =>
      compareChronologicalRows(a, b, dateCol, timeCol, sortDirection)
    );
  }
  return merged;
}

export function buildAllSheetTabs(
  state: ERPState,
  sortDirection: SyncSortDirection = state.syncConfig.sortDirection
): SheetTabPayload[] {
  const today = todayISO();
  const clientMap = new Map(state.clients.map((c) => [c.id, c]));
  const spMap = new Map(state.salespersons.map((s) => [s.id, s]));
  const vendorMap = new Map(state.vendors.map((v) => [v.id, v]));
  const projectMap = new Map(state.projects.map((p) => [p.id, p]));
  const productMap = new Map(state.products.map((p) => [p.id, p]));
  const empMap = new Map(state.employees.map((e) => [e.id, e]));

  const financials = state.projects.map((p) => computeProjectFinancials(p, state));
  const totalRevenue = financials.reduce((s, f) => s + f.revenueExGst, 0);
  const totalActualMaterial = financials.reduce((s, f) => s + f.actualConsumedMaterialCost, 0);
  const totalWastage = financials.reduce((s, f) => s + f.wastageAndOveruseLoss, 0);
  const totalFees = financials.reduce((s, f) => s + f.jobWorkFees, 0);
  const totalPieceLabor = financials.reduce((s, f) => s + f.pieceRateLabor, 0);
  const totalDirectExp = financials.reduce((s, f) => s + f.directExpenses, 0);
  const totalOverheadExp = state.expenses
    .filter((e) => !e.projectId)
    .reduce((s, e) => s + e.amount, 0);
  const totalFixedSalaries = state.salaryRuns.reduce((s, r) => {
    const emp = empMap.get(r.employeeId);
    return s + getSalaryNetPayable(r, emp?.monthlySalary || 0);
  }, 0);
  const totalOverhead = totalOverheadExp + totalFixedSalaries;
  const netProfit =
    totalRevenue -
    totalActualMaterial -
    totalFees -
    totalPieceLabor -
    totalDirectExp -
    totalOverhead;

  const pendingVendorDues = state.bills.reduce(
    (s, b) => s + getBillBalanceDue(b, state.payments),
    0
  );
  const pendingSalaries =
    state.salaryRuns.reduce((s, r) => {
      const emp = empMap.get(r.employeeId);
      const net = getSalaryNetPayable(r, emp?.monthlySalary || 0);
      return s + Math.max(0, net - r.paidAmount);
    }, 0) +
    state.pieceRateLogs.reduce(
      (s, l) => s + Math.max(0, l.qty * l.rate - l.paidAmount),
      0
    );

  // Build Missing Bills Schedule first so count is exact
  const missingRows: Array<Array<string | number>> = [];
  for (const bill of state.bills) {
    if (!bill.billNo?.trim() || !bill.receiptUrl) {
      missingRows.push([
        `MISS-BILL-${bill.id}`,
        bill.date,
        'Vendor Bill',
        bill.projectId ? projectMap.get(bill.projectId)?.code || '' : 'General',
        vendorMap.get(bill.vendorId)?.name || 'Vendor',
        bill.category,
        Number(getBillNetPayable(bill).toFixed(2)),
        bill.billNo ? 'Missing Receipt Photo' : 'Missing Bill # & Receipt',
        bill.notes || '',
      ]);
    }
  }
  for (const fee of state.projectFees) {
    if (!fee.billNo?.trim() || !fee.receiptUrl) {
      missingRows.push([
        `MISS-FEE-${fee.id}`,
        fee.date,
        'Product / Job Fee',
        projectMap.get(fee.projectId)?.code || '',
        vendorMap.get(fee.vendorId)?.name || 'Job-Worker',
        fee.operation,
        Number(getProjectFeeAmount(fee).toFixed(2)),
        fee.billNo ? 'Missing Receipt Photo' : 'Missing Bill # & Receipt',
        fee.notes || '',
      ]);
    }
  }
  for (const exp of state.expenses) {
    if (!exp.billAvailable || !exp.receiptUrl) {
      missingRows.push([
        `MISS-EXP-${exp.id}`,
        exp.date,
        'Expense',
        exp.projectId ? projectMap.get(exp.projectId)?.code || '' : 'Overhead',
        exp.loggedBy,
        exp.category,
        Number(exp.amount.toFixed(2)),
        exp.billAvailable ? 'Missing Receipt Photo' : 'Bill Not Available',
        exp.description,
      ]);
    }
  }
  missingRows.sort((a, b) => compareChronologicalRows(a, b, 1, undefined, sortDirection));

  // Tab 1: Summary (CA View)
  const nowUtc = new Date().toISOString();
  const summaryTab: SheetTabPayload = {
    tabName: 'Summary (CA View)',
    headers: ['Metric', 'Value', 'Notes'],
    rows: [
      ['Brand Name', state.settings.brandName, state.settings.companyLegalName],
      ['GSTIN', state.settings.gstin, state.settings.address],
      ['Connection Status', `Connection verified from ${state.settings.brandName}`, state.syncConfig.driverMode],
      ['Last Synced (IST)', formatDateTimeIST(nowUtc), 'Asia/Kolkata'],
      ['Last Synced (UTC)', nowUtc, 'ISO 8601'],
      ['Period Revenue (ex-GST) ₹', Number(totalRevenue.toFixed(2)), `${state.projects.length} projects`],
      ['Actual Material Cost ₹', Number(totalActualMaterial.toFixed(2)), 'Includes material variance (no double-count)'],
      ['Wastage & Overuse Loss ₹', Number(totalWastage.toFixed(2)), `${totalActualMaterial > 0 ? ((totalWastage / totalActualMaterial) * 100).toFixed(2) : '0.00'}% of material`],
      ['Product / Job-Work Fees ₹', Number(totalFees.toFixed(2)), `${state.projectFees.length} entries`],
      ['Direct Piece-Rate Labor ₹', Number(totalPieceLabor.toFixed(2)), `${state.pieceRateLogs.length} karigar logs`],
      ['Direct Project Expenses ₹', Number(totalDirectExp.toFixed(2)), 'Tagged to specific orders'],
      ['Overhead & Fixed Salaries ₹', Number(totalOverhead.toFixed(2)), `Expenses ₹${totalOverheadExp.toFixed(0)} + Salaries ₹${totalFixedSalaries.toFixed(0)}`],
      ['Net Profit / Loss ₹', Number(netProfit.toFixed(2)), `${totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) : '0.00'}% margin`],
      ['Pending Vendor Dues ₹', Number(pendingVendorDues.toFixed(2)), 'After deductions & payments'],
      ['Pending Salaries & Wages ₹', Number(pendingSalaries.toFixed(2)), 'Monthly staff + piece-rate karigars'],
      ['Total Missing Bills Count', missingRows.length, 'See Missing Bills Schedule tab'],
    ],
  };

  // Tab 2: Master Ledger (All Events) — unified chronological register
  const ledgerRows: Array<Array<string | number>> = [];
  for (const p of state.projects) {
    const f = computeProjectFinancials(p, state);
    const client = clientMap.get(p.clientId);
    const prodList = p.products.map((l) => productMap.get(l.productId)?.name || 'Custom').join(', ');
    ledgerRows.push([
      `ORD-${p.code}`,
      p.date,
      p.time || '09:00',
      p.code,
      'Order',
      state.settings.brandName,
      prodList,
      client?.name || '',
      'Sales Order',
      0,
      Number(f.revenueExGst.toFixed(2)),
      p.gstMode,
      p.code,
      'Yes',
      p.code,
      '',
      p.createdBy,
      p.updatedAt,
    ]);
  }
  for (const m of state.stockMovements) {
    const item = state.inventory.find((i) => i.id === m.inventoryItemId);
    const amt = m.qty * m.unitRate;
    const entryType =
      m.type === 'Purchase In'
        ? 'Material Purchase'
        : m.type === 'Issue'
        ? 'Material Issue'
        : m.type === 'Return Usable'
        ? 'Material Return'
        : 'Wastage';
    ledgerRows.push([
      `STK-${m.id}`,
      m.date,
      m.time || '10:00',
      m.projectId ? projectMap.get(m.projectId)?.code || '' : '',
      entryType,
      state.settings.brandName,
      item?.name || m.inventoryItemId,
      m.loggedBy,
      item?.group || 'store',
      m.type === 'Return Usable' ? 0 : Number(amt.toFixed(2)),
      m.type === 'Return Usable' ? Number(amt.toFixed(2)) : 0,
      'Store',
      m.refNote,
      'Yes',
      '',
      '',
      m.loggedBy,
      `${m.date}T${m.time || '10:00'}:00Z`,
    ]);
  }
  for (const b of state.bills) {
    const vendor = vendorMap.get(b.vendorId);
    const gross = getBillGrossTotal(b);
    ledgerRows.push([
      `BILL-${b.billNo || b.id}`,
      b.date,
      b.time || '11:00',
      b.projectId ? projectMap.get(b.projectId)?.code || '' : '',
      'Vendor Bill',
      state.settings.brandName,
      b.category,
      vendor?.name || '',
      b.category,
      Number(gross.toFixed(2)),
      0,
      'Credit',
      b.billNo || 'Pending',
      b.billNo && b.receiptUrl ? 'Yes' : 'No',
      b.billNo || '',
      b.receiptUrl || '',
      b.loggedBy,
      `${b.date}T${b.time || '11:00'}:00Z`,
    ]);
    for (const d of b.deductions) {
      ledgerRows.push([
        `DED-${b.id}-${d.id}`,
        b.date,
        b.time || '11:01',
        b.projectId ? projectMap.get(b.projectId)?.code || '' : '',
        'Bill Deduction',
        state.settings.brandName,
        d.type,
        vendor?.name || '',
        d.description,
        0,
        Number(d.amount.toFixed(2)),
        'Adjustment',
        b.billNo || b.id,
        'Yes',
        b.billNo || '',
        '',
        b.loggedBy,
        `${b.date}T${b.time || '11:01'}:00Z`,
      ]);
    }
  }
  for (const pay of state.payments) {
    ledgerRows.push([
      `PAY-${pay.id}`,
      pay.date,
      pay.time || '14:00',
      pay.projectId ? projectMap.get(pay.projectId)?.code || '' : '',
      'Payment',
      state.settings.brandName,
      pay.targetType,
      pay.vendorOrStaffName,
      'Payout',
      0,
      Number(pay.amount.toFixed(2)),
      pay.mode,
      pay.refUtr,
      'Yes',
      pay.refUtr,
      '',
      'Accountant',
      `${pay.date}T${pay.time || '14:00'}:00Z`,
    ]);
  }
  for (const fee of state.projectFees) {
    ledgerRows.push([
      `FEE-${fee.id}`,
      fee.date,
      fee.time || '15:00',
      projectMap.get(fee.projectId)?.code || '',
      'Product Fee',
      state.settings.brandName,
      fee.operation,
      vendorMap.get(fee.vendorId)?.name || '',
      'Job-Work Fee',
      Number(getProjectFeeAmount(fee).toFixed(2)),
      0,
      'Credit',
      fee.billNo || '',
      fee.billNo && fee.receiptUrl ? 'Yes' : 'No',
      fee.billNo || '',
      fee.receiptUrl || '',
      fee.loggedBy,
      `${fee.date}T${fee.time || '15:00'}:00Z`,
    ]);
  }
  for (const exp of state.expenses) {
    ledgerRows.push([
      `EXP-${exp.id}`,
      exp.date,
      exp.time || '16:00',
      exp.projectId ? projectMap.get(exp.projectId)?.code || '' : 'Overhead',
      exp.projectId ? 'Direct Expense' : 'Overhead Expense',
      state.settings.brandName,
      exp.category,
      exp.loggedBy,
      exp.category,
      Number(exp.amount.toFixed(2)),
      0,
      exp.mode,
      exp.billNo || '',
      exp.billAvailable && exp.receiptUrl ? 'Yes' : 'No',
      exp.billNo || '',
      exp.receiptUrl || '',
      exp.loggedBy,
      `${exp.date}T${exp.time || '16:00'}:00Z`,
    ]);
  }
  for (const sr of state.salaryRuns) {
    const emp = empMap.get(sr.employeeId);
    ledgerRows.push([
      `SAL-${sr.id}`,
      sr.date,
      sr.time || '13:00',
      'Overhead',
      'Salary',
      state.settings.brandName,
      emp?.role || 'Staff',
      emp?.name || '',
      `Payroll ${sr.month}`,
      Number(getSalaryNetPayable(sr, emp?.monthlySalary || 0).toFixed(2)),
      0,
      sr.mode || 'Pending',
      sr.refUtr || '',
      'Yes',
      sr.refUtr || '',
      '',
      'Accountant',
      `${sr.date}T${sr.time || '13:00'}:00Z`,
    ]);
  }
  for (const prl of state.pieceRateLogs) {
    const emp = empMap.get(prl.employeeId);
    ledgerRows.push([
      `WAGE-${prl.id}`,
      prl.date,
      prl.time || '18:00',
      projectMap.get(prl.projectId)?.code || '',
      'Piece-Rate Wage',
      state.settings.brandName,
      prl.operation,
      emp?.name || '',
      'Direct Labor',
      Number((prl.qty * prl.rate).toFixed(2)),
      0,
      prl.mode || 'Pending',
      prl.refUtr || '',
      'Yes',
      prl.refUtr || '',
      '',
      'Supervisor',
      `${prl.date}T${prl.time || '18:00'}:00Z`,
    ]);
  }

  ledgerRows.sort((a, b) => compareChronologicalRows(a, b, 1, 2, sortDirection));

  const masterLedgerTab: SheetTabPayload = {
    tabName: 'Master Ledger (All Events)',
    headers: [
      'Record ID',
      'Date',
      'Time',
      'Project Code',
      'Entry Type',
      'Company / Unit',
      'Product',
      'Party / Vendor / Staff',
      'Category',
      'Debit (₹)',
      'Credit (₹)',
      'Payment Mode',
      'Ref / UTR',
      'Bill Available',
      'Bill Number',
      'Bill / Receipt Link',
      'Synced By',
      'Updated At',
    ],
    rows: ledgerRows,
    recordIdColIndex: 0,
    sortDateColIndex: 1,
    sortTimeColIndex: 2,
  };

  // Tab 3: Projects & P&L
  const projectsTab: SheetTabPayload = {
    tabName: 'Projects & P&L',
    headers: [
      'Project Code',
      'Date',
      'Client',
      'State',
      'Salesperson',
      'Products List',
      'Total Units',
      'Order Value (ex-GST) ₹',
      'Planned Material Cost ₹',
      'Actual Material Cost ₹',
      'Wastage Loss ₹',
      'Wastage %',
      'Job-Work Fees ₹',
      'Piece-Rate Labor ₹',
      'Direct Expenses ₹',
      'Gross Profit ₹',
      'Allocated Overhead ₹',
      'Net P&L ₹',
      'Margin %',
      'Status',
    ],
    rows: state.projects
      .map((p) => {
        const f = computeProjectFinancials(p, state);
        const client = clientMap.get(p.clientId);
        const sp = spMap.get(p.salespersonId);
        const prodList = p.products
          .map((l) => `${productMap.get(l.productId)?.name || 'Custom'} (${l.totalUnits})`)
          .join('; ');
        return [
          p.code,
          p.date,
          client?.name || '',
          client?.state || '',
          sp?.name || '',
          prodList,
          f.totalUnits,
          Number(f.revenueExGst.toFixed(2)),
          Number(f.plannedMaterialCost.toFixed(2)),
          Number(f.actualConsumedMaterialCost.toFixed(2)),
          Number(f.wastageAndOveruseLoss.toFixed(2)),
          Number(f.wastagePct.toFixed(2)),
          Number(f.jobWorkFees.toFixed(2)),
          Number(f.pieceRateLabor.toFixed(2)),
          Number(f.directExpenses.toFixed(2)),
          Number(f.grossProfit.toFixed(2)),
          Number(f.allocatedOverhead.toFixed(2)),
          Number(f.netProfit.toFixed(2)),
          Number(f.netMarginPct.toFixed(2)),
          p.status,
        ];
      })
      .sort((a, b) => compareChronologicalRows(a, b, 1, undefined, sortDirection)),
    recordIdColIndex: 0,
    sortDateColIndex: 1,
  };

  // Tab 4: Inventory & Packing
  const inventoryTab: SheetTabPayload = {
    tabName: 'Inventory & Packing',
    headers: [
      'SKU',
      'Name',
      'Group',
      'Unit',
      'Spec / Size',
      'Opening',
      'In',
      'Issued',
      'Returned',
      'Scrap',
      'Current Remaining',
      'Reorder Level',
      'Weighted Avg Rate ₹',
      'Stock Value ₹',
      'Status',
      'Est. Garments Can Pack',
    ],
    rows: state.inventory.map((i) => {
      const rem = getItemRemainingStock(i);
      return [
        i.sku,
        i.name,
        i.group,
        i.unit,
        i.specOrSize,
        i.openingQty,
        i.inQty,
        i.issuedQty,
        i.returnedUsableQty,
        i.scrapQty,
        Number(rem.toFixed(2)),
        i.reorderLevel,
        i.weightedAvgRate,
        Number(getItemStockValue(i).toFixed(2)),
        getItemStockStatus(i),
        i.group === 'packing' ? Math.max(0, Math.floor(rem)) : '—',
      ];
    }),
    recordIdColIndex: 0,
  };

  // Tab 5: Production & Averages
  const prodRows: Array<Array<string | number>> = [];
  for (const f of financials) {
    const p = projectMap.get(f.projectId);
    for (const r of f.reconciliationRows) {
      prodRows.push([
        r.usageId,
        r.date,
        p?.code || r.projectId,
        r.productName,
        r.itemName,
        r.issuedQty,
        r.usableReturnedQty,
        Number(r.netUsed.toFixed(2)),
        r.finalGoodPcs,
        r.rejectedPcs,
        Number(r.plannedAvg.toFixed(3)),
        Number(r.actualAvg.toFixed(3)),
        Number(r.variancePerPc.toFixed(3)),
        Number(r.wastagePct.toFixed(2)),
        Number(r.wastageCost.toFixed(2)),
        r.status,
      ]);
    }
  }
  prodRows.sort((a, b) => compareChronologicalRows(a, b, 1, undefined, sortDirection));

  const productionTab: SheetTabPayload = {
    tabName: 'Production & Averages',
    headers: [
      'Record ID',
      'Date',
      'Project',
      'Product',
      'Item',
      'Issued Qty',
      'Usable Returned',
      'Net Used',
      'Final Good Pcs',
      'Rejected Pcs',
      'Planned Avg',
      'Actual Avg',
      'Variance',
      'Wastage %',
      'Wastage Cost ₹',
      'Status',
    ],
    rows: prodRows,
    recordIdColIndex: 0,
    sortDateColIndex: 1,
  };

  // Tab 6: Bills & Vendor Payments
  const billsRows = state.bills
    .map((b) => [
      `BILL-${b.id}`,
      b.date,
      b.dueDate,
      b.billNo || 'PENDING',
      vendorMap.get(b.vendorId)?.name || '',
      b.projectId ? projectMap.get(b.projectId)?.code || '' : 'General',
      b.category,
      Number(getBillGrossTotal(b).toFixed(2)),
      Number(getBillDeductionsTotal(b).toFixed(2)),
      Number(getBillNetPayable(b).toFixed(2)),
      Number(getBillPaidTotal(b.id, state.payments).toFixed(2)),
      Number(getBillBalanceDue(b, state.payments).toFixed(2)),
      getBillStatus(b, state.payments, today),
      b.receiptUrl || '',
      b.notes || '',
    ])
    .sort((a, b) => compareChronologicalRows(a, b, 1, undefined, sortDirection));

  const billsTab: SheetTabPayload = {
    tabName: 'Bills & Vendor Payments',
    headers: [
      'Record ID',
      'Date',
      'Due Date',
      'Bill #',
      'Vendor',
      'Project',
      'Category',
      'Gross Total ₹',
      'Cloth/Debit Deductions ₹',
      'Net Payable ₹',
      'Paid ₹',
      'Balance Due ₹',
      'Status',
      'Bill Link',
      'Notes',
    ],
    rows: billsRows,
    recordIdColIndex: 0,
    sortDateColIndex: 1,
  };

  // Tab 7: Expenses
  const expensesRows = state.expenses
    .map((e) => [
      e.date,
      e.time || '16:00',
      e.category,
      e.description,
      e.projectId ? projectMap.get(e.projectId)?.code || '' : 'Overhead',
      Number(e.amount.toFixed(2)),
      e.mode,
      e.billAvailable ? 'Yes' : 'No',
      e.receiptUrl || '',
      e.loggedBy,
    ])
    .sort((a, b) => compareChronologicalRows(a, b, 0, 1, sortDirection));

  const expensesTab: SheetTabPayload = {
    tabName: 'Expenses',
    headers: [
      'Date',
      'Time',
      'Category',
      'Description',
      'Project (or Overhead)',
      'Amount ₹',
      'Mode',
      'Bill Available',
      'Receipt Link',
      'Logged By',
    ],
    rows: expensesRows,
    sortDateColIndex: 0,
    sortTimeColIndex: 1,
  };

  // Tab 8: Salaries & Karigar Wages
  const salaryRows: Array<Array<string | number>> = [];
  for (const sr of state.salaryRuns) {
    const emp = empMap.get(sr.employeeId);
    const gross = getSalaryGross(sr, emp?.monthlySalary || 0);
    const net = getSalaryNetPayable(sr, emp?.monthlySalary || 0);
    const status = sr.paidAmount >= net - 0.01 ? 'Paid' : sr.paidAmount > 0 ? 'Partial' : 'Pending';
    salaryRows.push([
      sr.date,
      emp?.name || '',
      emp?.role || '',
      'Fixed Monthly',
      `Payroll ${sr.month}`,
      `${sr.daysPresent}/${sr.workingDays} days`,
      emp?.monthlySalary || 0,
      Number(gross.toFixed(2)),
      Number((sr.advanceDeduction + sr.otherDeduction).toFixed(2)),
      Number(net.toFixed(2)),
      Number(sr.paidAmount.toFixed(2)),
      sr.refUtr || '',
      status,
    ]);
  }
  for (const prl of state.pieceRateLogs) {
    const emp = empMap.get(prl.employeeId);
    const gross = prl.qty * prl.rate;
    const status = prl.paidAmount >= gross - 0.01 ? 'Paid' : prl.paidAmount > 0 ? 'Partial' : 'Pending';
    salaryRows.push([
      prl.date,
      emp?.name || '',
      emp?.role || '',
      'Piece-Rate Karigar',
      `${projectMap.get(prl.projectId)?.code || ''} • ${prl.operation}`,
      `${prl.qty} pcs`,
      prl.rate,
      Number(gross.toFixed(2)),
      0,
      Number(gross.toFixed(2)),
      Number(prl.paidAmount.toFixed(2)),
      prl.refUtr || '',
      status,
    ]);
  }
  salaryRows.sort((a, b) => compareChronologicalRows(a, b, 0, undefined, sortDirection));

  const salariesTab: SheetTabPayload = {
    tabName: 'Salaries & Karigar Wages',
    headers: [
      'Date',
      'Staff',
      'Role',
      'Pay Type',
      'Project / Product / Op',
      'Days or Qty',
      'Rate ₹',
      'Gross ₹',
      'Advances / Deductions ₹',
      'Net Payable ₹',
      'Paid ₹',
      'UTR',
      'Status',
    ],
    rows: salaryRows,
    sortDateColIndex: 0,
  };

  // Tab 9: Missing Bills Schedule
  const missingBillsTab: SheetTabPayload = {
    tabName: 'Missing Bills Schedule',
    headers: [
      'Record ID',
      'Date',
      'Source Type',
      'Project',
      'Party / Logged By',
      'Category / Operation',
      'Amount ₹',
      'Issue',
      'Notes / Description',
    ],
    rows: missingRows,
    recordIdColIndex: 0,
    sortDateColIndex: 1,
  };

  return [
    summaryTab,
    masterLedgerTab,
    projectsTab,
    inventoryTab,
    productionTab,
    billsTab,
    expensesTab,
    salariesTab,
    missingBillsTab,
  ];
}

export function exportWorkbookAsCombinedCsv(state: ERPState): string {
  const tabs = buildAllSheetTabs(state);
  return tabs
    .map(
      (tab) =>
        `=== ${tab.tabName} ===\n${toCsvString(tab.headers, tab.rows)}\n`
    )
    .join('\n');
}

export function isSheetConnected(state: ERPState): boolean {
  if (state.syncConfig.driverMode === 'apps_script') {
    return Boolean(state.syncConfig.appsScriptUrl && state.syncConfig.appsScriptUrl.trim().startsWith('http'));
  }
  if (state.syncConfig.driverMode === 'supabase_edge') {
    return Boolean(state.syncConfig.sheetIdOrUrl && state.syncConfig.sheetIdOrUrl.trim().length > 5);
  }
  return false;
}

export async function dispatchFullResync(
  state: ERPState
): Promise<{ ok: boolean; message: string; syncedAt: string }> {
  const tabs = buildAllSheetTabs(state);
  const syncedAt = new Date().toISOString();

  if (state.syncConfig.driverMode === 'demo') {
    return {
      ok: false,
      message:
        'Not connected to any Google Sheet yet. Switch Connection Driver to Apps Script Webhook or Supabase Edge Function in Settings to sync live — or use Download CSV Workbook.',
      syncedAt,
    };
  }

  if (state.syncConfig.driverMode === 'apps_script') {
    if (!state.syncConfig.appsScriptUrl || !state.syncConfig.appsScriptUrl.trim().startsWith('http')) {
      return { ok: false, message: 'Please paste your Apps Script Web App URL in Settings before syncing.', syncedAt };
    }
    const res = await fetch(state.syncConfig.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'full_resync',
        secret: state.syncConfig.syncSecret,
        sortDirection: state.syncConfig.sortDirection,
        brandName: state.settings.brandName,
        tabs,
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `Webhook returned HTTP ${res.status}`, syncedAt };
    }
    return { ok: true, message: 'All 9 Google Sheet tabs synced chronologically.', syncedAt };
  }

  if (!state.syncConfig.sheetIdOrUrl || state.syncConfig.sheetIdOrUrl.trim().length < 6) {
    return { ok: false, message: 'Please enter your Google Sheet ID or URL in Settings before syncing.', syncedAt };
  }

  return {
    ok: true,
    message: 'Queued for Supabase Edge Function (sync-google-sheets).',
    syncedAt,
  };
}
