import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConnectionConfig,
  ConnectorDiagnostics,
  LeadFormValues,
  LeadRow,
  StatusFilter,
  SyncSource,
  ToastMessage,
} from './types/lead';
import {
  addCustomerLead,
  deleteCustomerLead,
  loadConnectionConfig,
  saveConnectionConfig,
  syncLiveLeads,
  updateCustomerLead,
} from './services/sheetsSync';
import { exportLeadsToCsv } from './utils/normalizers';
import { CommandHeader } from './components/CommandHeader';
import { DiagnosticBanner } from './components/DiagnosticBanner';
import { KpiCardsRow } from './components/KpiCardsRow';
import { AnalyticsSuite } from './components/AnalyticsSuite';
import { CustomerLedger } from './components/CustomerLedger';
import { LeadDrawer } from './components/LeadDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';

const AUTO_REFRESH_INTERVAL_MS = 30_000;

export default function App() {
  const [config, setConfig] = useState<ConnectionConfig>(() => loadConnectionConfig());
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [syncSource, setSyncSource] = useState<SyncSource>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [diagnostics, setDiagnostics] = useState<ConnectorDiagnostics | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Interactive dashboard filter state shared across KPIs, Charts, and Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [locationFilter, setLocationFilter] = useState<string>('All');

  // Modals & Slide-Over Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const syncInFlightRef = useRef(false);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const performSync = useCallback(
    async (activeConfig: ConnectionConfig, options?: { notifyOnSuccess?: boolean }) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setIsSyncing(true);

      try {
        const result = await syncLiveLeads(activeConfig);
        setLeads(result.leads);
        setSyncSource(result.source);
        setLastSyncedAt(result.syncedAt);
        setDiagnostics(null);

        if (options?.notifyOnSuccess) {
          pushToast(
            'success',
            'Live Sheet Synced',
            `Loaded ${result.leads.length} rows via ${
              result.source === 'direct' ? 'Direct Sheet JSONP' : 'Apps Script API'
            }.`,
          );
        }
      } catch (err) {
        const diag: ConnectorDiagnostics =
          err && typeof err === 'object' && 'summary' in err
            ? (err as ConnectorDiagnostics)
            : {
                summary: err instanceof Error ? err.message : 'Unable to reach live Google Sheet.',
                timestamp: Date.now(),
              };
        setDiagnostics(diag);
        if (options?.notifyOnSuccess) {
          pushToast('error', 'Live Sync Failed', diag.summary);
        }
      } finally {
        setIsSyncing(false);
        syncInFlightRef.current = false;
      }
    },
    [pushToast],
  );

  // Initial live load & re-sync when connection config changes
  useEffect(() => {
    void performSync(config);
  }, [config, performSync]);

  // 30-second Auto-Refresh timer
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => {
      if (!drawerOpen && !settingsOpen && !isMutating) {
        void performSync(config);
      }
    }, AUTO_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [autoRefresh, config, drawerOpen, settingsOpen, isMutating, performSync]);

  // Dynamic normalized location list & property type suggestions from live rows
  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => {
      if (l.normalizedLocation && l.normalizedLocation !== 'Unspecified') {
        set.add(l.normalizedLocation);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const uniquePropertyTypes = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => {
      if (l.propertyType.trim()) set.add(l.propertyType.trim());
      if (l.normalizedPropertyType && l.normalizedPropertyType !== 'Unspecified') {
        set.add(l.normalizedPropertyType);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  // Filtered rows powering the Ledger and CSV export
  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter !== 'All' && lead.normalizedStatus !== statusFilter) {
        return false;
      }
      if (locationFilter !== 'All' && lead.normalizedLocation !== locationFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          String(lead.rowNumber),
          lead.name || 'Unnamed Lead',
          lead.contact,
          lead.propertyType,
          lead.location,
          lead.budget,
          lead.bookingStatus,
          lead.bookingSlot,
          lead.bookingEventId,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [leads, searchQuery, statusFilter, locationFilter]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('All');
    setLocationFilter('All');
  }, []);

  const handleOpenAddDrawer = () => {
    setEditingLead(null);
    setDrawerOpen(true);
  };

  const handleOpenEditDrawer = (lead: LeadRow) => {
    setEditingLead(lead);
    setDrawerOpen(true);
  };

  const handleSaveLead = async (values: LeadFormValues, rowNumber?: number) => {
    setIsMutating(true);
    try {
      if (rowNumber !== undefined) {
        await updateCustomerLead(config, rowNumber, values);
        pushToast(
          'success',
          `Row #${rowNumber} Updated`,
          `${values.name || 'Lead'} saved to Google Sheets.`,
        );
      } else {
        await addCustomerLead(config, values);
        pushToast(
          'success',
          'Lead Added to Sheet',
          `${values.name || 'New lead'} appended to live spreadsheet.`,
        );
      }
      setDrawerOpen(false);
      setEditingLead(null);
      await performSync(config);
    } catch (err) {
      pushToast(
        'error',
        rowNumber !== undefined ? 'Update Failed' : 'Add Lead Failed',
        err instanceof Error ? err.message : 'Unable to write to Apps Script Web App.',
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteLead = async (rowNumber: number) => {
    setIsMutating(true);
    try {
      await deleteCustomerLead(config, rowNumber);
      pushToast('success', `Row #${rowNumber} Deleted`, 'Removed permanently from Google Sheets.');
      setDrawerOpen(false);
      setEditingLead(null);
      await performSync(config);
    } catch (err) {
      pushToast(
        'error',
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete row via Apps Script Web App.',
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveSettings = (nextConfig: ConnectionConfig) => {
    saveConnectionConfig(nextConfig);
    setConfig(nextConfig);
    setSettingsOpen(false);
    pushToast('info', 'Connection Updated', 'Re-syncing live Google Sheet with updated settings...');
  };

  const handleExportCsv = () => {
    if (filteredLeads.length === 0) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    exportLeadsToCsv(filteredLeads, `estateledger-leads-${dateStamp}.csv`);
    pushToast(
      'success',
      'CSV Exported',
      `Downloaded ${filteredLeads.length} filtered lead${filteredLeads.length === 1 ? '' : 's'}.`,
    );
  };

  const handleScrollToLedger = () => {
    const el = document.getElementById('customer-ledger');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#F8FAFC]">
      {/* Ambient Luxury Dark Background: Drifting Crimson & Electric Blue Orbs + Animated Micro-Grid */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="obsidian-micro-grid absolute inset-0" />
        <div
          className="grid-scan-beam absolute left-0 right-0 h-32"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(0,163,255,0.06) 50%, rgba(255,30,66,0.04) 65%, transparent 100%)',
          }}
        />
        <div
          className="orb-drift-crimson absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full blur-[130px]"
          style={{
            background: 'radial-gradient(circle, rgba(255,30,66,0.65) 0%, rgba(255,30,66,0) 70%)',
          }}
        />
        <div
          className="orb-drift-blue absolute -bottom-48 -right-40 h-[560px] w-[560px] rounded-full blur-[140px]"
          style={{
            background: 'radial-gradient(circle, rgba(0,163,255,0.6) 0%, rgba(37,99,235,0) 70%)',
          }}
        />
      </div>

      {/* Main Content Shell */}
      <div className="relative z-10 flex min-h-screen flex-col">
        <CommandHeader
          syncSource={syncSource}
          isSyncing={isSyncing}
          hasError={diagnostics !== null}
          lastSyncedAt={lastSyncedAt}
          autoRefresh={autoRefresh}
          onToggleAutoRefresh={() => {
            setAutoRefresh((prev) => {
              const next = !prev;
              pushToast(
                'info',
                next ? 'Auto-Refresh Enabled' : 'Auto-Refresh Paused',
                next ? 'Live sheet syncs automatically every 30 seconds.' : 'Manual refresh mode active.',
              );
              return next;
            });
          }}
          onRefreshNow={() => void performSync(config, { notifyOnSuccess: true })}
          onAddLead={handleOpenAddDrawer}
          onExportCsv={handleExportCsv}
          onOpenSettings={() => setSettingsOpen(true)}
          filteredCount={filteredLeads.length}
        />

        <main className="mx-auto w-full max-w-[1520px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* Connection Diagnostic Banner (Only visible if live sync fails) */}
          {diagnostics && (
            <DiagnosticBanner
              diagnostics={diagnostics}
              config={config}
              isSyncing={isSyncing}
              onRetry={() => void performSync(config, { notifyOnSuccess: true })}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {/* Row 1: 5 Executive KPI Cards */}
          <KpiCardsRow
            leads={leads}
            isLoading={isSyncing}
            activeStatusFilter={statusFilter}
            onSelectStatus={setStatusFilter}
            onScrollToLedger={handleScrollToLedger}
          />

          {/* Row 2: 4 Interactive Executive Analytics Charts */}
          <AnalyticsSuite
            leads={leads}
            isLoading={isSyncing}
            activeStatusFilter={statusFilter}
            activeLocationFilter={locationFilter}
            onSelectStatus={setStatusFilter}
            onSelectLocation={setLocationFilter}
          />

          {/* Row 3: Live Spreadsheet Customer Ledger */}
          <CustomerLedger
            allLeads={leads}
            filteredLeads={filteredLeads}
            isLoading={isSyncing}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            locationFilter={locationFilter}
            onLocationFilterChange={setLocationFilter}
            locations={uniqueLocations}
            onResetFilters={handleResetFilters}
            onEditLead={handleOpenEditDrawer}
            onAddLead={handleOpenAddDrawer}
            onCopyEventId={(id) =>
              pushToast('info', 'Booking Event ID Copied', id)
            }
          />
        </main>

        <footer className="border-t border-white/[0.06] py-5 text-center text-xs text-[#64748B]">
          <div className="mx-auto flex max-w-[1520px] flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
            <span>EstateLedger Command · Live Real Estate Executive CRM</span>
            <span className="font-mono text-[11px] text-[#475569]">
              Worksheet: custome data shhet (GID {config.gid})
            </span>
          </div>
        </footer>
      </div>

      {/* Quick Add / Edit Slide-Over Drawer + Custom Delete Modal */}
      <LeadDrawer
        isOpen={drawerOpen}
        lead={editingLead}
        existingLocations={uniqueLocations}
        existingPropertyTypes={uniquePropertyTypes}
        isSubmitting={isMutating}
        onClose={() => {
          setDrawerOpen(false);
          setEditingLead(null);
        }}
        onSave={handleSaveLead}
        onDelete={handleDeleteLead}
      />

      {/* Connection Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSaveConfig={handleSaveSettings}
      />

      {/* Bottom-Right Glowing Toast Stack */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
