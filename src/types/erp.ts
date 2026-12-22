export type UnitType = 'meters' | 'kg' | 'rolls' | 'pcs' | 'sets' | 'cones' | 'boxes';

export type ItemGroup = 'fabric' | 'trim' | 'packing';

export type ManufacturingStageName =
  | 'Designing'
  | 'Sourcing'
  | 'Transport to Factory'
  | 'Cutting'
  | 'Arranging & Patterns'
  | 'Embroidery'
  | 'Stitching'
  | 'Finishing'
  | 'Packaging';

export type StageTaskStatus = 'Pending' | 'In Progress' | 'Done' | 'Skipped';

export interface ProductStageTask {
  id: string;
  stage: ManufacturingStageName;
  order: number;
  required: boolean;
  assignedEmployeeId?: string;
  deadline: string;
  status: StageTaskStatus;
  lastReminderSentAt?: string;
  notes?: string;
}

export type ProjectStatus =
  | 'Draft'
  | 'Confirmed'
  | 'Cutting'
  | 'Stitching'
  | 'Finishing'
  | 'Packing'
  | 'Dispatched'
  | 'Completed';

export type GstMode = 'CGST+SGST' | 'IGST' | 'Ex-GST';

export type OverheadAllocationRule = 'None' | 'Revenue Share' | 'Units';

export type PaymentMode = 'UPI' | 'NEFT/RTGS' | 'Bank' | 'Cash' | 'Cheque';

export type SyncDriverMode = 'demo' | 'supabase_edge' | 'apps_script';

export type SyncSortDirection = 'asc' | 'desc';

export type SyncJobStatus = 'pending' | 'synced' | 'failed';

export type SyncTabName =
  | 'Summary (CA View)'
  | 'Master Ledger (All Events)'
  | 'Projects & P&L'
  | 'Inventory & Packing'
  | 'Production & Averages'
  | 'Bills & Vendor Payments'
  | 'Expenses'
  | 'Salaries & Karigar Wages'
  | 'Missing Bills Schedule';

export interface OrgSettings {
  brandName: string;
  companyLegalName: string;
  gstin: string;
  address: string;
  phone: string;
  projectPrefix: string;
  wastageAlertThresholdPct: number;
  defaultOverheadRule: OverheadAllocationRule;
  defaultGstRate: number;
  dataMode: 'demo' | 'supabase';
  theme?: 'light' | 'dark';
  accountantCanSeeActualCost?: boolean;
}

export interface SheetSyncConfig {
  driverMode: SyncDriverMode;
  sheetIdOrUrl: string;
  appsScriptUrl: string;
  syncSecret: string;
  sortDirection: SyncSortDirection;
  autoSyncOnSave: boolean;
  lastSyncedAt: string | null;
  status: 'idle' | 'syncing' | 'connected' | 'error';
  lastMessage: string;
}

export interface SyncQueueItem {
  id: string;
  recordId: string;
  targetTab: SyncTabName;
  action: 'upsert' | 'delete' | 'full_resync';
  summary: string;
  status: SyncJobStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  syncedAt?: string;
}

export interface Client {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  state: string;
  gstin: string;
  defaultSalespersonId: string;
  address?: string;
}

export interface Salesperson {
  id: string;
  name: string;
  phone: string;
  region: string;
}

export interface Vendor {
  id: string;
  name: string;
  category: 'Fabric Supplier' | 'Trim & Packing' | 'Job-Work Karigar' | 'Transport / Misc';
  phone: string;
  gstin: string;
  upiOrBank: string;
  bankName?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  address?: string;
  state: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  clothCode?: string;
  quality?: string;
  name: string;
  group: ItemGroup;
  unit: UnitType;
  altUnit?: string;
  altConversionFactor?: number; // e.g. 1 kg = 3.2 meters
  freightCostPerUnit?: number; // folded into landed valuation rate
  specOrSize: string;
  openingQty: number;
  inQty: number;
  issuedQty: number;
  returnedUsableQty: number;
  scrapQty: number;
  reorderLevel: number;
  weightedAvgRate: number;
  useCase?: string;
  notes?: string;
}

export interface FabricRoll {
  id: string;
  inventoryItemId: string;
  lotNo: string;
  rollNo: string;
  gsm: number;
  shade: string;
  qty: number;
  unit: UnitType;
  status: 'Available' | 'Partial' | 'Issued';
  receivedDate: string;
}

export interface BOMLine {
  id: string;
  inventoryItemId: string;
  group: ItemGroup;
  qtyPerPiece: number;
  unit: UnitType;
  unitRate?: number;
  wastageAllowancePct: number;
  useCase?: string;
  notes?: string;
}

export interface ProductDefaultFee {
  id: string;
  operation: string;
  quotedRatePerPiece?: number;
  ratePerPiece: number;
}

