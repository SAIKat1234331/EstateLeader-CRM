import { Download, Plus, RefreshCw, Settings, Timer } from 'lucide-react';
import { motion } from 'motion/react';
import { SyncSource } from '../types/lead';

interface CommandHeaderProps {
  syncSource: SyncSource;
  isSyncing: boolean;
  hasError: boolean;
  lastSyncedAt: Date | null;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefreshNow: () => void;
  onAddLead: () => void;
  onExportCsv: () => void;
  onOpenSettings: () => void;
  filteredCount: number;
}

function formatSyncTime(date: Date | null): string {
  if (!date) return 'Waiting for sync';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function CommandHeader({
  syncSource,
  isSyncing,
  hasError,
  lastSyncedAt,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshNow,
  onAddLead,
  onExportCsv,
  onOpenSettings,
  filteredCount,
}: CommandHeaderProps) {
  const sourceLabel = isSyncing
    ? 'Syncing Live Sheet...'
    : hasError && !syncSource
      ? 'Connection Offline'
      : syncSource === 'direct'
        ? 'Live · Direct Sheet'
        : syncSource === 'apps-script'
          ? 'Live · Apps Script'
          : 'Connecting...';

  const isLive = !isSyncing && !hasError && syncSource !== null;

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#06070C]/88 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-[1520px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Geometric EstateLedger Brand + Live Connection Telemetry */}
        <div className="flex min-w-0 items-center gap-3.5">
          {/* Custom Geometric EstateLedger Emblem (Crimson to Electric Blue) */}
          <motion.div
            whileHover={{ scale: 1.08, rotate: 4 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="emblem-aura relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#0D1018]"
          >
            <svg
              viewBox="0 0 36 36"
              className="h-6 w-6"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="estateEmblemGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FF1E42" />
                  <stop offset="55%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#00A3FF" />
                </linearGradient>
              </defs>
              <path
                d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
                stroke="url(#estateEmblemGrad)"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M11 23V14.5L18 10.5L25 14.5V23"
                stroke="#F8FAFC"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14.5 23V17.5H21.5V23"
                stroke="url(#estateEmblemGrad)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M9 23H27" stroke="#00A3FF" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </motion.div>

          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-[0.06em] text-[#F8FAFC] sm:text-xl whitespace-nowrap">
                ESTATELEDGER
              </h1>
              {/* Live Connection Status Telemetry (Real live sync indicator) */}
              <div
                className={`hidden items-center gap-2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap md:inline-flex ${
                  isLive
                    ? 'border-[#00A3FF]/30 bg-[#00A3FF]/10 text-[#7DD3FC]'
                    : isSyncing
                      ? 'border-[#FF1E42]/35 bg-[#FF1E42]/12 text-[#FDA4AF]'
                      : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]'
                }`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span
                    className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                      isLive ? 'bg-[#00A3FF]' : 'bg-[#FF1E42]'
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      isLive ? 'bg-[#00A3FF]' : 'bg-[#FF1E42]'
                    }`}
                  />
                </span>
                <span>{sourceLabel}</span>
                {lastSyncedAt && (
                  <>
                    <span className="text-white/25" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[10.5px] tabular-nums text-[#94A3B8]">
                      {formatSyncTime(lastSyncedAt)}
                    </span>
                  </>
                )}
              </div>
            </div>
            <p className="truncate text-[10.5px] font-medium tracking-[0.16em] text-[#94A3B8]">
              LIVE REAL ESTATE COMMAND CENTER
            </p>
          </div>
        </div>

        {/* Right: Operational Controls */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Auto-Refresh (30s) Toggle */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onToggleAutoRefresh}
            aria-pressed={autoRefresh}
            title="Toggle automatic 30-second live Google Sheet refresh"
            className={`hidden items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF] xl:inline-flex ${
              autoRefresh
                ? 'border-[#00A3FF]/35 bg-[#00A3FF]/12 text-[#E0F2FE] shadow-[0_0_16px_-6px_rgba(0,163,255,0.5)]'
                : 'border-white/10 bg-[#10121A] text-[#94A3B8] hover:border-white/20 hover:text-white'
            }`}
          >
            <Timer className={`h-3.5 w-3.5 ${autoRefresh ? 'text-[#00A3FF]' : 'text-[#64748B]'}`} />
            <span>Auto-Refresh (30s)</span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                autoRefresh ? 'bg-[#00A3FF] animate-pulse' : 'bg-[#475569]'
              }`}
            />
          </motion.button>

          {/* Refresh Now */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onRefreshNow}
            disabled={isSyncing}
            title="Refresh live Google Sheet now"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#10121A] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#00A3FF]/40 hover:bg-[#141826] hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#00A3FF] ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh Now</span>
          </motion.button>

          {/* Export CSV */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            title={`Export ${filteredCount} filtered leads to CSV`}
            className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#10121A] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:bg-[#151824] hover:text-white disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF] md:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-[#94A3B8]" />
            <span>Export CSV</span>
          </motion.button>

          {/* Connection Settings */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.06, rotate: 28 }}
            whileTap={{ scale: 0.94 }}
            onClick={onOpenSettings}
            aria-label="Connection Settings"
            title="Live Google Sheet & Apps Script Connection Settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#10121A] text-[#94A3B8] transition-colors hover:border-[#FF1E42]/40 hover:bg-[#151824] hover:text-white shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF]"
          >
            <Settings className="h-4 w-4" />
          </motion.button>

          {/* Primary CTA: + Add Lead */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={onAddLead}
            className="cta-crimson-blue inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Add Lead</span>
          </motion.button>
        </div>
      </div>
    </motion.header>
  );
}
