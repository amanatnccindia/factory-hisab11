import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  getBillBalanceDue,
  getBillDeductionsTotal,
  getBillGrossTotal,
  getBillNetPayable,
  getBillPaidTotal,
  getBillStatus,
  getProjectFeeAmount,
} from '@/lib/calculations';
import { formatDateShort, formatINR, nowTimeHHMM, todayISO } from '@/lib/format';
import type { PaymentMode, Vendor } from '@/types/erp';
import { Badge, Button, Card, PageHeader, SheetModal, UnderlineTabs } from '@/components/ui/Atelier';

export const BillsPage: React.FC = () => {
  const { state, addExpense, addPayment, addVendor, updateVendor, deleteVendor } = useERP();
  const [tab, setTab] = useState('bills');
  const today = todayISO();

  // Add / Edit Vendor modal state
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [vName, setVName] = useState('');
  const [vCategory, setVCategory] = useState<Vendor['category']>('Fabric Supplier');
  const [vGstin, setVGstin] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vState, setVState] = useState('');
  const [vBankName, setVBankName] = useState('');
  const [vBankAcc, setVBankAcc] = useState('');
  const [vIfsc, setVIfsc] = useState('');
  const [vUpi, setVUpi] = useState('');
  const [vAddress, setVAddress] = useState('');

  const openAddVendor = () => {
    setEditingVendorId(null);
    setVName('');
    setVCategory('Fabric Supplier');
    setVGstin('');
    setVPhone('');
    setVState('');
    setVBankName('');
    setVBankAcc('');
    setVIfsc('');
    setVUpi('');
    setVAddress('');
    setVendorModalOpen(true);
  };

  const openEditVendor = (v: Vendor) => {
    setEditingVendorId(v.id);
    setVName(v.name);
    setVCategory(v.category);
    setVGstin(v.gstin || '');
    setVPhone(v.phone || '');
    setVState(v.state || '');
    setVBankName(v.bankName || '');
    setVBankAcc(v.bankAccountNo || '');
    setVIfsc(v.ifscCode || '');
    setVUpi(v.upiOrBank || '');
    setVAddress(v.address || '');
    setVendorModalOpen(true);
  };

  const handleSaveVendor = () => {
    if (!vName.trim()) return;
    const payload = {
      name: vName.trim(),
      category: vCategory,
      gstin: vGstin.trim().toUpperCase(),
      phone: vPhone.trim(),
      state: vState.trim(),
      bankName: vBankName.trim() || undefined,
      bankAccountNo: vBankAcc.trim() || undefined,
      ifscCode: vIfsc.trim().toUpperCase() || undefined,
      upiOrBank: vUpi.trim(),
      address: vAddress.trim() || undefined,
    };
    if (editingVendorId) {
      updateVendor(editingVendorId, payload);
    } else {
      addVendor(payload);
    }
    setVendorModalOpen(false);
  };

  const [expOpen, setExpOpen] = useState(false);
  const [expCat, setExpCat] = useState<'Porter/Freight' | 'Courier' | 'Electricity' | 'Rent' | 'Machine Repair' | 'Thread/Oil' | 'Tea/Welfare' | 'Misc'>('Porter/Freight');
  const [expDesc, setExpDesc] = useState('');
  const [expProjectId, setExpProjectId] = useState('');
  const [expAmt, setExpAmt] = useState(500);
  const [expMode, setExpMode] = useState<PaymentMode>('UPI');
  const [expBillAvail, setExpBillAvail] = useState(false);

  const [payBillId, setPayBillId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState(0);
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payUtr, setPayUtr] = useState('');

  const vendorMap = new Map(state.vendors.map((v) => [v.id, v]));
  const projectMap = new Map(state.projects.map((p) => [p.id, p]));

  const missingBillsCount =
    state.bills.filter((b) => !b.billNo?.trim() || !b.receiptUrl).length +
    state.expenses.filter((e) => !e.billAvailable || !e.receiptUrl).length +
    state.projectFees.filter((f) => !f.billNo?.trim() || !f.receiptUrl).length;

  const handleSaveExpense = () => {
    if (!expDesc.trim() || expAmt <= 0) return;
    addExpense({
      date: todayISO(),
      time: nowTimeHHMM(),
      category: expCat,
      description: expDesc.trim(),
      projectId: expProjectId || undefined,
      amount: expAmt,
      mode: expMode,
      billAvailable: expBillAvail,
      loggedBy: 'Accountant',
    });
    setExpOpen(false);
    setExpDesc('');
  };

  const handlePayBill = () => {
    if (!payBillId || payAmt <= 0) return;
    const bill = state.bills.find((b) => b.id === payBillId);
    if (!bill) return;
    addPayment({
      date: todayISO(),
      time: nowTimeHHMM(),
      targetType: 'bill',
      targetId: bill.id,
      projectId: bill.projectId,
      vendorOrStaffName: vendorMap.get(bill.vendorId)?.name || 'Vendor',
      amount: payAmt,
      mode: payMode,
      refUtr: payUtr || 'MANUAL',
    });
    setPayBillId(null);
    setPayUtr('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bills & Karigar Fees"
        subtitle="Vendor invoices with smart deductions (cloth supplied, porter paid), payouts, and quick expenses."
        actions={
          <Button variant="primary" onClick={() => setExpOpen(true)}>
            <Plus className="w-4 h-4" /> Quick Expense
          </Button>
        }
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'bills', label: 'Vendor Bills', count: state.bills.length },
          { id: 'fees', label: 'Product / Job Fees', count: state.projectFees.length },
          { id: 'expenses', label: 'Quick Expenses', count: state.expenses.length },
          { id: 'vendors', label: 'Vendors', count: state.vendors.length },
          { id: 'missing', label: 'Missing Bills', count: missingBillsCount },
        ]}
      />

      {tab === 'bills' && (
        <div className="space-y-3">
          {state.bills.map((bill) => {
            const vendor = vendorMap.get(bill.vendorId);
            const gross = getBillGrossTotal(bill);
            const ded = getBillDeductionsTotal(bill);
            const net = getBillNetPayable(bill);
            const paid = getBillPaidTotal(bill.id, state.payments);
            const balance = getBillBalanceDue(bill, state.payments);
            const status = getBillStatus(bill, state.payments, today);

            return (
              <Card key={bill.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-serif text-lg font-medium text-navy">
                        {bill.billNo || 'Draft (No Bill #)'}
                      </span>
                      <Badge tone={status === 'Paid' ? 'sage' : status === 'Overdue' ? 'terracotta' : status === 'Partial' ? 'ochre' : 'linen'}>
                        {status}
                      </Badge>
                      {(!bill.billNo || !bill.receiptUrl) && (
                        <Badge tone="ochre">Missing Receipt</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-muted mt-0.5">
                      {vendor?.name} • {bill.category} • {formatDateShort(bill.date)} • Due {formatDateShort(bill.dueDate)}
                    </p>
                  </div>
                  {balance > 0 && (
                    <Button
                      variant="brass"
                      size="sm"
                      onClick={() => {
                        setPayBillId(bill.id);
                        setPayAmt(Math.round(balance));
                      }}
                    >
                      Record Payout ({formatINR(balance, 0)})
                    </Button>
                  )}
                </div>

                {bill.deductions.length > 0 && (
                  <div className="rounded-[10px] bg-canvas border border-border-warm p-3 space-y-1 text-xs">
                    <div className="font-semibold text-brass-dark uppercase tracking-wide text-[10px] mb-1">
                      Smart Deductions Applied
                    </div>
                    {bill.deductions.map((d) => (
                      <div key={d.id} className="flex justify-between gap-2">
                        <span className="text-slate-muted">{d.type}: {d.description}</span>
                        <span className="tabular-nums font-medium text-terracotta-text">−{formatINR(d.amount, 0)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-border-warm text-xs tabular-nums">
                  <div><span className="text-slate-subtle block">Gross</span><strong>{formatINR(gross, 0)}</strong></div>
                  <div><span className="text-slate-subtle block">Deductions</span><strong className="text-terracotta-text">−{formatINR(ded, 0)}</strong></div>
                  <div><span className="text-slate-subtle block">Net Payable</span><strong className="text-navy">{formatINR(net, 0)}</strong></div>
                  <div><span className="text-slate-subtle block">Paid</span><strong className="text-sage-text">{formatINR(paid, 0)}</strong></div>
                  <div className="sm:text-right"><span className="text-slate-subtle block">Balance Due</span><strong className={balance > 0 ? 'text-ochre-text' : 'text-sage-text'}>{formatINR(balance, 0)}</strong></div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'fees' && (
        <Card padded={false} className="overflow-hidden">
          <div className="touch-scroll-x">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-left px-4 py-3 font-medium">Project</th>
                  <th className="text-left px-4 py-3 font-medium">Operation</th>
                  <th className="text-left px-4 py-3 font-medium">Vendor</th>
                  <th className="text-right px-4 py-3 font-medium">Qty × Rate</th>
                  <th className="text-right px-4 py-3 font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {state.projectFees.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 text-xs text-slate-muted">{formatDateShort(f.date)}</td>
                    <td className="px-4 py-3 font-medium text-navy">{projectMap.get(f.projectId)?.code}</td>
                    <td className="px-4 py-3">{f.operation}</td>
                    <td className="px-4 py-3 text-slate-muted">{vendorMap.get(f.vendorId)?.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{f.qty} × ₹{f.rate}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">{formatINR(getProjectFeeAmount(f), 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'expenses' && (
        <Card padded={false} className="overflow-hidden">
          <div className="touch-scroll-x">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-left px-4 py-3 font-medium">Category</th>
                  <th className="text-left px-4 py-3 font-medium">Description</th>
                  <th className="text-left px-4 py-3 font-medium">Tag</th>
                  <th className="text-right px-4 py-3 font-medium">Amount</th>
                  <th className="text-left px-4 py-3 font-medium">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {state.expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 text-xs text-slate-muted">{formatDateShort(e.date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-ink">{e.category}</td>
                    <td className="px-4 py-3 text-slate-muted">{e.description}</td>
                    <td className="px-4 py-3"><Badge tone={e.projectId ? 'navy' : 'linen'}>{e.projectId ? projectMap.get(e.projectId)?.code : 'Overhead'}</Badge></td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">{formatINR(e.amount, 0)}</td>
                    <td className="px-4 py-3"><Badge tone={e.billAvailable ? 'sage' : 'ochre'}>{e.billAvailable ? 'Yes' : 'Missing'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'vendors' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-xs text-slate-muted">Manage fabric suppliers, karigars, and transporters with GSTIN and bank account details.</p>
            <Button variant="primary" size="sm" onClick={openAddVendor}>
              <Plus className="w-3.5 h-3.5" /> Add Vendor
            </Button>
          </div>
          {state.vendors.length === 0 ? (
            <Card className="py-10 text-center space-y-2.5">
              <p className="text-sm text-slate-muted">No vendors added yet.</p>
              <Button variant="primary" size="sm" onClick={openAddVendor}><Plus className="w-3.5 h-3.5" /> Add First Vendor</Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.vendors.map((v) => (
                <Card key={v.id} className="space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-ink truncate">{v.name}</h3>
                      <p className="text-xs text-slate-muted">{v.category}{v.state ? ` • ${v.state}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge tone={v.gstin ? 'navy' : 'linen'}>{v.gstin ? `GST: ${v.gstin}` : 'No GST'}</Badge>
                      <button type="button" onClick={() => openEditVendor(v)} className="p-1.5 rounded-lg text-navy hover:bg-navy-soft" title="Edit vendor">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => deleteVendor(v.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg" title="Delete vendor">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-muted pt-2 border-t border-border-warm">
                    <div>Phone: <strong className="text-slate-ink">{v.phone || '—'}</strong></div>
                    <div>UPI: <strong className="text-slate-ink">{v.upiOrBank || '—'}</strong></div>
                    <div>Bank: <strong className="text-slate-ink">{v.bankName || '—'}</strong></div>
                    <div>A/C: <strong className="text-slate-ink tabular-nums">{v.bankAccountNo || '—'}</strong></div>
                    <div>IFSC: <strong className="text-slate-ink uppercase">{v.ifscCode || '—'}</strong></div>
                    {v.address && <div className="sm:col-span-2 truncate">Address: <strong className="text-slate-ink">{v.address}</strong></div>}
                  </div>
                </Card>
              ))}
            </div>
          )}

          <SheetModal open={vendorModalOpen} onClose={() => setVendorModalOpen(false)} title={editingVendorId ? 'Edit Vendor Details' : 'Add New Vendor'} subtitle="Store GST number (GSTIN), bank account, IFSC, UPI, and contact details.">
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="atelier-label">Vendor / Firm Name</label>
                  <input className="atelier-input" placeholder="e.g. Sharma Fabrics Pvt Ltd" value={vName} onChange={(e) => setVName(e.target.value)} />
                </div>
                <div>
                  <label className="atelier-label">Category</label>
                  <select className="atelier-input" value={vCategory} onChange={(e) => setVCategory(e.target.value as Vendor['category'])}>
                    <option value="Fabric Supplier">Fabric Supplier</option>
                    <option value="Trim & Packing">Trim &amp; Packing</option>
                    <option value="Job-Work Karigar">Job-Work Karigar</option>
                    <option value="Transport / Misc">Transport / Misc</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="atelier-label">GST Number (GSTIN)</label>
                  <input className="atelier-input uppercase" placeholder="e.g. 07ABCDE1234F1Z5" value={vGstin} onChange={(e) => setVGstin(e.target.value.toUpperCase())} />
                </div>
                <div>
                  <label className="atelier-label">Phone / WhatsApp</label>
                  <input className="atelier-input" placeholder="+91 98..." value={vPhone} onChange={(e) => setVPhone(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="atelier-label">State</label>
                  <input className="atelier-input" placeholder="e.g. Delhi, UP, Gujarat" value={vState} onChange={(e) => setVState(e.target.value)} />
                </div>
                <div>
                  <label className="atelier-label">UPI ID</label>
                  <input className="atelier-input" placeholder="vendor@upi" value={vUpi} onChange={(e) => setVUpi(e.target.value)} />
                </div>
              </div>
              <div className="rounded-xl border border-border-warm bg-canvas p-3 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-ink">Bank Account Details</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="atelier-label">Bank Name</label>
                    <input className="atelier-input bg-white" placeholder="HDFC / SBI" value={vBankName} onChange={(e) => setVBankName(e.target.value)} />
                  </div>
                  <div>
                    <label className="atelier-label">Account Number</label>
                    <input className="atelier-input bg-white tabular-nums" placeholder="A/C number" value={vBankAcc} onChange={(e) => setVBankAcc(e.target.value)} />
                  </div>
                  <div>
                    <label className="atelier-label">IFSC Code</label>
                    <input className="atelier-input bg-white uppercase" placeholder="HDFC0001234" value={vIfsc} onChange={(e) => setVIfsc(e.target.value.toUpperCase())} />
                  </div>
                </div>
                <div>
                  <label className="atelier-label">Address</label>
                  <input className="atelier-input bg-white" placeholder="Shop / factory address" value={vAddress} onChange={(e) => setVAddress(e.target.value)} />
                </div>
              </div>
              <Button variant="primary" className="w-full" onClick={handleSaveVendor}>
                {editingVendorId ? 'Save Vendor Details' : 'Add Vendor'}
              </Button>
            </div>
          </SheetModal>
        </div>
      )}

      {tab === 'missing' && (
        <Card>
          <p className="text-xs text-slate-muted mb-3">
            These entries automatically mirror into the <strong>Missing Bills Schedule</strong> tab in Google Sheets so your accountant can follow up.
          </p>
          <div className="divide-y divide-border-warm text-sm">
            {state.bills
              .filter((b) => !b.billNo?.trim() || !b.receiptUrl)
              .map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <div className="font-medium text-navy">Vendor Bill — {vendorMap.get(b.vendorId)?.name}</div>
                    <div className="text-xs text-ochre-text">{b.notes || 'Missing bill # or photo'}</div>
                  </div>
                  <span className="font-semibold tabular-nums">{formatINR(getBillNetPayable(b), 0)}</span>
                </div>
              ))}
            {state.expenses
              .filter((e) => !e.billAvailable || !e.receiptUrl)
              .map((e) => (
                <div key={e.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <div className="font-medium text-navy">Expense — {e.category}</div>
                    <div className="text-xs text-ochre-text">{e.description}</div>
                  </div>
                  <span className="font-semibold tabular-nums">{formatINR(e.amount, 0)}</span>
                </div>
              ))}
          </div>
        </Card>
      )}

      <SheetModal open={expOpen} onClose={() => setExpOpen(false)} title="Quick 10-Second Expense">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Category</label>
              <select className="atelier-input" value={expCat} onChange={(e) => setExpCat(e.target.value as typeof expCat)}>
                {['Porter/Freight', 'Courier', 'Electricity', 'Rent', 'Machine Repair', 'Thread/Oil', 'Tea/Welfare', 'Misc'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="atelier-label">Amount (₹)</label>
              <input type="number" className="atelier-input tabular-nums" value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value) || 0)} />
            </div>
          </div>
          <div>
            <label className="atelier-label">Description</label>
            <input className="atelier-input" placeholder="e.g. Tempo freight from Noida unit" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Tag to Project (or Overhead)</label>
              <select className="atelier-input" value={expProjectId} onChange={(e) => setExpProjectId(e.target.value)}>
                <option value="">General Factory Overhead</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="atelier-label">Payment Mode</label>
              <select className="atelier-input" value={expMode} onChange={(e) => setExpMode(e.target.value as PaymentMode)}>
                {['UPI', 'Cash', 'NEFT/RTGS', 'Bank', 'Cheque'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-ink pt-1">
            <input type="checkbox" checked={expBillAvail} onChange={(e) => setExpBillAvail(e.target.checked)} />
            Bill / receipt is available
          </label>
          <Button variant="primary" className="w-full" onClick={handleSaveExpense}>Save Expense</Button>
        </div>
      </SheetModal>

      <SheetModal open={Boolean(payBillId)} onClose={() => setPayBillId(null)} title="Record Vendor Payout">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Amount (₹)</label>
            <input type="number" className="atelier-input tabular-nums" value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value) || 0)} />
          </div>
          <div>
            <label className="atelier-label">Payment Mode</label>
            <select className="atelier-input" value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)}>
              {['UPI', 'NEFT/RTGS', 'Bank', 'Cash', 'Cheque'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="atelier-label">UTR / Reference #</label>
            <input className="atelier-input" placeholder="Optional bank ref" value={payUtr} onChange={(e) => setPayUtr(e.target.value)} />
          </div>
          <Button variant="primary" className="w-full" onClick={handlePayBill}>Confirm Payment</Button>
        </div>
      </SheetModal>
    </div>
  );
};