export interface ProductTemplate {
  id: string;
  code: string;
  name: string;
  line: string;
  unitLabel: 'set' | 'pc';
  description: string;
  imageUrl?: string;
  designName?: string;
  designNotes?: string;
  defaultSaleRate: number;
  bomLines: BOMLine[];
  defaultFees: ProductDefaultFee[];
}

export interface SizeGrid {
  XS: number;
  S: number;
  M: number;
  L: number;
  XL: number;
  XXL: number;
  Custom: number;
}

export interface ProjectProductLine {
  id: string;
  productId: string;
  colorVariant: string;
  sizes: SizeGrid;
  totalUnits: number;
  saleRate: number;
  rateIncludesGst: boolean;
  gstRatePct: number;
  cutQty: number;
  stitchedQty: number;
  qcPassedQty: number;
  rejectedQty: number;
  salvageValuePerRejected: number;
  packedQty: number;
  dispatchedQty: number;
  stageTasks?: ProductStageTask[];
}

export interface ProductionUsageEntry {
  id: string;
  date: string;
  time: string;
  projectId: string;
  projectProductId: string;
  inventoryItemId: string;
  issuedQty: number;
  usableReturnedQty: number;
  explicitScrapQty: number;
  notes?: string;
}

export interface StockMovement {
  id: string;
  date: string;
  time: string;
  inventoryItemId: string;
  projectId?: string;
  type: 'Opening' | 'Purchase In' | 'Issue' | 'Return Usable' | 'Scrap / Wastage' | 'Adjustment';
  qty: number;
  unitRate: number;
  refNote: string;
  loggedBy: string;
}

export interface BillLineItem {
  id: string;
  inventoryItemId?: string;
  description: string;
  qty: number;
  unit: UnitType;
  rate: number;
  gstPct: number;
}

export interface BillDeduction {
  id: string;
  type:
    | 'Cloth Supplied by Factory'
    | 'Porter / Transport Paid'
    | 'Debit Note'
    | 'Advance Paid'
    | 'Rate Dispute';
  description: string;
  qty?: number;
  rate?: number;
  amount: number;
}

export interface Bill {
  id: string;
  billNo: string;
  date: string;
  time: string;
  dueDate: string;
  vendorId: string;
  projectId?: string;
  category: 'Fabric' | 'Trims' | 'Packing' | 'Job-Work' | 'Transport' | 'Misc';
  items: BillLineItem[];
  deductions: BillDeduction[];
  gstAmount: number;
  receiptUrl?: string;
  receiptName?: string;
  notes?: string;
  loggedBy: string;
}

export interface Payment {
  id: string;
  date: string;
  time: string;
  targetType: 'bill' | 'project_fee' | 'salary';
  targetId: string;
  projectId?: string;
  vendorOrStaffName: string;
  amount: number;
  mode: PaymentMode;
  refUtr: string;
  notes?: string;
}

export interface ProjectFee {
  id: string;
  date: string;
  time: string;
  projectId: string;
  projectProductId?: string;
  vendorId: string;
  operation: string;
  qty: number;
  rate: number;
  flatOverride?: number;
  billNo?: string;
  receiptUrl?: string;
  notes?: string;
  loggedBy: string;
}

export interface Expense {
  id: string;
  date: string;
  time: string;
  category:
    | 'Porter/Freight'
    | 'Courier'
    | 'Electricity'
    | 'Rent'
    | 'Machine Repair'
    | 'Thread/Oil'
    | 'Tea/Welfare'
    | 'Misc';
  description: string;
  projectId?: string; // undefined = General Factory Overhead
  projectProductId?: string;
  stage?: ManufacturingStageName;
  amount: number;
  mode: PaymentMode;
  billAvailable: boolean;
  billNo?: string;
  receiptUrl?: string;
  loggedBy: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  payType: 'Fixed Monthly' | 'Piece-Rate Karigar' | 'Hybrid';
  monthlySalary: number;
  defaultPieceRate: number;
  phone: string;
  bankOrUpi: string;
  aadhaarNumber?: string;
  bankName?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  address?: string;
  active: boolean;
}

export interface SalaryRun {
  id: string;
  month: string; // e.g., '2026-12'
  date: string;
  time: string;
  employeeId: string;
  daysPresent: number;
  workingDays: number;
  leaves: number;
  overtimeAmount: number;
  bonusAmount: number;
  advanceDeduction: number;
  otherDeduction: number;
  paidAmount: number;
  mode?: PaymentMode;
  refUtr?: string;
  notes?: string;
}

export interface PieceRateLog {
  id: string;
  date: string;
  time: string;
  employeeId: string;
  projectId: string;
  projectProductId: string;
  operation: string;
  qty: number;
  rate: number;
  paidAmount: number;
  mode?: PaymentMode;
  refUtr?: string;
  notes?: string;
}

