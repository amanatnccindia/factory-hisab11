import React, { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { useAuth, type UserRole } from '@/store/useAuthStore';
import { getSalaryGross, getSalaryNetPayable } from '@/lib/calculations';
import { formatDateShort, formatINR, nowTimeHHMM, todayISO } from '@/lib/format';
import { Badge, Button, Card, PageHeader, SheetModal, UnderlineTabs } from '@/components/ui/Atelier';

export const TeamPage: React.FC = () => {
  const { state, addPieceRateLog, markSalaryPaid, addEmployee } = useERP();
  const { accounts, approveUser, rejectUser, updateUserRole } = useAuth();
  const [tab, setTab] = useState('approvals');
  const pendingApprovals = accounts.filter((a) => a.approvalStatus === 'pending').length;

  const [personOpen, setPersonOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pRole, setPRole] = useState('Tailor (Stitching)');
  const [pPayType, setPPayType] = useState<'Fixed Monthly' | 'Piece-Rate Karigar' | 'Hybrid'>('Piece-Rate Karigar');
  const [pPhone, setPPhone] = useState('');
  const [pRate, setPRate] = useState(0);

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
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-navy shrink-0" />
              <div>
                <h2 className="text-base font-bold text-navy">User Access &amp; Signup Approvals</h2>
                <p className="text-xs text-slate-muted">
                  Approve or reject new staff who signed up at <code>/signup</code>. Pending users cannot view factory data until approved.
                </p>
              </div>
            </div>

            <div className="divide-y divide-border-warm">
              {accounts.map((acc) => (
                <div key={acc.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-navy">{acc.fullName}</span>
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
                    </div>
                    <div className="text-xs text-slate-muted mt-0.5">{acc.email}</div>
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
                    {acc.approvalStatus !== 'approved' && (
                      <Button variant="primary" size="sm" onClick={() => approveUser(acc.id)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </Button>
                    )}
                    {acc.role !== 'Owner / Admin' && acc.approvalStatus !== 'rejected' && (
                      <Button variant="danger" size="sm" onClick={() => rejectUser(acc.id)}>
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {state.employees.map((e) => (
            <Card key={e.id} className="space-y-1.5">
              <div className="flex justify-between items-start gap-2">
                <h3 className="font-serif text-base font-medium text-navy">{e.name}</h3>
                <Badge tone={e.payType === 'Fixed Monthly' ? 'navy' : 'brass'}>{e.payType}</Badge>
              </div>
              <p className="text-xs text-slate-muted">{e.role}</p>
              <p className="text-xs text-slate-subtle tabular-nums">
                {e.payType === 'Fixed Monthly'
                  ? `${formatINR(e.monthlySalary, 0)} / month`
                  : `Default ₹${e.defaultPieceRate} / pc`}
              </p>
              <p className="text-[11px] text-slate-subtle pt-1 border-t border-border-warm">{e.phone}</p>
            </Card>
          ))}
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

      <SheetModal open={personOpen} onClose={() => setPersonOpen(false)} title="Add Team Member / Karigar" subtitle="Assign exact role and WhatsApp phone number for deadline reminders.">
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
              <input type="number" className="atelier-input tabular-nums" value={pRate} onChange={(e) => setPRate(Number(e.target.value) || 0)} />
            </div>
          </div>
          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              if (!pName.trim()) return;
              addEmployee({
                name: pName.trim(),
                role: pRole,
                payType: pPayType,
                monthlySalary: pPayType === 'Fixed Monthly' ? pRate : 0,
                defaultPieceRate: pPayType === 'Fixed Monthly' ? 0 : pRate,
                phone: pPhone.trim(),
                bankOrUpi: '',
                active: true,
              });
              setPersonOpen(false);
              setPName('');
              setPPhone('');
              setPRate(0);
            }}
          >
            Add to Team
          </Button>
        </div>
      </SheetModal>
    </div>
  );
};
