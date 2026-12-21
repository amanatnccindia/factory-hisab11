import React from 'react';
import { RefreshCw, CheckCircle2, Clock, AlertCircle, Download } from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { SheetModal, Button, Badge } from '@/components/ui/Atelier';
import { formatDateTimeIST } from '@/lib/format';
import { buildAllSheetTabs, exportWorkbookAsCombinedCsv, isSheetConnected } from '@/lib/syncEngine';
import { downloadTextFile } from '@/lib/csv';

export const SyncStatusPill: React.FC<{ onOpenDrawer: () => void }> = ({ onOpenDrawer }) => {
  const { state } = useERP();
  const connected = isSheetConnected(state);
  const pendingCount = state.syncQueue.filter(
    (j) => j.status === 'pending' || j.status === 'failed'
  ).length;

  let dotColor = 'bg-sage-text';
  let label = 'Synced';
  if (!connected) {
    dotColor = 'bg-ochre-text';
    label = 'Not Connected';
  } else if (state.syncConfig.status === 'syncing') {
    dotColor = 'bg-brass animate-pulse';
    label = 'Syncing…';
  } else if (state.syncConfig.status === 'error') {
    dotColor = 'bg-terracotta-text';
    label = 'Sync Error';
  } else if (pendingCount > 0) {
    dotColor = 'bg-ochre-text';
    label = `${pendingCount} queued`;
  }

  return (
    <button
      type="button"
      onClick={onOpenDrawer}
      className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-muted hover:text-navy hover:border-border-strong transition min-h-[34px] shrink-0"
      title="Google Sheets Sync status"
    >
      <span className={`w-2 h-2 rounded-full ${dotColor}`} />
      <span className="hidden sm:inline whitespace-nowrap">{label}</span>
    </button>
  );
};

export const SyncStatusDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  onGoToSettings: () => void;
}> = ({ open, onClose, onGoToSettings }) => {
  const { state, runFullSync, retryPendingSyncs, pushToast } = useERP();
  const tabs = open ? buildAllSheetTabs(state) : [];
  const connected = isSheetConnected(state);
  const pendingCount = state.syncQueue.filter(
    (j) => j.status === 'pending' || j.status === 'failed'
  ).length;

  const handleDownloadCsv = () => {
    const csv = exportWorkbookAsCombinedCsv(state);
    downloadTextFile(`${state.settings.brandName}-workbook.csv`, csv, 'text/csv;charset=utf-8');
    pushToast({ title: 'Downloaded 9-tab CSV bundle', tone: 'success' });
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Google Sheets Sync"
      subtitle="Chronological 9-tab accountant workbook synced automatically by Record ID."
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-4">
        <div className="rounded-[12px] border border-border-warm bg-canvas p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-navy">
                {!connected
                  ? 'Google Sheet Not Connected'
                  : state.syncConfig.driverMode === 'apps_script'
                  ? 'Apps Script Webhook'
                  : 'Supabase Edge Function'}
              </span>
              <Badge tone={!connected ? 'terracotta' : pendingCount > 0 ? 'ochre' : 'sage'}>
                {!connected ? 'Disconnected' : pendingCount > 0 ? `${pendingCount} pending` : 'Connected'}
              </Badge>
            </div>
            <p className="text-xs text-slate-muted mt-1">
              {connected
                ? `Last synced: ${formatDateTimeIST(state.syncConfig.lastSyncedAt)}`
                : 'No live Google Sheet is linked yet. Your data is safely saved in this browser and can be downloaded as CSV.'}
            </p>
            {connected && (
              <p className="text-[11px] text-slate-subtle mt-0.5">
                {state.syncConfig.lastMessage}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {connected ? (
              <Button
                variant="primary"
                size="sm"
                onClick={runFullSync}
                disabled={state.syncConfig.status === 'syncing'}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${state.syncConfig.status === 'syncing' ? 'animate-spin' : ''}`}
                />
                Full Resync
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  onGoToSettings();
                }}
              >
                Connect Sheet →
              </Button>
            )}
            {connected && pendingCount > 0 && (
              <Button variant="brass" size="sm" onClick={retryPendingSyncs}>
                Retry Now
              </Button>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-muted mb-2">
            Workbook Tabs Ready ({tabs.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {tabs.map((tab) => (
              <div
                key={tab.tabName}
                className="flex items-center justify-between px-3 py-2 rounded-[10px] border border-border-warm bg-white text-xs"
              >
                <span className="text-slate-ink font-medium truncate">{tab.tabName}</span>
                <span className="text-slate-subtle tabular-nums shrink-0 ml-2">
                  {tab.rows.length} rows
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-muted mb-2">
            Recent Sync Log
          </h3>
          <div className="border border-border-warm rounded-[12px] overflow-hidden">
            {state.syncQueue.slice(0, 6).map((job, idx) => (
              <div
                key={job.id}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                  idx > 0 ? 'border-t border-border-warm' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {job.status === 'synced' ? (
                    <CheckCircle2 className="w-4 h-4 text-sage-text shrink-0" />
                  ) : job.status === 'failed' ? (
                    <AlertCircle className="w-4 h-4 text-terracotta-text shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-ochre-text shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-medium text-slate-ink truncate">
                      {job.targetTab} • <span className="text-navy">{job.recordId}</span>
                    </div>
                    <div className="text-[11px] text-slate-subtle truncate">{job.summary}</div>
                  </div>
                </div>
                <Badge tone={job.status === 'synced' ? 'sage' : job.status === 'failed' ? 'terracotta' : 'ochre'}>
                  {job.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-warm">
          <Button variant="secondary" size="sm" onClick={handleDownloadCsv}>
            <Download className="w-3.5 h-3.5" />
            Download CSV Workbook
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onClose();
              onGoToSettings();
            }}
          >
            Configure Google Sheets →
          </Button>
        </div>
      </div>
    </SheetModal>
  );
};
