import { describe, expect, it } from 'vitest';
import { SEED_STATE } from '@/data/seed';
import {
  buildAllSheetTabs,
  compareChronologicalRows,
  upsertSheetRows,
} from '@/lib/syncEngine';

describe('Google Sheets Chronological Sync Engine', () => {
  it('generates all 9 required accountant-ready tabs', () => {
    const tabs = buildAllSheetTabs(SEED_STATE, 'asc');
    expect(tabs.map((t) => t.tabName)).toEqual([
      'Summary (CA View)',
      'Master Ledger (All Events)',
      'Projects & P&L',
      'Inventory & Packing',
      'Production & Averages',
      'Bills & Vendor Payments',
      'Expenses',
      'Salaries & Karigar Wages',
      'Missing Bills Schedule',
    ]);
  });

  it('sorts rows chronologically by Date then Time ascending and descending', () => {
    const rows = [
      ['R-3', '2026-12-05', '15:00'],
      ['R-1', '2026-12-01', '09:30'],
      ['R-2', '2026-12-05', '08:15'],
    ];
    const asc = [...rows].sort((a, b) => compareChronologicalRows(a, b, 1, 2, 'asc'));
    expect(asc.map((r) => r[0])).toEqual(['R-1', 'R-2', 'R-3']);

    const desc = [...rows].sort((a, b) => compareChronologicalRows(a, b, 1, 2, 'desc'));
    expect(desc.map((r) => r[0])).toEqual(['R-3', 'R-2', 'R-1']);
  });

  it('upserts by Record ID without duplicating edited rows', () => {
    const existing = [
      ['REC-1', '2026-12-01', '10:00', 1000],
      ['REC-2', '2026-12-02', '12:00', 2500],
    ];
    const incoming = [
      ['REC-2', '2026-12-02', '12:00', 3000], // Edited amount
      ['REC-3', '2026-12-01', '15:00', 800],  // Inserted earlier date
    ];
    const merged = upsertSheetRows(existing, incoming, 0, 1, 2, 'asc');
    expect(merged.length).toBe(3);
    expect(merged.map((r) => r[0])).toEqual(['REC-1', 'REC-3', 'REC-2']);
    expect(merged.find((r) => r[0] === 'REC-2')?.[3]).toBe(3000);
  });

  it('automatically filters entries lacking bill # or receipt into Missing Bills Schedule', () => {
    const tabs = buildAllSheetTabs(SEED_STATE, 'asc');
    const missingTab = tabs.find((t) => t.tabName === 'Missing Bills Schedule')!;
    expect(missingTab.rows.length).toBeGreaterThanOrEqual(3); // bill-4, exp-5, exp-6, pf-3
    const ids = missingTab.rows.map((r) => String(r[0]));
    expect(ids.some((id) => id.includes('bill-4'))).toBe(true);
    expect(ids.some((id) => id.includes('exp-5'))).toBe(true);
  });
});
