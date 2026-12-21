import { describe, expect, it } from 'vitest';
import { SEED_STATE } from '@/data/seed';
import {
  calculateUsageRow,
  computePackingRemaining,
  computeProjectFinancials,
  getBillBalanceDue,
  getBillDeductionsTotal,
  getBillGrossTotal,
  getBillNetPayable,
  getBillPaidTotal,
} from '@/lib/calculations';

describe('VastraLedger accounting & costing invariants', () => {
  it('computes Actual Avg = (Issued - Usable Returned) / Final Good Pcs and triggers Over-Wastage Alert', () => {
    const item = SEED_STATE.inventory.find((i) => i.id === 'inv-fab-1')!;
    const row = calculateUsageRow({
      usageId: 'test-pu',
      date: '2026-11-10',
      projectId: 'prj-2',
      projectProductId: 'pp-2a',
      productName: 'Tracksuit Set',
      item,
      issuedQty: 850,
      usableReturnedQty: 40,
      explicitScrapQty: 22,
      finalGoodPcs: 500,
      rejectedPcs: 6,
      plannedAvg: 1.45,
      wastageThresholdPct: 3,
    });

    expect(row.netUsed).toBe(810);
    expect(row.actualAvg).toBeCloseTo(1.62, 4);
    expect(row.variancePerPc).toBeCloseTo(0.17, 4);
    expect(row.status).toBe('Over-Wastage Alert');
    expect(row.wastageCost).toBeCloseTo((810 - 1.45 * 500) * item.weightedAvgRate, 2);
  });

  it('enforces P&L No Double-Counting Invariant: Standard + Material Variance === Actual Consumed Material', () => {
    for (const project of SEED_STATE.projects) {
      const fin = computeProjectFinancials(project, SEED_STATE);
      expect(
        Math.abs(fin.standardMaterialCost + fin.materialVarianceCost - fin.actualConsumedMaterialCost)
      ).toBeLessThan(0.01);
      expect(fin.invariantCheckDiff).toBeLessThan(0.01);
    }
  });

  it('computes Bill Net Payable and Balance Due after Cloth-Supplied & Porter deductions', () => {
    const bill = SEED_STATE.bills.find((b) => b.id === 'bill-1')!;
    const gross = getBillGrossTotal(bill);
    const ded = getBillDeductionsTotal(bill);
    const net = getBillNetPayable(bill);
    const paid = getBillPaidTotal(bill.id, SEED_STATE.payments);
    const bal = getBillBalanceDue(bill, SEED_STATE.payments);

    // 300 * 115 + 200 * 98 = 34500 + 19600 = 54100
    expect(gross).toBe(54100);
    // 4060 (cloth) + 1200 (porter) = 5260
    expect(ded).toBe(5260);
    expect(net).toBe(48840);
    expect(paid).toBe(25000);
    expect(bal).toBe(23840);
  });

  it('computes Packing Material Remaining for active multi-product project', () => {
    const project = SEED_STATE.projects.find((p) => p.id === 'prj-3')!;
    const packing = computePackingRemaining(project, SEED_STATE);
    expect(packing.length).toBeGreaterThan(0);
    for (const row of packing) {
      expect(row.estGarmentsCanPack).toBeGreaterThanOrEqual(0);
      expect(row.remainingOnFloor).toBeGreaterThanOrEqual(0);
    }
  });
});