export interface Project {
  id: string;
  code: string;
  date: string;
  time: string;
  deliveryDate: string;
  clientId: string;
  salespersonId: string;
  status: ProjectStatus;
  gstMode: GstMode;
  notes: string;
  products: ProjectProductLine[];
  createdBy: string;
  updatedAt: string;
}

export interface ERPState {
  settings: OrgSettings;
  syncConfig: SheetSyncConfig;
  syncQueue: SyncQueueItem[];
  clients: Client[];
  salespersons: Salesperson[];
  vendors: Vendor[];
  inventory: InventoryItem[];
  fabricRolls: FabricRoll[];
  products: ProductTemplate[];
  projects: Project[];
  productionUsage: ProductionUsageEntry[];
  stockMovements: StockMovement[];
  bills: Bill[];
  payments: Payment[];
  projectFees: ProjectFee[];
  expenses: Expense[];
  employees: Employee[];
  salaryRuns: SalaryRun[];
  pieceRateLogs: PieceRateLog[];
  samples?: SampleRecord[];
  racks?: RackRecord[];
  handovers?: HandoverRecord[];
  dispatches?: DispatchRecord[];
  purchaseOrders?: PurchaseOrderRecord[];
  machines?: MachineRecord[];
  aqlInspections?: AqlInspectionRecord[];
  cutPlans?: CutPlanRecord[];
  sewingLines?: SewingLineRecord[];
  collections?: CollectionRecord[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

export interface SampleRecord {
  id: string;
  sampleCode: string;
  projectId?: string;
  sampleType?: 'Pitch Sample (Before PO)' | 'PO-Specific Sample (Logo / Tender)';
  styleName: string;
  buyerName: string;
  stage: 'Proto' | 'Fit' | 'Salesman' | 'Size Set' | 'PP' | 'TOP';
  logoSpec?: string;
  sizeSetNotes?: string;
  qty: number;
  dueDate: string;
  courier?: string;
  trackingNo?: string;
  status: 'Awaiting Buyer' | 'Approved' | 'Rejected' | 'Resubmitted';
  notes?: string;
}

export interface RackRecord {
  id: string;
  zone: string;
  rackCode: string;
  capacityBundles: number;
  usedBundles: number;
  notes?: string;
}

export interface HandoverRecord {
  id: string;
  date: string;
  projectCode: string;
  fromStage: ManufacturingStageName;
  toStage: ManufacturingStageName;
  qty: number;
  handedBy: string;
  receivedBy: string;
  status: 'Pending' | 'Accepted';
}

export interface DispatchRecord {
  id: string;
  date: string;
  projectId?: string;
  projectCode: string;
  buyerName: string;
  cartons: number;
  unitsShipped: number;
  transporter: string;
  lrTrackingNo: string;
  status: 'Ready' | 'Dispatched' | 'Delivered' | 'Held';
}

export interface PurchaseOrderRecord {
  id: string;
  poNo: string;
  date: string;
  vendorId?: string;
  vendorName: string;
  itemName: string;
  qty: number;
  unit: UnitType;
  rate: number;
  freightCost: number;
  status: 'Open' | 'Converted to Bill' | 'Cancelled';
}

export interface MachineRecord {
  id: string;
  machineCode: string;
  name: string;
  type: 'Sewing' | 'Overlock' | 'Flatlock' | 'Embroidery' | 'Cutting' | 'Iron / Press';
  status: 'Running' | 'Maintenance Due' | 'Breakdown';
  lastServiceDate: string;
  repairCostTotal: number;
  notes?: string;
}

export interface AqlInspectionRecord {
  id: string;
  inspectionNo: string;
  date: string;
  poNumber: string;
  buyerName: string;
  styleName: string;
  lotSize: number;
  sampleSize: number;
  defectsCount: number;
  dhuPct: number;
  aqlLevel: '1.5' | '2.5' | '4.0';
  result: 'Pass' | 'Fail' | 'Pending';
  defectNotes?: string;
}

export interface CutPlanRecord {
  id: string;
  planCode: string;
  date: string;
  timeSlot: string;
  buyerName: string;
  styleName: string;
  fabricSpec: string;
  tableName: string;
  layers: number;
  plannedPcs: number;
  actualPcs: number;
  sizesCount: number;
  efficiencyPct: number;
  status: 'Completed' | 'Active' | 'Scheduled' | 'Delayed';
}

export interface SewingLineRecord {
  id: string;
  lineName: string;
  productType: string;
  status: 'Running' | 'Warning' | 'Idle';
  currentPo: string;
  operators: number;
  outputPerHr: number;
  targetPerHr: number;
  dhuPct: number;
  progressPct: number;
  alertNote?: string;
}

export interface CollectionRecord {
  id: string;
  code: string;
  name: string;
  season: string;
  buyerName: string;
  stylesCount: number;
  status: 'Design' | 'Sampling' | 'Production' | 'Shipped';
  launchDate: string;
  progressPct: number;
}
