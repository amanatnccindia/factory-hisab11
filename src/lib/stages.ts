import type { ManufacturingStageName, ProductStageTask } from '@/types/erp';
import { addDays, format } from 'date-fns';

export interface StageDefinition {
  name: ManufacturingStageName;
  shortLabel: string;
  defaultRoleHint: string;
  dayOffset: number;
  optional?: boolean;
  description: string;
}

export const MANUFACTURING_STAGES: StageDefinition[] = [
  {
    name: 'Designing',
    shortLabel: 'Design',
    defaultRoleHint: 'Designer',
    dayOffset: 2,
    description: 'Finalize mockup, tech pack, colors, and logo placement.',
  },
  {
    name: 'Sourcing',
    shortLabel: 'Sourcing',
    defaultRoleHint: 'Sourcing',
    dayOffset: 5,
    description: 'Purchase cloth (by cloth code), trims, zips, and packing items.',
  },
  {
    name: 'Transport to Factory',
    shortLabel: 'Transport',
    defaultRoleHint: 'Transporter',
    dayOffset: 7,
    description: 'Pick up sourced material and deliver to the factory floor.',
  },
  {
    name: 'Cutting',
    shortLabel: 'Cutting',
    defaultRoleHint: 'Cutting',
    dayOffset: 10,
    description: 'Lay cloth rolls and cut size-wise panels.',
  },
  {
    name: 'Arranging & Patterns',
    shortLabel: 'Patterns',
    defaultRoleHint: 'Pattern',
    dayOffset: 12,
    description: 'Arrange bundles size-wise and set patterns/markers.',
  },
  {
    name: 'Embroidery',
    shortLabel: 'Embroidery',
    defaultRoleHint: 'Embroidery',
    dayOffset: 15,
    optional: true,
    description: 'Logo embroidery or printing (skip if not required for this product).',
  },
  {
    name: 'Stitching',
    shortLabel: 'Stitching',
    defaultRoleHint: 'Tailor',
    dayOffset: 20,
    description: 'Tailoring and garment assembly.',
  },
  {
    name: 'Finishing',
    shortLabel: 'Finishing',
    defaultRoleHint: 'Finishing',
    dayOffset: 22,
    description: 'Thread cutting, ironing, buttoning, and QC check.',
  },
  {
    name: 'Packaging',
    shortLabel: 'Packaging',
    defaultRoleHint: 'Packing',
    dayOffset: 24,
    description: 'Polybag packing, hang tags, barcodes, and master cartons.',
  },
];

export function buildDefaultStageTasks(
  startDateIso: string,
  projectProductId: string,
  embroideryRequired = true,
  employees: Array<{ id: string; role: string }> = []
): ProductStageTask[] {
  const base = startDateIso ? new Date(startDateIso) : new Date();
  return MANUFACTURING_STAGES.map((def, idx) => {
    const matchedEmp = employees.find((e) =>
      e.role.toLowerCase().includes(def.defaultRoleHint.toLowerCase())
    );
    const deadlineDate = addDays(isNaN(base.getTime()) ? new Date() : base, def.dayOffset);
    return {
      id: `st-${projectProductId}-${idx + 1}`,
      stage: def.name,
      order: idx + 1,
      required: def.optional ? embroideryRequired : true,
      assignedEmployeeId: matchedEmp?.id || undefined,
      deadline: format(deadlineDate, 'yyyy-MM-dd'),
      status: idx === 0 ? 'In Progress' : 'Pending',
      notes: '',
    };
  });
}

export function buildReminderMessage(params: {
  brandName: string;
  employeeName: string;
  projectCode: string;
  productName: string;
  qty: number;
  stage: string;
  deadline: string;
  notes?: string;
}): string {
  const { brandName, employeeName, projectCode, productName, qty, stage, deadline, notes } = params;
  const lines = [
    `Hello ${employeeName},`,
    `Reminder from ${brandName}:`,
    `Please complete *${stage}* for:`,
    `• Project: ${projectCode}`,
    `• Product: ${productName} (${qty} pcs/sets)`,
    `• Deadline: ${deadline}`,
  ];
  if (notes?.trim()) lines.push(`• Note: ${notes.trim()}`);
  lines.push(`Please update status once started/done. Thank you!`);
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const formatted = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return formatted ? `https://wa.me/${formatted}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
