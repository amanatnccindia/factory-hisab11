import type { ERPState } from '@/types/erp';

/**
 * Clean zero-state for fresh factory listing.
 * Users can start entering real products, cloth codes, team members, and orders immediately.
 */
export const EMPTY_STATE: ERPState = {
  settings: {
    brandName: 'VastraLedger',
    companyLegalName: '',
    gstin: '',
    address: '',
    phone: '',
    projectPrefix: 'PRJ-2026',
    wastageAlertThresholdPct: 3,
    defaultOverheadRule: 'Revenue Share',
    defaultGstRate: 5,
    dataMode: 'demo',
    theme: 'light',
  },
  syncConfig: {
    driverMode: 'demo',
    sheetIdOrUrl: '',
    appsScriptUrl: '',
    syncSecret: '',
    sortDirection: 'asc',
    autoSyncOnSave: true,
    lastSyncedAt: null,
    status: 'idle',
    lastMessage: 'Fresh ledger ready — add your data or connect Google Sheets.',
  },
  syncQueue: [],
  clients: [],
  salespersons: [],
  vendors: [],
  inventory: [],
  fabricRolls: [],
  products: [],
  projects: [],
  productionUsage: [],
  stockMovements: [],
  bills: [],
  payments: [],
  projectFees: [],
  expenses: [],
  employees: [],
  salaryRuns: [],
  pieceRateLogs: [],
};
