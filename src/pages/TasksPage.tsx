import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, Copy, MessageCircle } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { buildDefaultStageTasks, buildReminderMessage, buildWhatsAppUrl } from '@/lib/stages';
import { formatDateShort, todayISO } from '@/lib/format';
import { Badge, Button, Card, PageHeader, StatCard, UnderlineTabs } from '@/components/ui/Atelier';

export const TasksPage: React.FC = () => {
  const { state, updateStageTask, markStageReminderSent, pushToast } = useERP();
  const navigate = useNavigate();
  const [tab, setTab] = useState('due');
  const [roleFilter, setRoleFilter] = useState('All');
  const today = todayISO();

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);
  const productMap = useMemo(() => new Map(state.products.map((p) => [p.id, p])), [state.products]);

  const allTasks = useMemo(() => {
    const out: Array<{
      projectId: string;
      projectCode: string;
      lineId: string;
      productName: string;
      qty: number;
      taskId: string;
      stage: string;
      deadline: string;
      status: string;
      required: boolean;
      assignedEmployeeId?: string;
      lastReminderSentAt?: string;
      notes?: string;
      isOverdue: boolean;
      isDueToday: boolean;
    }> = [];

    for (const p of state.projects) {
      if (p.status === 'Completed') continue;
      for (const l of p.products) {
        const tasks =
          l.stageTasks && l.stageTasks.length > 0
            ? l.stageTasks
            : buildDefaultStageTasks(p.date, l.id, true, state.employees);
        const prodName = productMap.get(l.productId)?.name || 'Product';
        for (const t of tasks) {
          if (!t.required || t.status === 'Skipped') continue;
          const open = t.status !== 'Done';
          out.push({
            projectId: p.id,
            projectCode: p.code,
            lineId: l.id,
            productName: prodName,
            qty: l.totalUnits,
            taskId: t.id,
            stage: t.stage,
            deadline: t.deadline,
            status: t.status,
            required: t.required,
            assignedEmployeeId: t.assignedEmployeeId,
            lastReminderSentAt: t.lastReminderSentAt,
            notes: t.notes,
            isOverdue: open && Boolean(t.deadline) && t.deadline < today,
            isDueToday: open && t.deadline === today,
          });
        }
      }
    }
    return out.sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [state.projects, state.employees, productMap, today]);

  const overdueCount = allTasks.filter((t) => t.isOverdue).length;
  const dueTodayCount = allTasks.filter((t) => t.isDueToday).length;
  const pendingCount = allTasks.filter((t) => t.status !== 'Done').length;
  const doneCount = allTasks.filter((t) => t.status === 'Done').length;

  const filtered = allTasks.filter((t) => {
    if (tab === 'due' && !(t.isOverdue || t.isDueToday)) return false;
    if (tab === 'upcoming' && (t.status === 'Done' || t.isOverdue || t.isDueToday)) return false;
    if (tab === 'done' && t.status !== 'Done') return false;
    if (roleFilter !== 'All') {
      const emp = t.assignedEmployeeId ? empMap.get(t.assignedEmployeeId) : undefined;
      if (!emp || !emp.role.toLowerCase().includes(roleFilter.toLowerCase())) return false;
    }
    return true;
  });

  const handleSendReminder = (t: (typeof allTasks)[number]) => {
    const emp = t.assignedEmployeeId ? empMap.get(t.assignedEmployeeId) : undefined;
    const msg = buildReminderMessage({
      brandName: state.settings.brandName,
      employeeName: emp?.name || 'Team Member',
      projectCode: t.projectCode,
      productName: t.productName,
      qty: t.qty,
      stage: t.stage,
      deadline: formatDateShort(t.deadline),
      notes: t.notes,
    });
    const url = buildWhatsAppUrl(emp?.phone, msg);
    window.open(url, '_blank', 'noopener,noreferrer');
    markStageReminderSent(t.projectId, t.lineId, t.taskId);
  };

  const handleCopyReminder = async (t: (typeof allTasks)[number]) => {
    const emp = t.assignedEmployeeId ? empMap.get(t.assignedEmployeeId) : undefined;
    const msg = buildReminderMessage({
      brandName: state.settings.brandName,
      employeeName: emp?.name || 'Team Member',
      projectCode: t.projectCode,
      productName: t.productName,
      qty: t.qty,
      stage: t.stage,
      deadline: formatDateShort(t.deadline),
      notes: t.notes,
    });
    try {
      await navigator.clipboard.writeText(msg);
      pushToast({ title: 'Reminder text copied', tone: 'success' });
    } catch {
      pushToast({ title: 'Could not copy text', tone: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks & Reminders"
        subtitle="Track deadlines for designers, sourcing, transporters, cutters, embroidery guys, tailors, and packing staff — send one-tap WhatsApp reminders."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Overdue Tasks" value={`${overdueCount}`} sublabel="Past deadline" tone={overdueCount > 0 ? 'terracotta' : 'sage'} />
        <StatCard label="Due Today" value={`${dueTodayCount}`} sublabel="Send reminders now" tone={dueTodayCount > 0 ? 'ochre' : 'default'} icon={<Bell className="w-4 h-4" />} />
        <StatCard label="Open Stages" value={`${pendingCount}`} sublabel="Across active orders" tone="navy" />
        <StatCard label="Completed Stages" value={`${doneCount}`} sublabel="Finished on schedule" tone="sage" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <UnderlineTabs
          className="mb-0 flex-1"
          activeId={tab}
          onChange={setTab}
          tabs={[
            { id: 'due', label: 'Due Today & Overdue', count: overdueCount + dueTodayCount },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'all', label: 'All Tasks', count: allTasks.length },
            { id: 'done', label: 'Completed', count: doneCount },
          ]}
        />
        <select
          className="atelier-input w-full sm:w-48 min-h-[38px] text-xs"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="All">All Roles</option>
          <option value="Designer">Designer</option>
          <option value="Sourcing">Sourcing</option>
          <option value="Transporter">Transporter</option>
          <option value="Cutting">Cutting</option>
          <option value="Embroidery">Embroidery</option>
          <option value="Tailor">Tailor</option>
          <option value="Finishing">Finishing</option>
          <option value="Packing">Packing</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card className="text-center py-8 text-sm text-slate-muted">
          No tasks match this filter.
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const emp = t.assignedEmployeeId ? empMap.get(t.assignedEmployeeId) : undefined;
            return (
              <Card key={`${t.lineId}-${t.taskId}`} className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${t.projectId}`)}
                      className="text-sm font-bold text-navy hover:underline"
                    >
                      {t.projectCode}
                    </button>
                    <Badge tone="navy">{t.stage}</Badge>
                    {t.isOverdue && <Badge tone="terracotta">Overdue</Badge>}
                    {t.isDueToday && <Badge tone="ochre">Due Today</Badge>}
                    {t.status === 'Done' && <Badge tone="sage">Done</Badge>}
                  </div>
                  <div className="text-sm text-slate-ink font-medium">
                    {t.productName} ({t.qty} pcs/sets) — Assigned to{' '}
                    <span className="text-navy font-semibold">{emp?.name || 'Unassigned'}</span>
                    {emp?.role ? <span className="text-slate-subtle text-xs"> ({emp.role})</span> : null}
                  </div>
                  <div className="text-xs text-slate-subtle">
                    Deadline: <strong>{formatDateShort(t.deadline)}</strong>
                    {t.lastReminderSentAt && ` • Last reminded ${new Date(t.lastReminderSentAt).toLocaleDateString('en-IN')}`}
                    {t.notes ? ` • ${t.notes}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {t.status !== 'Done' && (
                    <>
                      <Button variant="brass" size="sm" onClick={() => handleSendReminder(t)}>
                        <MessageCircle className="w-3.5 h-3.5" /> Send Reminder
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => handleCopyReminder(t)} title="Copy message">
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => updateStageTask(t.projectId, t.lineId, t.taskId, { status: 'Done' })}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Done
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
