import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  Bill,
  Client,
  Employee,
  ERPState,
  Expense,
  FabricRoll,
  InventoryItem,
  OrgSettings,
  Payment,
  PieceRateLog,
  ProductionUsageEntry,
  ProductStageTask,
  ProductTemplate,
  Project,
  ProjectFee,
  ProjectStatus,
  SalaryRun,
  SheetSyncConfig,
  StockMovement,
  SyncTabName,
  ToastMessage,
  Vendor,
} from '@/types/erp';
import { SEED_STATE } from '@/data/seed';
import { EMPTY_STATE } from '@/data/emptyState';
import { generateId, nowTimeHHMM, todayISO } from '@/lib/format';
import { dispatchFullResync } from '@/lib/syncEngine';
import { buildDefaultStageTasks } from '@/lib/stages';

const STORAGE_KEY = 'vastraledger_erp_state_v3';

interface ERPContextValue {
  state: ERPState;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  updateSettings: (patch: Partial<OrgSettings>) => void;
  updateSyncConfig: (patch: Partial<SheetSyncConfig>) => void;
  runFullSync: () => Promise<void>;
  retryPendingSyncs: () => Promise<void>;
  resetDemoData: () => void;
  clearAllData: () => void;
  importStateJson: (jsonText: string) => boolean;
  // Clients & Vendors
  addClient: (client: Omit<Client, 'id'>) => Client;
  addVendor: (vendor: Omit<Vendor, 'id'>) => Vendor;
  // Projects
  addProject: (project: Omit<Project, 'id' | 'updatedAt'>) => Project;
  deleteProject: (projectId: string) => void;
  updateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  updateProjectLineProgress: (
    projectId: string,
    lineId: string,
    patch: Partial<Project['products'][number]>
  ) => void;
  logProductionUsage: (entry: Omit<ProductionUsageEntry, 'id'>) => void;
  updateStageTask: (
    projectId: string,
    lineId: string,
    taskId: string,
    patch: Partial<ProductStageTask>
  ) => void;
  markStageReminderSent: (projectId: string, lineId: string, taskId: string) => void;
  // Products & BOM
  addProductTemplate: (tpl: Omit<ProductTemplate, 'id'>) => void;
  updateProductTemplate: (tpl: ProductTemplate) => void;
  deleteProductTemplate: (productId: string) => void;
  // Store / Inventory
  addStockMovement: (movement: Omit<StockMovement, 'id'>) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => InventoryItem;
  deleteInventoryItem: (itemId: string) => void;
  addFabricRoll: (roll: Omit<FabricRoll, 'id'>) => void;
  // Bills, Payments, Fees & Expenses
  addBill: (bill: Omit<Bill, 'id'>) => void;
  deleteBill: (billId: string) => void;
  addPayment: (payment: Omit<Payment, 'id'>) => void;
  addProjectFee: (fee: Omit<ProjectFee, 'id'>) => void;
  deleteProjectFee: (feeId: string) => void;
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  deleteExpense: (expenseId: string) => void;
  // Team & Payroll
  addEmployee: (emp: Omit<Employee, 'id'>) => void;
  deleteEmployee: (empId: string) => void;
  addSalaryRun: (run: Omit<SalaryRun, 'id'>) => void;
  markSalaryPaid: (runId: string, amount: number, mode: Payment['mode'], refUtr: string) => void;
  addPieceRateLog: (log: Omit<PieceRateLog, 'id'>) => void;
  getNextProjectCode: () => string;
}

const ERPContext = createContext<ERPContextValue | null>(null);

function loadInitialState(): ERPState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as ERPState;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.projects)) {
      return EMPTY_STATE;
    }
    return parsed;
  } catch {
    return EMPTY_STATE;
  }
}

