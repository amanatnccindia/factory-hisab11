import type { ERPState } from '@/types/erp';
import {
  computeProjectFinancials,
  getBillBalanceDue,
  getItemRemainingStock,
  getItemStockStatus,
  getSalaryNetPayable,
} from '@/lib/calculations';
import { buildDefaultStageTasks } from '@/lib/stages';
import { formatDateShort, formatINR, formatINRCompact, formatQty, todayISO } from '@/lib/format';

export interface AssistantReply {
  text: string;
  bullets?: string[];
  action?: { label: string; to: string };
}

export const QUICK_PROMPTS = [
  'Overdue tasks',
  'Low stock & cloth codes',
  'Total profit & wastage',
  'Pending bills',
  'Missing bills',
  'Can we handle 500 tracksuits?',
];

export function answerFactoryQuestion(rawQuery: string, state: ERPState): AssistantReply {
  const q = rawQuery.trim().toLowerCase();
  const today = todayISO();
  const empMap = new Map(state.employees.map((e) => [e.id, e]));
  const clientMap = new Map(state.clients.map((c) => [c.id, c]));
  const productMap = new Map(state.products.map((p) => [p.id, p]));
  const inventoryMap = new Map(state.inventory.map((i) => [i.id, i]));

  // 1. Overdue / due today / tailor / role tasks
  if (
    q.includes('overdue') ||
    q.includes('task') ||
    q.includes('remind') ||
    q.includes('deadline') ||
    q.includes('tailor') ||
    q.includes('embroidery') ||
    q.includes('designer') ||
    q.includes('transporter') ||
    q.includes('today')
  ) {
    const roleMatch = ['tailor', 'embroidery', 'designer', 'transporter', 'cutting', 'sourcing', 'finishing', 'packing'].find((r) =>
      q.includes(r)
    );
    const items: Array<{ label: string; isOverdue: boolean; isToday: boolean }> = [];
    for (const p of state.projects) {
      if (p.status === 'Completed') continue;
      for (const l of p.products) {
        const tasks =
          l.stageTasks && l.stageTasks.length > 0
            ? l.stageTasks
            : buildDefaultStageTasks(p.date, l.id, true, state.employees);
        const prodName = productMap.get(l.productId)?.name || 'Product';
        for (const t of tasks) {
          if (!t.required || t.status === 'Done' || t.status === 'Skipped') continue;
          const emp = t.assignedEmployeeId ? empMap.get(t.assignedEmployeeId) : undefined;
          if (roleMatch && !(emp?.role.toLowerCase().includes(roleMatch) || t.stage.toLowerCase().includes(roleMatch))) {
            continue;
          }
          const isOverdue = Boolean(t.deadline) && t.deadline < today;
          const isToday = t.deadline === today;
          if (roleMatch || isOverdue || isToday) {
            items.push({
              isOverdue,
              isToday,
              label: `${p.code} • ${t.stage} (${prodName}) → ${emp?.name || 'Unassigned'} (Due ${formatDateShort(t.deadline)}${isOverdue ? ' — Overdue' : isToday ? ' — Today' : ''})`,
            });
          }
        }
      }
    }
    if (items.length === 0) {
      return {
        text: roleMatch
          ? `No open tasks currently assigned for ${roleMatch}.`
          : 'No overdue or due-today tasks! All active stages are on schedule.',
        action: { label: 'Open Tasks Board', to: '/tasks' },
      };
    }
    return {
      text: `Found ${items.length} ${roleMatch ? `${roleMatch} ` : 'overdue / due-today '}stage task${items.length > 1 ? 's' : ''}:`,
      bullets: items.slice(0, 6).map((i) => i.label),
      action: { label: 'Open Tasks & Send WhatsApp Reminders', to: '/tasks' },
    };
  }

  // 2. Cloth code specific check (e.g. CL-NS-180, CL-MT-240, CL-PQ-220)
  const clothMatch = state.inventory.find(
    (i) => i.clothCode && q.includes(i.clothCode.toLowerCase())
  );
  if (clothMatch) {
    const rem = getItemRemainingStock(clothMatch);
    const status = getItemStockStatus(clothMatch);
    return {
      text: `${clothMatch.clothCode} — ${clothMatch.name} (${clothMatch.quality || clothMatch.specOrSize})`,
      bullets: [
        `Remaining stock: ${formatQty(rem)} ${clothMatch.unit} (${status})`,
        `Reorder level: ${clothMatch.reorderLevel} ${clothMatch.unit}`,
        `Weighted avg rate: ${formatINR(clothMatch.weightedAvgRate, 2)} / ${clothMatch.unit}`,
        `Stock value: ${formatINR(rem * clothMatch.weightedAvgRate, 0)}`,
      ],
      action: { label: 'View in Cloth & Packing Store', to: '/store' },
    };
  }

  // 3. Capacity / requirement check ("Can we handle 500 tracksuits?", "need for 300 uniforms")
  const qtyMatch = q.match(/(\d+)\s*(tracksuit|uniform|polo|t-shirt|tshirt|pcs|sets)?/);
  if (
    qtyMatch &&
    (q.includes('handle') || q.includes('need') || q.includes('require') || q.includes('order') || q.includes('can we'))
  ) {
    const qty = Math.max(1, parseInt(qtyMatch[1], 10));
    const lineKey = q.includes('uniform')
      ? 'Uniforms'
      : q.includes('polo') || q.includes('t-shirt') || q.includes('tshirt')
      ? 'T-Shirts'
      : 'Tracksuits';
    const tpl = state.products.find((p) => p.line === lineKey) || state.products[0];
    if (tpl) {
      const shortages: string[] = [];
      const summaryLines: string[] = [];
      for (const b of tpl.bomLines) {
        const inv = inventoryMap.get(b.inventoryItemId);
        const need = b.qtyPerPiece * qty;
        const stock = inv ? getItemRemainingStock(inv) : 0;
        if (inv?.group === 'fabric' || stock < need) {
          const line = `${inv?.clothCode ? `[${inv.clothCode}] ` : ''}${inv?.name || b.inventoryItemId}: need ${formatQty(need)} ${b.unit}, in stock ${formatQty(stock)} ${b.unit}${stock < need ? ' (SHORT!)' : ''}`;
          if (stock < need) shortages.push(line);
          else summaryLines.push(line);
        }
      }
      return {
        text:
          shortages.length > 0
            ? `For ${qty} ${tpl.name}: ${shortages.length} component shortage${shortages.length > 1 ? 's' : ''} detected before starting:`
            : `Yes! You have enough cloth & components in stock for ${qty} ${tpl.name}.`,
        bullets: [...shortages, ...summaryLines].slice(0, 6),
        action: { label: 'Check Calculator in Products', to: '/products' },
      };
    }
  }

  // 4. Low stock / inventory / polybags / cloth codes
  if (q.includes('stock') || q.includes('cloth') || q.includes('polybag') || q.includes('packing') || q.includes('short')) {
    const low = state.inventory.filter((i) => getItemStockStatus(i) !== 'In Stock');
    const fabrics = state.inventory.filter((i) => i.group === 'fabric');
    return {
      text:
        low.length > 0
          ? `${low.length} item${low.length > 1 ? 's are' : ' is'} at or below reorder level:`
          : 'All inventory items are comfortably in stock.',
      bullets: [
        ...low.map((i) => `Low: ${i.name} — ${formatQty(getItemRemainingStock(i))} ${i.unit} left (reorder at ${i.reorderLevel})`),
        ...fabrics.slice(0, 3).map((f) => `Cloth ${f.clothCode || f.sku}: ${formatQty(getItemRemainingStock(f))} ${f.unit} (${f.quality || f.name})`),
      ],
      action: { label: 'Open Cloth & Packing Store', to: '/store' },
    };
  }

  // 5. Specific project code (e.g. PRJ-2026-0002)
  const prjMatch = state.projects.find((p) => q.includes(p.code.toLowerCase()));
  if (prjMatch) {
    const fin = computeProjectFinancials(prjMatch, state);
    const client = clientMap.get(prjMatch.clientId);
    return {
      text: `${prjMatch.code} — ${client?.name || 'Client'} (${prjMatch.status})`,
      bullets: [
        `Units: ${fin.totalUnits.toLocaleString('en-IN')} | Revenue (ex-GST): ${formatINR(fin.revenueExGst, 0)}`,
        `Actual Material: ${formatINR(fin.actualConsumedMaterialCost, 0)} (Wastage incl.: ${formatINR(fin.wastageAndOveruseLoss, 0)})`,
        `Net P&L: ${formatINR(fin.netProfit, 0)} (${fin.netMarginPct.toFixed(1)}% margin)`,
        fin.hasOverWastage ? 'Alert: Over-Wastage detected on this project!' : 'Wastage within target.',
      ],
      action: { label: `Open ${prjMatch.code}`, to: `/projects/${prjMatch.id}` },
    };
  }

  // 6. Missing bills
  if (q.includes('missing')) {
    const mBills = state.bills.filter((b) => !b.billNo?.trim() || !b.receiptUrl);
    const mExp = state.expenses.filter((e) => !e.billAvailable || !e.receiptUrl);
    const mFees = state.projectFees.filter((f) => !f.billNo?.trim() || !f.receiptUrl);
    const total = mBills.length + mExp.length + mFees.length;
    return {
      text: `There are ${total} entries missing a bill # or receipt photo (mirrored to Google Sheets "Missing Bills Schedule"):`,
      bullets: [
        ...mBills.map((b) => `Vendor Bill: ${b.category} — ${b.notes || 'Missing receipt'}`),
        ...mExp.map((e) => `Expense: ${e.category} — ${formatINR(e.amount, 0)} (${e.description})`),
        ...mFees.map((f) => `Job Fee: ${f.operation} — ${f.notes || 'Bill pending'}`),
      ].slice(0, 6),
      action: { label: 'Open Missing Bills', to: '/bills' },
    };
  }

  // 7. Pending bills / dues / salaries
  if (q.includes('bill') || q.includes('due') || q.includes('pay') || q.includes('salary') || q.includes('wage')) {
    const pendingBills = state.bills.reduce((s, b) => s + getBillBalanceDue(b, state.payments), 0);
    const pendingSal =
      state.salaryRuns.reduce((s, r) => {
        const emp = empMap.get(r.employeeId);
        return s + Math.max(0, getSalaryNetPayable(r, emp?.monthlySalary || 0) - r.paidAmount);
      }, 0) +
      state.pieceRateLogs.reduce((s, l) => s + Math.max(0, l.qty * l.rate - l.paidAmount), 0);
    return {
      text: `Total pending payables: ${formatINRCompact(pendingBills + pendingSal)}`,
      bullets: [
        `Vendor Bills due (after deductions): ${formatINR(pendingBills, 0)}`,
        `Staff Salaries & Karigar wages due: ${formatINR(pendingSal, 0)}`,
      ],
      action: { label: 'Open Bills & Karigar Fees', to: '/bills' },
    };
  }

  // 8. Profit / loss / wastage / summary
  if (q.includes('profit') || q.includes('loss') || q.includes('wastage') || q.includes('margin') || q.includes('summary')) {
    const fins = state.projects.map((p) => computeProjectFinancials(p, state));
    const rev = fins.reduce((s, f) => s + f.revenueExGst, 0);
    const net = fins.reduce((s, f) => s + f.netProfit, 0);
    const wastage = fins.reduce((s, f) => s + f.wastageAndOveruseLoss, 0);
    const alertProjects = fins.filter((f) => f.hasOverWastage).map((f) => f.projectCode);
    return {
      text: `Across ${state.projects.length} projects, Net Profit is ${formatINRCompact(net)} (${rev > 0 ? ((net / rev) * 100).toFixed(1) : '0.0'}% margin).`,
      bullets: [
        `Total Revenue (ex-GST): ${formatINR(rev, 0)}`,
        `Total Wastage Loss (included inside Actual Cost): ${formatINR(wastage, 0)}`,
        alertProjects.length > 0
          ? `Over-Wastage Alert on: ${alertProjects.join(', ')}`
          : 'No projects currently over wastage threshold.',
      ],
      action: { label: 'Open Profit & Loss Report', to: '/reports' },
    };
  }

  // Default helpful response
  return {
    text: `I can check live VastraLedger data for you. Try asking about:`,
    bullets: [
      'Overdue tasks or tailor / embroidery assignments today',
      'Cloth codes (e.g., "Check CL-NS-180") or low stock items',
      'Capacity checks (e.g., "Can we handle 500 tracksuits?")',
      'Project status (e.g., "Status of PRJ-2026-0002")',
      'Total profit, over-wastage, pending bills, or missing receipts',
    ],
  };
}
