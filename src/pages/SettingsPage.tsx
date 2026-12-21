import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useERP } from '@/store/useERPStore';
import { APPS_SCRIPT_CODE_GS } from '@/lib/appsScriptSource';
import { exportWorkbookAsCombinedCsv, isSheetConnected } from '@/lib/syncEngine';
import { downloadTextFile } from '@/lib/csv';
import { formatDateTimeIST } from '@/lib/format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Badge, Button, Card, PageHeader, UnderlineTabs } from '@/components/ui/Atelier';

export const SettingsPage: React.FC = () => {
  const {
    state,
    updateSettings,
    updateSyncConfig,
    runFullSync,
    clearAllData,
    pushToast,
  } = useERP();

  const [tab, setTab] = useState('sync');
  const [brandName, setBrandName] = useState(state.settings.brandName);
  const [legalName, setLegalName] = useState(state.settings.companyLegalName);
  const [gstin, setGstin] = useState(state.settings.gstin);
  const [address, setAddress] = useState(state.settings.address);
  const [threshold, setThreshold] = useState(state.settings.wastageAlertThresholdPct);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleSaveBrand = () => {
    updateSettings({
      brandName: brandName.trim() || 'VastraLedger',
      companyLegalName: legalName,
      gstin,
      address,
      wastageAlertThresholdPct: threshold,
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE_GS);
      setCopiedCode(true);
      pushToast({ title: 'Copied Apps Script (Code.gs)', tone: 'success' });
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      pushToast({ title: 'Copy failed — select code manually', tone: 'warning' });
    }
  };

  const handleDownloadCsvBundle = () => {
    const csv = exportWorkbookAsCombinedCsv(state);
    downloadTextFile(`${state.settings.brandName}-9tab-workbook.csv`, csv, 'text/csv;charset=utf-8');
    pushToast({ title: 'Downloaded 9-tab CSV bundle', tone: 'success' });
  };

  const handleExportJsonBackup = () => {
    downloadTextFile(
      `${state.settings.brandName}-backup.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    pushToast({ title: 'Exported JSON backup', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Company branding, wastage thresholds, live Google Sheets Sync, and backup controls."
      />

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'sync', label: 'Google Sheets Sync' },
          { id: 'brand', label: 'Company & Branding' },
          { id: 'data', label: 'Data Mode & Backup' },
        ]}
      />

      {tab === 'sync' && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-medium text-navy">
                  Live Chronological Google Sheets Sync
                </h2>
                <p className="text-xs text-slate-muted mt-0.5">
                  Automatically maintains 9 accountant-ready tabs sorted by Date &amp; Time — zero duplicate rows on edit.
                </p>
              </div>
              <Badge
                tone={
                  !isSheetConnected(state)
                    ? 'terracotta'
                    : state.syncConfig.status === 'error'
                    ? 'terracotta'
                    : state.syncConfig.status === 'connected'
                    ? 'sage'
                    : 'ochre'
                }
              >
                {!isSheetConnected(state)
                  ? 'Not Connected'
                  : state.syncConfig.status === 'connected'
                  ? 'Connected'
                  : state.syncConfig.status}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="atelier-label">Connection Driver</label>
                <select
                  className="atelier-input"
                  value={state.syncConfig.driverMode}
                  onChange={(e) =>
                    updateSyncConfig({
                      driverMode: e.target.value as typeof state.syncConfig.driverMode,
                    })
                  }
                >
                  <option value="demo">CSV Export Bundle (No Google Keys Yet)</option>
                  <option value="apps_script">Apps Script Web App Webhook (Zero-GCP)</option>
                  <option value="supabase_edge">Supabase Edge Function + Google Sheets API v4</option>
                </select>
              </div>
              <div>
                <label className="atelier-label">Chronological Sort Order</label>
                <select
                  className="atelier-input"
                  value={state.syncConfig.sortDirection}
                  onChange={(e) =>
                    updateSyncConfig({ sortDirection: e.target.value as 'asc' | 'desc' })
                  }
                >
                  <option value="asc">Oldest → Newest (Bank book order)</option>
                  <option value="desc">Newest → Oldest</option>
                </select>
              </div>
              {state.syncConfig.driverMode === 'apps_script' && (
                <>
                  <div>
                    <label className="atelier-label">Apps Script Web App URL</label>
                    <input
                      className="atelier-input"
                      placeholder="https://script.google.com/macros/s/…/exec"
                      value={state.syncConfig.appsScriptUrl}
                      onChange={(e) => updateSyncConfig({ appsScriptUrl: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="atelier-label">Shared Secret (SYNC_SECRET)</label>
                    <input
                      type="password"
                      className="atelier-input"
                      placeholder="Matches SYNC_SECRET in Code.gs"
                      value={state.syncConfig.syncSecret}
                      onChange={(e) => updateSyncConfig({ syncSecret: e.target.value })}
                    />
                  </div>
                </>
              )}
              {state.syncConfig.driverMode === 'supabase_edge' && (
                <div className="md:col-span-2">
                  <label className="atelier-label">Google Sheet ID or URL</label>
                  <input
                    className="atelier-input"
                    placeholder="https://docs.google.com/spreadsheets/d/…"
                    value={state.syncConfig.sheetIdOrUrl}
                    onChange={(e) => updateSyncConfig({ sheetIdOrUrl: e.target.value })}
                  />
                  <p className="atelier-helper">
                    Store GOOGLE_SERVICE_ACCOUNT_JSON inside Supabase secrets so keys never touch the browser.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-warm">
              <div className="text-xs text-slate-subtle">
                Last synced: <strong>{formatDateTimeIST(state.syncConfig.lastSyncedAt)}</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={handleDownloadCsvBundle}>
                  <Download className="w-3.5 h-3.5" /> Download CSV Workbook
                </Button>
                <Button variant="primary" size="sm" onClick={runFullSync}>
                  <RefreshCw className={`w-3.5 h-3.5 ${state.syncConfig.status === 'syncing' ? 'animate-spin' : ''}`} />
                  Test &amp; Full Resync All Tabs
                </Button>
              </div>
            </div>
          </Card>

          {/* Copy-Paste Apps Script Drawer */}
          <Card className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-base font-medium text-navy">
                  Apps Script Webhook (`google-sheets/Code.gs`)
                </h3>
                <p className="text-xs text-slate-muted mt-0.5">
                  Paste this into Extensions → Apps Script in your Google Sheet and deploy as a Web App.
                </p>
              </div>
              <Button variant="brass" size="sm" onClick={handleCopyCode}>
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied' : 'Copy Code.gs'}
              </Button>
            </div>
            <pre className="rounded-[12px] bg-[#1E3246] text-[#FAF9F6] p-4 text-[11px] leading-relaxed overflow-x-auto max-h-[260px]">
              {APPS_SCRIPT_CODE_GS}
            </pre>
          </Card>
        </div>
      )}

      {tab === 'brand' && (
        <Card className="space-y-4 max-w-2xl">
          <h2 className="font-serif text-lg font-medium text-navy">Company Identity &amp; Rules</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="atelier-label">Display Brand Name</label>
              <input className="atelier-input" value={brandName} onChange={(e) => setBrandName(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Legal Name</label>
              <input className="atelier-input" value={legalName} onChange={(e) => setLegalName(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">GSTIN</label>
              <input className="atelier-input" value={gstin} onChange={(e) => setGstin(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Wastage Alert Threshold (%)</label>
              <input
                type="number"
                className="atelier-input tabular-nums"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value) || 3)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="atelier-label">Interface Theme</label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={state.settings.theme !== 'dark' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => updateSettings({ theme: 'light' })}
                >
                  Crisp iOS Liquid Glass (Light)
                </Button>
                <Button
                  type="button"
                  variant={state.settings.theme === 'dark' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => updateSettings({ theme: 'dark' })}
                >
                  Midnight FlowSense Glass (Dark)
                </Button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.accountantCanSeeActualCost !== false}
                  onChange={(e) => updateSettings({ accountantCanSeeActualCost: e.target.checked })}
                />
                Allow Accountants to view confidential actual-cost &amp; margin data (workers never see costs)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="atelier-label">Factory Address</label>
              <input className="atelier-input" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
          </div>
          <Button variant="primary" onClick={handleSaveBrand}>Save Branding Settings</Button>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-navy">Active Data Mode</h2>
            <p className="text-sm text-slate-muted">
              {isSupabaseConfigured
                ? 'Supabase environment keys detected — ready for live Cloud Sync with RLS.'
                : 'Running with persistent local storage. Connect Supabase keys in .env to enable multi-device cloud sync.'}
            </p>
            <Badge tone={isSupabaseConfigured ? 'sage' : 'navy'}>
              {isSupabaseConfigured ? 'Cloud Sync Active' : 'Local Storage'}
            </Badge>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-navy">Backup &amp; Reset</h2>
            <p className="text-xs text-slate-muted">
              Export all orders, store items, bills, payroll, and settings as JSON, or clear everything to start fresh.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleExportJsonBackup}>
                <Download className="w-3.5 h-3.5" /> Export JSON Backup
              </Button>
              <Button variant="danger" size="sm" onClick={clearAllData}>
                <RotateCcw className="w-3.5 h-3.5" /> Clear Everything to Zero
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
