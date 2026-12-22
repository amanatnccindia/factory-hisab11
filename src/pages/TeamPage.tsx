import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, KeyRound, Plus, ShieldCheck, Trash2, UserPlus, XCircle } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import {
  ALL_FEATURE_KEYS,
  ALL_FEATURES,
  getDefaultPermissionsForRole,
  useAuth,
  type FeatureKey,
  type UserRole,
} from '@/store/useAuthStore';
import { getSalaryGross, getSalaryNetPayable } from '@/lib/calculations';
import { formatDateShort, formatINR, nowTimeHHMM, todayISO } from '@/lib/format';
import { Badge, Button, Card, PageHeader, SheetModal, UnderlineTabs } from '@/components/ui/Atelier';

export const TeamPage: React.FC = () => {
  const { state, addPieceRateLog, markSalaryPaid, addEmployee, updateEmployee, deleteEmployee, pushToast } = useERP();
  const {
    accounts,
    createAccount,
    approveUser,
    rejectUser,
    updateUserRole,
    toggleUserPermission,
    setUserPermissions,
    resetUserPassword,
    deleteAccount,
  } = useAuth();
  const [tab, setTab] = useState('approvals');
  const pendingApprovals = accounts.filter((a) => a.approvalStatus === 'pending').length;

  // Create Login ID + Permissions state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Accountant');
  const [newPerms, setNewPerms] = useState<FeatureKey[]>(getDefaultPermissionsForRole('Accountant'));
  const [loginError, setLoginError] = useState('');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [pwdResetId, setPwdResetId] = useState<string | null>(null);
  const [pwdResetVal, setPwdResetVal] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  const [personOpen, setPersonOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pRole, setPRole] = useState('Tailor (Stitching)');
  const [pPayType, setPPayType] = useState<'Fixed Monthly' | 'Piece-Rate Karigar' | 'Hybrid'>('Piece-Rate Karigar');
  const [pPhone, setPPhone] = useState('');
  const [pRate, setPRate] = useState('');
  const [pAadhaar, setPAadhaar] = useState('');
  const [pBankName, setPBankName] = useState('');
  const [pBankAcc, setPBankAcc] = useState('');
  const [pIfsc, setPIfsc] = useState('');
  const [pUpi, setPUpi] = useState('');
  const [pAddress, setPAddress] = useState('');

  // Editable bank/KYC state when viewing a worker card
  const [eAadhaar, setEAadhaar] = useState('');
  const [eBankName, setEBankName] = useState('');
  const [eBankAcc, setEBankAcc] = useState('');
  const [eIfsc, setEIfsc] = useState('');
  const [eUpi, setEUpi] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eAddress, setEAddress] = useState('');

  const [wageOpen, setWageOpen] = useState(false);
  const karigars = state.employees.filter((e) => e.payType !== 'Fixed Monthly');
  const [empId, setEmpId] = useState(karigars[0]?.id || state.employees[0]?.id || '');
  const [projectId, setProjectId] = useState(state.projects[0]?.id || '');
  const [operation, setOperation] = useState('Stitching');
  const [qty, setQty] = useState(100);
  const [rate, setRate] = useState(100);

  const empMap = new Map(state.employees.map((e) => [e.id, e]));
  const projectMap = new Map(state.projects.map((p) => [p.id, p]));

  const handleAddWage = () => {
    const project = projectMap.get(projectId);
    if (!empId || !project || qty <= 0) return;
    addPieceRateLog({
      date: todayISO(),
      time: nowTimeHHMM(),
      employeeId: empId,
      projectId,
      projectProductId: project.products[0]?.id || '',
      operation,
      qty,
      rate,
      paidAmount: 0,
    });
    setWageOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="HR, Staff & Salaries"
        subtitle="Approve staff signups, assign roles, manage monthly payroll, and log piece-rate karigar wages."
        actions={
          <>
            <Button variant="secondary" onClick={() => setPersonOpen(true)}>
              <Plus className="w-4 h-4" /> Add Person / Role
            </Button>
            <Button variant="primary" onClick={() => setWageOpen(true)}>
              <Plus className="w-4 h-4" /> Log Karigar Wage
            </Button>
          </>
        }
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'approvals', label: 'Access & Approvals', count: pendingApprovals || accounts.length },
          { id: 'payroll', label: 'Monthly Payroll', count: state.salaryRuns.length },
          { id: 'karigar', label: 'Piece-Rate Karigar Log', count: state.pieceRateLogs.length },
          { id: 'directory', label: 'Worker Directory', count: state.employees.length },
        ]}
      />

      {tab === 'approvals' && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-navy shrink-0" />
                <div>
                  <h2 className="text-base font-bold text-slate-ink">Login IDs &amp; Feature Access Control</h2>
                  <p className="text-xs text-slate-muted">
                    Create Login IDs for owners, accountants &amp; workers. Click checkboxes to choose exactly which features each person can access.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setLoginError('');
                  setNewRole('Accountant');
                  setNewPerms(getDefaultPermissionsForRole('Accountant'));
                  setLoginModalOpen(true);
                }}
              >
                <UserPlus className="w-3.5 h-3.5" /> Create Login ID
              </Button>
            </div>

            <div className="divide-y divide-border-warm">
              {accounts.map((acc) => {
                const isOwner = acc.role === 'Owner / Admin';
                const perms = isOwner ? ALL_FEATURE_KEYS : acc.permissions ?? getDefaultPermissionsForRole(acc.role);
                const isOpen = expandedUserId === acc.id;

                return (
                  <div key={acc.id} className="py-3.5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-ink">{acc.fullName}</span>
                          <Badge
                            tone={
                              acc.approvalStatus === 'approved'
                                ? 'sage'
                                : acc.approvalStatus === 'rejected'
                                ? 'terracotta'
                                : 'ochre'
                            }
                          >
                            {acc.approvalStatus}
                          </Badge>
                          <Badge tone={isOwner ? 'navy' : 'linen'}>
                            {isOwner ? 'Full Owner Access' : `${perms.length} / ${ALL_FEATURE_KEYS.length} features`}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-subtle mt-0.5">Login ID: <strong>{acc.email}</strong></div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          className="atelier-input w-auto min-h-[36px] text-xs py-1"
                          value={acc.role}
                          onChange={(e) => updateUserRole(acc.id, e.target.value as UserRole)}
                        >
                          {[
                            'Owner / Admin',
                            'Accountant',
                            'Designer',
                            'Sourcing Executive',
                            'Transporter',
                            'Cutting Master',
                            'Embroidery Guy',
                            'Tailor (Stitching)',
                            'Finishing Worker',
                            'Packing Worker',
                            'Storekeeper',
                          ].map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>

                        {!isOwner && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setExpandedUserId(isOpen ? null : acc.id)}
                          >
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            Permissions
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPwdResetId(pwdResetId === acc.id ? null : acc.id);
                            setPwdResetVal('');
                          }}
                          title="Reset password"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Password
                        </Button>

                        {acc.approvalStatus !== 'approved' && (
                          <Button variant="primary" size="sm" onClick={() => approveUser(acc.id)}>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </Button>
                        )}
                        {!isOwner && acc.approvalStatus !== 'rejected' && (
                          <Button variant="danger" size="sm" onClick={() => rejectUser(acc.id)}>
                            <XCircle className="w-3.5 h-3.5" /> Disable
                          </Button>
                        )}
                        {!isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = deleteAccount(acc.id);
                              if (!res.ok) pushToast({ title: res.error || 'Could not delete', tone: 'error' });
                              else pushToast({ title: `Deleted login ${acc.email}`, tone: 'info' });
                            }}
                            className="p-2 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg"
                            title="Delete login ID"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Password Reset */}
                    {pwdResetId === acc.id && (
                      <div className="rounded-xl border border-border-warm bg-canvas p-3 flex flex-wrap items-center gap-2">
                        <input
                          type="password"
                          className="atelier-input max-w-xs min-h-[38px]"
                          placeholder="New password (min 4 chars)"
                          value={pwdResetVal}
                          onChange={(e) => setPwdResetVal(e.target.value)}
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            if (pwdResetVal.length < 4) {
                              pushToast({ title: 'Password must be at least 4 characters', tone: 'warning' });
                              return;
                            }
                            resetUserPassword(acc.id, pwdResetVal);
                            setPwdResetId(null);
                            setPwdResetVal('');
                            pushToast({ title: `Password updated for ${acc.fullName}`, tone: 'success' });
                          }}
                        >
                          Save Password
                        </Button>
                      </div>
                    )}

                    {/* Clickable Feature Access Matrix */}
                    {!isOwner && isOpen && (
                      <div className="rounded-2xl border border-border-warm bg-canvas p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-ink">
                            Click checkboxes to allow/block features for {acc.fullName}:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setUserPermissions(acc.id, [...ALL_FEATURE_KEYS])}
                            >
                              Allow All
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setUserPermissions(acc.id, ['tasks', 'products', 'store'])}
                            >
                              Worker Minimal
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setUserPermissions(acc.id, [])}
                            >
                              Clear All
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {ALL_FEATURES.map((feat) => {
                            const checked = perms.includes(feat.key);
                            return (
                              <label
                                key={feat.key}
                                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition select-none ${
                                  checked
                                    ? 'bg-white border-navy/40 text-slate-ink font-medium shadow-sm'
                                    : 'bg-white/50 border-border-warm text-slate-subtle'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleUserPermission(acc.id, feat.key)}
                                  className="w-4 h-4 accent-[#9E2A3B]"
                                />
                                <span className="truncate flex-1">{feat.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Create Login ID Modal */}
          <SheetModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} title="Create Login ID & Feature Access" maxWidthClass="md:max-w-xl">
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="atelier-label">Full Name</label>
                  <input className="atelier-input" placeholder="e.g. Rajesh Sharma" value={newName} onChange={(e) => setNewName(e.target.value)} />
                </div>
                <div>
                  <label className="atelier-label">Role</label>
                  <select
                    className="atelier-input"
                    value={newRole}
                    onChange={(e) => {
                      const r = e.target.value as UserRole;
                      setNewRole(r);
                      setNewPerms(getDefaultPermissionsForRole(r));
                    }}
                  >
                    {[
                      'Owner / Admin',
                      'Accountant',
                      'Designer',
                      'Sourcing Executive',
                      'Transporter',
                      'Cutting Master',
                      'Embroidery Guy',
                      'Tailor (Stitching)',
                      'Finishing Worker',
                      'Packing Worker',
                      'Storekeeper',
                    ].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="atelier-label">Login ID / Email</label>
                  <input className="atelier-input" placeholder="rajesh@factoryhisab.store" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                </div>
                <div>
                  <label className="atelier-label">Password</label>
                  <input type="password" className="atelier-input" placeholder="Min 4 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
              </div>

              {newRole !== 'Owner / Admin' && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="atelier-label mb-0">Allowed Features ({newPerms.length})</label>
                    <div className="flex gap-2 text-[11px]">
                      <button type="button" className="text-navy font-semibold hover:underline" onClick={() => setNewPerms([...ALL_FEATURE_KEYS])}>Select All</button>
                      <button type="button" className="text-slate-subtle hover:underline" onClick={() => setNewPerms([])}>Clear</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                    {ALL_FEATURES.map((feat) => {
                      const checked = newPerms.includes(feat.key);
                      return (
                        <label
                          key={feat.key}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                            checked ? 'bg-navy-soft/50 border-navy/30 text-slate-ink font-medium' : 'bg-white border-border-warm text-slate-subtle'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setNewPerms((prev) =>
                                prev.includes(feat.key) ? prev.filter((k) => k !== feat.key) : [...prev, feat.key]
                              )
                            }
                            className="w-3.5 h-3.5 accent-[#9E2A3B]"
                          />
                          <span className="truncate">{feat.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {loginError && (
                <div className="rounded-lg border border-terracotta-border bg-terracotta-bg px-3 py-2 text-xs text-terracotta-text">
                  {loginError}
                </div>
              )}

              <Button
                variant="primary"
                className="w-full"
                onClick={() => {
                  const res = createAccount({
                    fullName: newName,
                    email: newEmail,
                    password: newPassword,
                    role: newRole,
                    permissions: newPerms,
                  });
                  if (!res.ok) {
                    setLoginError(res.error || 'Could not create login');
                    return;
                  }
                  setNewName('');
                  setNewEmail('');
                  setNewPassword('');
                  setLoginModalOpen(false);
                  pushToast({ title: `Login ID created for ${newName}`, tone: 'success' });
                }}
              >
                <UserPlus className="w-4 h-4" /> Create &amp; Approve Login ID
              </Button>
            </div>
          </SheetModal>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="space-y-3">
          {state.salaryRuns.map((run) => {
            const emp = empMap.get(run.employeeId);
            const gross = getSalaryGross(run, emp?.monthlySalary || 0);
            const net = getSalaryNetPayable(run, emp?.monthlySalary || 0);
            const bal = Math.max(0, net - run.paidAmount);
            return (
              <Card key={run.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-medium text-navy">{emp?.name}</h3>
                    <Badge tone={bal <= 0 ? 'sage' : run.paidAmount > 0 ? 'ochre' : 'terracotta'}>
                      {bal <= 0 ? 'Paid' : run.paidAmount > 0 ? 'Partial' : 'Pending'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-muted mt-0.5">
                    {emp?.role} • {run.month} • Present {run.daysPresent}/{run.workingDays} days
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                  <div><span className="text-slate-subtle block">Gross</span><strong>{formatINR(gross, 0)}</strong></div>
                  <div><span className="text-slate-subtle block">Deductions</span><strong>−{formatINR(run.advanceDeduction + run.otherDeduction, 0)}</strong></div>
                  <div><span className="text-slate-subtle block">Net Payable</span><strong className="text-navy">{formatINR(net, 0)}</strong></div>
                  {bal > 0 && (
                    <Button
                      variant="brass"
                      size="sm"
                      onClick={() => markSalaryPaid(run.id, bal, 'NEFT/RTGS', `SAL-${Date.now().toString().slice(-4)}`)}
                    >
                      Pay {formatINR(bal, 0)}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'karigar' && (
        <Card padded={false} className="overflow-hidden">
          <div className="touch-scroll-x">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-border-warm text-xs text-slate-muted">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-left px-4 py-3 font-medium">Karigar</th>
                  <th className="text-left px-4 py-3 font-medium">Project</th>
                  <th className="text-left px-4 py-3 font-medium">Operation</th>
                  <th className="text-right px-4 py-3 font-medium">Qty × Rate</th>
                  <th className="text-right px-4 py-3 font-medium">Total</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {state.pieceRateLogs.map((l) => {
                  const total = l.qty * l.rate;
                  const status = l.paidAmount >= total ? 'Paid' : l.paidAmount > 0 ? 'Partial' : 'Pending';
                  return (
                    <tr key={l.id}>
                      <td className="px-4 py-3 text-xs text-slate-muted">{formatDateShort(l.date)}</td>
                      <td className="px-4 py-3 font-medium text-slate-ink">{empMap.get(l.employeeId)?.name}</td>
                      <td className="px-4 py-3 text-navy font-medium">{projectMap.get(l.projectId)?.code}</td>
                      <td className="px-4 py-3 text-slate-muted">{l.operation}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{l.qty} × ₹{l.rate}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">{formatINR(total, 0)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={status === 'Paid' ? 'sage' : status === 'Partial' ? 'ochre' : 'terracotta'}>
                          {status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'directory' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {state.employees.map((e) => {
              const linkedAcc = accounts.find(
                (a) => a.fullName.trim().toLowerCase() === e.name.trim().toLowerCase()
              );
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    setSelectedEmpId(e.id);
                    setEAadhaar(e.aadhaarNumber || '');
                    setEBankName(e.bankName || '');
                    setEBankAcc(e.bankAccountNo || '');
                    setEIfsc(e.ifscCode || '');
                    setEUpi(e.bankOrUpi || '');
                    setEPhone(e.phone || '');
                    setEAddress(e.address || '');
                  }}
                  className="text-left focus:outline-none focus:ring-2 focus:ring-navy/30 rounded-[16px]"
                >
                  <Card className="space-y-1.5 hover:border-navy/40 hover:shadow-card-hover transition h-full">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-base font-bold text-navy">{e.name}</h3>
                      <Badge tone={e.payType === 'Fixed Monthly' ? 'navy' : 'brass'}>{e.payType}</Badge>
                    </div>
                    <p className="text-xs text-slate-muted">{e.role}</p>
                    <p className="text-xs text-slate-subtle tabular-nums">
                      {e.payType === 'Fixed Monthly'
                        ? `${formatINR(e.monthlySalary, 0)} / month`
                        : `Default ₹${e.defaultPieceRate} / pc`}
                    </p>
                    {(e.bankAccountNo || e.aadhaarNumber) && (
                      <p className="text-[10px] text-slate-subtle truncate">
                        {e.aadhaarNumber ? `Aadhaar: •••• ${e.aadhaarNumber.slice(-4)}` : ''}
                        {e.aadhaarNumber && e.bankAccountNo ? ' · ' : ''}
                        {e.bankAccountNo ? `Bank: •••• ${e.bankAccountNo.slice(-4)}` : ''}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t border-border-warm">
                      <span className="text-[11px] text-slate-subtle">{e.phone || 'No phone'}</span>
                      <Badge tone={linkedAcc ? (linkedAcc.approvalStatus === 'approved' ? 'sage' : 'ochre') : 'linen'}>
                        {linkedAcc ? linkedAcc.approvalStatus : 'No login'}
                      </Badge>
                    </div>
                  </Card>
                </button>
              );
            })}
          </div>

          {/* Clickable Employee Details & Permissions Modal */}
          {(() => {
            const emp = state.employees.find((x) => x.id === selectedEmpId);
            if (!emp) return null;
            const linkedAcc = accounts.find(
              (a) => a.fullName.trim().toLowerCase() === emp.name.trim().toLowerCase()
            );
            const isOwnerAcc = linkedAcc?.role === 'Owner / Admin';
            const accPerms = linkedAcc
              ? isOwnerAcc
                ? ALL_FEATURE_KEYS
                : linkedAcc.permissions ?? getDefaultPermissionsForRole(linkedAcc.role)
              : [];

            return (
              <SheetModal
                open={true}
                onClose={() => setSelectedEmpId(null)}
                title={`${emp.name} — Details & Permissions`}
                subtitle={`${emp.role} • ${emp.payType}`}
                maxWidthClass="md:max-w-xl"
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl bg-canvas border border-border-warm p-3">
                      <div className="text-[10px] text-slate-subtle">Pay Type</div>
                      <div className="font-semibold text-slate-ink mt-0.5">{emp.payType}</div>
                    </div>
                    <div className="rounded-xl bg-canvas border border-border-warm p-3">
                      <div className="text-[10px] text-slate-subtle">Default Rate</div>
                      <div className="font-semibold text-slate-ink mt-0.5 tabular-nums">
                        {emp.payType === 'Fixed Monthly'
                          ? `${formatINR(emp.monthlySalary, 0)}/mo`
                          : `₹${emp.defaultPieceRate}/pc`}
                      </div>
                    </div>
                    <div className="rounded-xl bg-canvas border border-border-warm p-3 col-span-2 sm:col-span-1">
                      <div className="text-[10px] text-slate-subtle">Role</div>
                      <div className="font-semibold text-slate-ink mt-0.5">{emp.role}</div>
                    </div>
                  </div>

                  {/* Editable Bank Account & Aadhaar KYC Details */}
                  <div className="rounded-2xl border border-border-warm bg-canvas p-4 space-y-3">
                    <div className="text-xs font-bold text-slate-ink">Bank Account, UPI &amp; Aadhaar Details</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="atelier-label">Aadhaar Number (12 digits)</label>
                        <input className="atelier-input bg-white tabular-nums" placeholder="XXXX XXXX XXXX" value={eAadhaar} onChange={(e) => setEAadhaar(e.target.value)} />
                      </div>
                      <div>
                        <label className="atelier-label">Phone / WhatsApp</label>
                        <input className="atelier-input bg-white tabular-nums" placeholder="+91 98..." value={ePhone} onChange={(e) => setEPhone(e.target.value)} />
                      </div>
                      <div>
                        <label className="atelier-label">Bank Name</label>
                        <input className="atelier-input bg-white" placeholder="e.g. SBI, HDFC, PNB" value={eBankName} onChange={(e) => setEBankName(e.target.value)} />
                      </div>
                      <div>
                        <label className="atelier-label">Bank Account Number</label>
                        <input className="atelier-input bg-white tabular-nums" placeholder="Account number" value={eBankAcc} onChange={(e) => setEBankAcc(e.target.value)} />
                      </div>
                      <div>
                        <label className="atelier-label">IFSC Code</label>
                        <input className="atelier-input bg-white uppercase" placeholder="e.g. SBIN0001234" value={eIfsc} onChange={(e) => setEIfsc(e.target.value.toUpperCase())} />
                      </div>
                      <div>
                        <label className="atelier-label">UPI ID</label>
                        <input className="atelier-input bg-white" placeholder="name@upi" value={eUpi} onChange={(e) => setEUpi(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="atelier-label">Address</label>
                        <input className="atelier-input bg-white" placeholder="Full residential address" value={eAddress} onChange={(e) => setEAddress(e.target.value)} />
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        updateEmployee(emp.id, {
                          phone: ePhone.trim(),
                          aadhaarNumber: eAadhaar.trim() || undefined,
                          bankName: eBankName.trim() || undefined,
                          bankAccountNo: eBankAcc.trim() || undefined,
                          ifscCode: eIfsc.trim().toUpperCase() || undefined,
                          bankOrUpi: eUpi.trim(),
                          address: eAddress.trim() || undefined,
                        })
                      }
                    >
                      Save Bank &amp; Aadhaar Details
                    </Button>
                  </div>

                  {linkedAcc ? (
                    <div className="rounded-2xl border border-border-warm bg-canvas p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-ink">
                            Login ID: <span className="text-navy">{linkedAcc.email}</span>
                          </div>
                          <div className="text-[11px] text-slate-subtle mt-0.5">
                            Status: <strong>{linkedAcc.approvalStatus}</strong> · Role: <strong>{linkedAcc.role}</strong>
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          {linkedAcc.approvalStatus !== 'approved' && (
                            <Button variant="primary" size="sm" onClick={() => approveUser(linkedAcc.id)}>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Authorize Login
                            </Button>
                          )}
                          {!isOwnerAcc && linkedAcc.approvalStatus === 'approved' && (
                            <Button variant="danger" size="sm" onClick={() => rejectUser(linkedAcc.id)}>
                              <XCircle className="w-3.5 h-3.5" /> Disable
                            </Button>
                          )}
                        </div>
                      </div>

                      {!isOwnerAcc ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {ALL_FEATURES.map((feat) => {
                            const checked = accPerms.includes(feat.key);
                            return (
                              <label
                                key={feat.key}
                                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer ${
                                  checked ? 'bg-white border-navy/35 text-slate-ink font-medium' : 'bg-white/50 border-border-warm text-slate-subtle'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleUserPermission(linkedAcc.id, feat.key)}
                                  className="w-3.5 h-3.5 accent-[#9E2A3B]"
                                />
                                <span className="truncate">{feat.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-sage-text font-medium">Owner / Admin has full access to all 18 modules.</p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-border-strong bg-canvas p-4 text-center space-y-2.5">
                      <p className="text-xs text-slate-muted">
                        <strong>{emp.name}</strong> does not have a Login ID yet — so they cannot sign in.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSelectedEmpId(null);
                          setTab('approvals');
                          setNewName(emp.name);
                          setNewEmail(`${emp.name.toLowerCase().replace(/\s+/g, '.')}@factoryhisab.store`);
                          setLoginError('');
                          setLoginModalOpen(true);
                        }}
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Create Login ID for {emp.name}
                      </Button>
                    </div>
                  )}

                  <div className="flex justify-end pt-2 border-t border-border-warm">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteEmployee(emp.id);
                        setSelectedEmpId(null);
                        pushToast({ title: `Removed ${emp.name} from directory`, tone: 'info' });
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Person
                    </Button>
                  </div>
                </div>
              </SheetModal>
            );
          })()}
        </div>
      )}

      <SheetModal open={wageOpen} onClose={() => setWageOpen(false)} title="Log Piece-Rate Karigar Wage">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Worker</label>
            <select className="atelier-input" value={empId} onChange={(e) => setEmpId(e.target.value)}>
              {state.employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Project</label>
              <select className="atelier-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="atelier-label">Operation</label>
              <input className="atelier-input" value={operation} onChange={(e) => setOperation(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Qty (Pcs)</label>
              <input type="number" className="atelier-input tabular-nums" value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} />
            </div>
            <div>
              <label className="atelier-label">Rate (₹/pc)</label>
              <input type="number" className="atelier-input tabular-nums" value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} />
            </div>
          </div>
          <Button variant="primary" className="w-full" onClick={handleAddWage}>
            Post ₹{(qty * rate).toLocaleString('en-IN')} to Project P&amp;L
          </Button>
        </div>
      </SheetModal>

      <SheetModal open={personOpen} onClose={() => setPersonOpen(false)} title="Add Team Member / Karigar" subtitle="Assign role, WhatsApp phone, Aadhaar number, and bank account details.">
        <div className="space-y-3">
          <div>
            <label className="atelier-label">Full Name</label>
            <input className="atelier-input" placeholder="e.g. Rajesh Tailor" value={pName} onChange={(e) => setPName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Role</label>
              <select className="atelier-input" value={pRole} onChange={(e) => setPRole(e.target.value)}>
                <option value="Admin / Manager">Admin / Manager</option>
                <option value="Designer">Designer</option>
                <option value="Sourcing Executive">Sourcing Executive</option>
                <option value="Transporter">Transporter</option>
                <option value="Cutting Master">Cutting Master</option>
                <option value="Pattern Master">Pattern Master</option>
                <option value="Embroidery Guy">Embroidery Guy</option>
                <option value="Tailor (Stitching)">Tailor (Stitching)</option>
                <option value="Finishing Worker">Finishing Worker</option>
                <option value="Packing Worker">Packing Worker</option>
              </select>
            </div>
            <div>
              <label className="atelier-label">Pay Type</label>
              <select className="atelier-input" value={pPayType} onChange={(e) => setPPayType(e.target.value as typeof pPayType)}>
                <option value="Piece-Rate Karigar">Piece-Rate Karigar</option>
                <option value="Fixed Monthly">Fixed Monthly</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">WhatsApp Phone</label>
              <input className="atelier-input" placeholder="+91 98..." value={pPhone} onChange={(e) => setPPhone(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">{pPayType === 'Fixed Monthly' ? 'Monthly Salary (₹)' : 'Default Rate (₹/pc)'}</label>
              <input type="number" className="atelier-input tabular-nums" placeholder="0" value={pRate} onChange={(e) => setPRate(e.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-border-warm bg-canvas p-3 space-y-2.5">
            <div className="text-[11px] font-bold text-slate-ink">Aadhaar &amp; Bank Account Details (Optional)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="atelier-label">Aadhaar Number</label>
                <input className="atelier-input bg-white tabular-nums" placeholder="XXXX XXXX XXXX" value={pAadhaar} onChange={(e) => setPAadhaar(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">Bank Name</label>
                <input className="atelier-input bg-white" placeholder="e.g. SBI, HDFC" value={pBankName} onChange={(e) => setPBankName(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">Bank Account #</label>
                <input className="atelier-input bg-white tabular-nums" placeholder="Account number" value={pBankAcc} onChange={(e) => setPBankAcc(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">IFSC Code</label>
                <input className="atelier-input bg-white uppercase" placeholder="SBIN0001234" value={pIfsc} onChange={(e) => setPIfsc(e.target.value.toUpperCase())} />
              </div>
              <div>
                <label className="atelier-label">UPI ID</label>
                <input className="atelier-input bg-white" placeholder="name@upi" value={pUpi} onChange={(e) => setPUpi(e.target.value)} />
              </div>
              <div>
                <label className="atelier-label">Address</label>
                <input className="atelier-input bg-white" placeholder="City / street" value={pAddress} onChange={(e) => setPAddress(e.target.value)} />
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              if (!pName.trim()) return;
              const rateNum = Number(pRate) || 0;
              addEmployee({
                name: pName.trim(),
                role: pRole,
                payType: pPayType,
                monthlySalary: pPayType === 'Fixed Monthly' ? rateNum : 0,
                defaultPieceRate: pPayType === 'Fixed Monthly' ? 0 : rateNum,
                phone: pPhone.trim(),
                bankOrUpi: pUpi.trim(),
                aadhaarNumber: pAadhaar.trim() || undefined,
                bankName: pBankName.trim() || undefined,
                bankAccountNo: pBankAcc.trim() || undefined,
                ifscCode: pIfsc.trim().toUpperCase() || undefined,
                address: pAddress.trim() || undefined,
                active: true,
              });
              setPersonOpen(false);
              setPName('');
              setPPhone('');
              setPRate('');
              setPAadhaar('');
              setPBankName('');
              setPBankAcc('');
              setPIfsc('');
              setPUpi('');
              setPAddress('');
            }}
          >
            Add to Team
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