export const ERPProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ERPState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const theme = state.settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }, [state.settings.theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('tst');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const enqueueSync = useCallback(
    (
      prev: ERPState,
      recordId: string,
      targetTab: SyncTabName,
      summary: string
    ): ERPState['syncQueue'] => {
      const job = {
        id: generateId('sq'),
        recordId,
        targetTab,
        action: 'upsert' as const,
        summary,
        status: prev.syncConfig.autoSyncOnSave && prev.syncConfig.driverMode === 'demo'
          ? ('synced' as const)
          : ('pending' as const),
        retryCount: 0,
        createdAt: new Date().toISOString(),
        syncedAt:
          prev.syncConfig.autoSyncOnSave && prev.syncConfig.driverMode === 'demo'
            ? new Date().toISOString()
            : undefined,
      };
      return [job, ...prev.syncQueue].slice(0, 60);
    },
    []
  );

  const updateSettings = useCallback(
    (patch: Partial<OrgSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      pushToast({ title: 'Settings saved', tone: 'success' });
    },
    [pushToast]
  );

  const updateSyncConfig = useCallback((patch: Partial<SheetSyncConfig>) => {
    setState((prev) => ({
      ...prev,
      syncConfig: { ...prev.syncConfig, ...patch },
    }));
  }, []);

  const runFullSync = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      syncConfig: { ...prev.syncConfig, status: 'syncing', lastMessage: 'Syncing all 9 tabs…' },
    }));
    try {
      const res = await dispatchFullResync(state);
      setState((prev) => ({
        ...prev,
        syncConfig: {
          ...prev.syncConfig,
          status: res.ok ? 'connected' : 'error',
          lastSyncedAt: res.ok ? res.syncedAt : prev.syncConfig.lastSyncedAt,
          lastMessage: res.message,
        },
        syncQueue: res.ok
          ? prev.syncQueue.map((j) =>
              j.status === 'pending' || j.status === 'failed'
                ? { ...j, status: 'synced', syncedAt: res.syncedAt, lastError: undefined }
                : j
            )
          : prev.syncQueue,
      }));
      pushToast({
        title: res.ok ? 'Google Sheet Sync Complete' : 'Sync Issue',
        description: res.message,
        tone: res.ok ? 'success' : 'error',
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        syncConfig: {
          ...prev.syncConfig,
          status: 'error',
          lastMessage: String(err),
        },
      }));
      pushToast({ title: 'Sync failed', description: String(err), tone: 'error' });
    }
  }, [state, pushToast]);

  const retryPendingSyncs = useCallback(async () => {
    await runFullSync();
  }, [runFullSync]);

  const resetDemoData = useCallback(() => {
    setState(SEED_STATE);
    pushToast({ title: 'Sample demo data loaded', description: 'You can clear back to zero anytime in Settings.', tone: 'info' });
  }, [pushToast]);

  const clearAllData = useCallback(() => {
    setState(EMPTY_STATE);
    localStorage.removeItem(STORAGE_KEY);
    pushToast({ title: 'All data cleared to zero', description: 'Ready for fresh factory listing.', tone: 'success' });
  }, [pushToast]);

  const importStateJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as ERPState;
        if (!parsed.settings || !Array.isArray(parsed.projects)) {
          throw new Error('Invalid backup format');
        }
        setState(parsed);
        pushToast({ title: 'Backup imported successfully', tone: 'success' });
        return true;
      } catch (err) {
        pushToast({ title: 'Could not import JSON', description: String(err), tone: 'error' });
        return false;
      }
    },
    [pushToast]
  );

  const getNextProjectCode = useCallback(() => {
    const prefix = state.settings.projectPrefix || 'PRJ-2026';
    const nextNum = state.projects.length + 1;
    return `${prefix}-${String(nextNum).padStart(4, '0')}`;
  }, [state.projects.length, state.settings.projectPrefix]);

  const addClient = useCallback((client: Omit<Client, 'id'>): Client => {
    const newClient: Client = { ...client, id: generateId('cl') };
    setState((prev) => ({ ...prev, clients: [...prev.clients, newClient] }));
    pushToast({ title: `Added client ${newClient.name}`, tone: 'success' });
    return newClient;
  }, [pushToast]);

  const addVendor = useCallback((vendor: Omit<Vendor, 'id'>): Vendor => {
    const newVendor: Vendor = { ...vendor, id: generateId('vn') };
    setState((prev) => ({ ...prev, vendors: [...prev.vendors, newVendor] }));
    pushToast({ title: `Added vendor ${newVendor.name}`, tone: 'success' });
    return newVendor;
  }, [pushToast]);

  const addProject = useCallback(
    (project: Omit<Project, 'id' | 'updatedAt'>): Project => {
      const productsWithStages = project.products.map((line) => ({
        ...line,
        stageTasks:
          line.stageTasks && line.stageTasks.length > 0
            ? line.stageTasks
            : buildDefaultStageTasks(project.date, line.id, true, state.employees),
      }));
      const newProject: Project = {
        ...project,
        products: productsWithStages,
        id: generateId('prj'),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
        syncQueue: enqueueSync(
          prev,
          newProject.code,
          'Projects & P&L',
          `Created order ${newProject.code} (${newProject.products.length} product line${newProject.products.length > 1 ? 's' : ''})`
        ),
        syncConfig: {
          ...prev.syncConfig,
          lastSyncedAt: prev.syncConfig.autoSyncOnSave && prev.syncConfig.driverMode === 'demo'
            ? new Date().toISOString()
            : prev.syncConfig.lastSyncedAt,
        },
      }));
      pushToast({
        title: `Project ${newProject.code} saved`,
        description: '9-stage timeline generated & queued for Google Sheet Sync.',
        tone: 'success',
      });
      return newProject;
    },
    [enqueueSync, pushToast, state.employees]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
        productionUsage: prev.productionUsage.filter((u) => u.projectId !== projectId),
        projectFees: prev.projectFees.filter((f) => f.projectId !== projectId),
        expenses: prev.expenses.filter((e) => e.projectId !== projectId),
        pieceRateLogs: prev.pieceRateLogs.filter((l) => l.projectId !== projectId),
      }));
      pushToast({ title: 'Project deleted', tone: 'info' });
    },
    [pushToast]
  );

  const updateProjectStatus = useCallback(
    (projectId: string, status: ProjectStatus) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId ? { ...p, status, updatedAt: new Date().toISOString() } : p
          ),
          syncQueue: target
            ? enqueueSync(prev, target.code, 'Projects & P&L', `Status moved to ${status}`)
            : prev.syncQueue,
        };
      });
      pushToast({ title: `Stage updated to ${status}`, tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const updateProjectLineProgress = useCallback(
    (projectId: string, lineId: string, patch: Partial<Project['products'][number]>) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  updatedAt: new Date().toISOString(),
                  products: p.products.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
                }
              : p
          ),
          syncQueue: target
            ? enqueueSync(prev, target.code, 'Production & Averages', 'Updated floor production counts')
            : prev.syncQueue,
        };
      });
      pushToast({ title: 'Production output updated', tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const logProductionUsage = useCallback(
    (entry: Omit<ProductionUsageEntry, 'id'>) => {
      const id = generateId('pu');
      setState((prev) => {
        const inv = prev.inventory.map((i) => {
          if (i.id !== entry.inventoryItemId) return i;
          return {
            ...i,
            issuedQty: i.issuedQty + entry.issuedQty,
            returnedUsableQty: i.returnedUsableQty + entry.usableReturnedQty,
            scrapQty: i.scrapQty + entry.explicitScrapQty,
          };
        });
        const newMovement: StockMovement = {
          id: generateId('sm'),
          date: entry.date,
          time: entry.time,
          inventoryItemId: entry.inventoryItemId,
          projectId: entry.projectId,
          type: 'Issue',
          qty: Math.max(0, entry.issuedQty - entry.usableReturnedQty),
          unitRate: prev.inventory.find((i) => i.id === entry.inventoryItemId)?.weightedAvgRate || 0,
          refNote: entry.notes || 'Material issued & reconciled on floor',
          loggedBy: 'Floor Supervisor',
        };
        return {
          ...prev,
          inventory: inv,
          productionUsage: [{ ...entry, id }, ...prev.productionUsage],
          stockMovements: [newMovement, ...prev.stockMovements],
          syncQueue: enqueueSync(
            prev,
            id,
            'Production & Averages',
            'Logged material issue & actual average reconciliation'
          ),
        };
      });
      pushToast({ title: 'Usage & average logged', tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const updateStageTask = useCallback(
    (projectId: string, lineId: string, taskId: string, patch: Partial<ProductStageTask>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                updatedAt: new Date().toISOString(),
                products: p.products.map((l) => {
                  if (l.id !== lineId) return l;
                  const baseTasks =
                    l.stageTasks && l.stageTasks.length > 0
                      ? l.stageTasks
                      : buildDefaultStageTasks(p.date, l.id, true, prev.employees);
                  return {
                    ...l,
                    stageTasks: baseTasks.map((t) =>
                      t.id === taskId ? { ...t, ...patch } : t
                    ),
                  };
                }),
              }
        ),
      }));
    },
    []
  );

  const markStageReminderSent = useCallback(
    (projectId: string, lineId: string, taskId: string) => {
      const nowIso = new Date().toISOString();
      updateStageTask(projectId, lineId, taskId, { lastReminderSentAt: nowIso });
      pushToast({
        title: 'Reminder logged & ready to send',
        description: 'WhatsApp message opened and timestamp saved.',
        tone: 'success',
      });
    },
    [updateStageTask, pushToast]
  );

  const addProductTemplate = useCallback(
    (tpl: Omit<ProductTemplate, 'id'>) => {
      setState((prev) => ({
        ...prev,
        products: [...prev.products, { ...tpl, id: generateId('prod') }],
      }));
      pushToast({ title: `Product template "${tpl.name}" added`, tone: 'success' });
    },
    [pushToast]
  );

  const updateProductTemplate = useCallback(
    (tpl: ProductTemplate) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === tpl.id ? tpl : p)),
      }));
      pushToast({ title: `Saved BOM for ${tpl.name}`, tone: 'success' });
    },
    [pushToast]
  );

  const deleteProductTemplate = useCallback(
    (productId: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));
      pushToast({ title: 'Product template removed', tone: 'info' });
    },
    [pushToast]
  );

  const addStockMovement = useCallback(
    (movement: Omit<StockMovement, 'id'>) => {
      const id = generateId('sm');
      setState((prev) => {
        const inventory = prev.inventory.map((item) => {
          if (item.id !== movement.inventoryItemId) return item;
          if (movement.type === 'Purchase In') {
            return { ...item, inQty: item.inQty + movement.qty, weightedAvgRate: movement.unitRate || item.weightedAvgRate };
          }
          if (movement.type === 'Issue') {
            return { ...item, issuedQty: item.issuedQty + movement.qty };
          }
          if (movement.type === 'Return Usable') {
            return { ...item, returnedUsableQty: item.returnedUsableQty + movement.qty };
          }
          if (movement.type === 'Scrap / Wastage') {
            return { ...item, scrapQty: item.scrapQty + movement.qty };
          }
          return { ...item, openingQty: item.openingQty + movement.qty };
        });
        return {
          ...prev,
          inventory,
          stockMovements: [{ ...movement, id }, ...prev.stockMovements],
          syncQueue: enqueueSync(
            prev,
            id,
            'Inventory & Packing',
            `${movement.type}: ${movement.qty} units`
          ),
        };
      });
      pushToast({ title: `Stock updated (${movement.type})`, tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id'>): InventoryItem => {
      const created: InventoryItem = { ...item, id: generateId('inv') };
      setState((prev) => ({
        ...prev,
        inventory: [...prev.inventory, created],
      }));
      pushToast({ title: `Added "${created.name}" to store`, tone: 'success' });
      return created;
    },
    [pushToast]
  );

  const deleteInventoryItem = useCallback(
    (itemId: string) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.id !== itemId),
      }));
      pushToast({ title: 'Material removed from store', tone: 'info' });
    },
    [pushToast]
  );

  const addFabricRoll = useCallback(
    (roll: Omit<FabricRoll, 'id'>) => {
      setState((prev) => ({
        ...prev,
        fabricRolls: [{ ...roll, id: generateId('roll') }, ...prev.fabricRolls],
      }));
      pushToast({ title: `Roll ${roll.rollNo} recorded`, tone: 'success' });
    },
    [pushToast]
  );

  const addBill = useCallback(
    (bill: Omit<Bill, 'id'>) => {
      const id = generateId('bill');
      setState((prev) => {
        // Automatically stock in line items tied to inventory
        const inventory = prev.inventory.map((invItem) => {
          const matched = bill.items.filter((li) => li.inventoryItemId === invItem.id);
          if (matched.length === 0) return invItem;
          const addedQty = matched.reduce((s, li) => s + li.qty, 0);
          return { ...invItem, inQty: invItem.inQty + addedQty };
        });
        return {
          ...prev,
          inventory,
          bills: [{ ...bill, id }, ...prev.bills],
          syncQueue: enqueueSync(
            prev,
            bill.billNo || id,
            'Bills & Vendor Payments',
            `Bill ${bill.billNo || '(missing #)'} logged${!bill.receiptUrl ? ' — flagged Missing Bills' : ''}`
          ),
        };
      });
      pushToast({
        title: `Bill ${bill.billNo || 'Draft'} saved`,
        description: bill.receiptUrl
          ? 'Synced to bills ledger & stock.'
          : 'Added to Missing Bills Schedule until receipt is attached.',
        tone: bill.receiptUrl ? 'success' : 'warning',
      });
    },
    [enqueueSync, pushToast]
  );

  const deleteBill = useCallback(
    (billId: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.filter((b) => b.id !== billId),
        payments: prev.payments.filter((p) => !(p.targetType === 'bill' && p.targetId === billId)),
      }));
      pushToast({ title: 'Bill deleted', tone: 'info' });
    },
    [pushToast]
  );

  const addPayment = useCallback(
    (payment: Omit<Payment, 'id'>) => {
      const id = generateId('pay');
      setState((prev) => ({
        ...prev,
        payments: [{ ...payment, id }, ...prev.payments],
        syncQueue: enqueueSync(
          prev,
          id,
          'Bills & Vendor Payments',
          `Payment ₹${payment.amount} (${payment.mode}) to ${payment.vendorOrStaffName}`
        ),
      }));
      pushToast({ title: 'Payment recorded', tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const addProjectFee = useCallback(
    (fee: Omit<ProjectFee, 'id'>) => {
      const id = generateId('pf');
      setState((prev) => ({
        ...prev,
        projectFees: [{ ...fee, id }, ...prev.projectFees],
        syncQueue: enqueueSync(
          prev,
          id,
          'Master Ledger (All Events)',
          `Product fee: ${fee.operation}`
        ),
      }));
      pushToast({ title: `Fee "${fee.operation}" added to project`, tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const deleteProjectFee = useCallback(
    (feeId: string) => {
      setState((prev) => ({
        ...prev,
        projectFees: prev.projectFees.filter((f) => f.id !== feeId),
      }));
      pushToast({ title: 'Product fee deleted', tone: 'info' });
    },
    [pushToast]
  );

  const addExpense = useCallback(
    (expense: Omit<Expense, 'id'>) => {
      const id = generateId('exp');
      setState((prev) => ({
        ...prev,
        expenses: [{ ...expense, id }, ...prev.expenses],
        syncQueue: enqueueSync(
          prev,
          id,
          'Expenses',
          `${expense.category}: ₹${expense.amount}${!expense.billAvailable ? ' (Missing Bill)' : ''}`
        ),
      }));
      pushToast({
        title: 'Expense logged',
        description: expense.projectId ? 'Added to project direct expenses.' : 'Added to general factory overhead.',
        tone: 'success',
      });
    },
    [enqueueSync, pushToast]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      pushToast({ title: 'Expense deleted', tone: 'info' });
    },
    [pushToast]
  );

  const addEmployee = useCallback(
    (emp: Omit<Employee, 'id'>) => {
      setState((prev) => ({
        ...prev,
        employees: [...prev.employees, { ...emp, id: generateId('emp') }],
      }));
      pushToast({ title: `Added ${emp.name} to team`, tone: 'success' });
    },
    [pushToast]
  );

  const deleteEmployee = useCallback(
    (empId: string) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== empId),
      }));
      pushToast({ title: 'Team member removed', tone: 'info' });
    },
    [pushToast]
  );

  const addSalaryRun = useCallback(
    (run: Omit<SalaryRun, 'id'>) => {
      const id = generateId('sal');
      setState((prev) => ({
        ...prev,
        salaryRuns: [{ ...run, id }, ...prev.salaryRuns],
        syncQueue: enqueueSync(prev, id, 'Salaries & Karigar Wages', `Payroll ${run.month}`),
      }));
      pushToast({ title: 'Payroll entry saved', tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  const markSalaryPaid = useCallback(
    (runId: string, amount: number, mode: Payment['mode'], refUtr: string) => {
      setState((prev) => ({
        ...prev,
        salaryRuns: prev.salaryRuns.map((r) =>
          r.id === runId ? { ...r, paidAmount: r.paidAmount + amount, mode, refUtr } : r
        ),
        payments: [
          {
            id: generateId('pay'),
            date: todayISO(),
            time: nowTimeHHMM(),
            targetType: 'salary',
            targetId: runId,
            vendorOrStaffName:
              prev.employees.find(
                (e) => e.id === prev.salaryRuns.find((r) => r.id === runId)?.employeeId
              )?.name || 'Staff',
            amount,
            mode,
            refUtr,
          },
          ...prev.payments,
        ],
      }));
      pushToast({ title: 'Salary payout recorded', tone: 'success' });
    },
    [pushToast]
  );

  const addPieceRateLog = useCallback(
    (log: Omit<PieceRateLog, 'id'>) => {
      const id = generateId('prl');
      setState((prev) => ({
        ...prev,
        pieceRateLogs: [{ ...log, id }, ...prev.pieceRateLogs],
        syncQueue: enqueueSync(
          prev,
          id,
          'Salaries & Karigar Wages',
          `Piece-rate: ${log.operation} (${log.qty} pcs)`
        ),
      }));
      pushToast({ title: 'Karigar wage posted to project P&L', tone: 'success' });
    },
    [enqueueSync, pushToast]
  );

  return (
    <ERPContext.Provider
      value={{
        state,
        toasts,
        dismissToast,
        pushToast,
        updateSettings,
        updateSyncConfig,
        runFullSync,
        retryPendingSyncs,
        resetDemoData,
        clearAllData,
        importStateJson,
        addClient,
        addVendor,
        addProject,
        deleteProject,
        updateProjectStatus,
        updateProjectLineProgress,
        logProductionUsage,
        updateStageTask,
        markStageReminderSent,
        addProductTemplate,
        updateProductTemplate,
        deleteProductTemplate,
        addStockMovement,
        addInventoryItem,
        deleteInventoryItem,
        addFabricRoll,
        addBill,
        deleteBill,
        addPayment,
        addProjectFee,
        deleteProjectFee,
        addExpense,
        deleteExpense,
        addEmployee,
        deleteEmployee,
        addSalaryRun,
        markSalaryPaid,
        addPieceRateLog,
        getNextProjectCode,
      }}
    >
      {children}
    </ERPContext.Provider>
  );
};

export function useERP() {
  const ctx = useContext(ERPContext);
  if (!ctx) throw new Error('useERP must be used within ERPProvider');
  return ctx;
}
