import { AlertTriangle, ExternalLink, RefreshCw, Settings } from 'lucide-react';
import { ConnectionConfig, ConnectorDiagnostics } from '../types/lead';
import { getGoogleSheetEditUrl } from '../services/sheetsSync';

interface DiagnosticBannerProps {
  diagnostics: ConnectorDiagnostics;
  config: ConnectionConfig;
  isSyncing: boolean;
  onRetry: () => void;
  onOpenSettings: () => void;
}

export function DiagnosticBanner({
  diagnostics,
  config,
  isSyncing,
  onRetry,
  onOpenSettings,
}: DiagnosticBannerProps) {
  const sheetUrl = getGoogleSheetEditUrl(config);

  return (
    <section
      role="alert"
      className="rounded-xl border border-[#FF1E42]/40 bg-[#140B12]/90 p-5 shadow-[0_0_32px_-10px_rgba(255,30,66,0.38)] backdrop-blur-xl"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#FF1E42]/35 bg-[#FF1E42]/15 text-[#FF4D6D]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
              Live Google Sheet Connection Diagnostic
            </h2>
            <p className="text-sm text-[#CBD5E1]">{diagnostics.summary}</p>
            <div className="space-y-1 pt-1 font-mono text-xs text-[#94A3B8]">
              {diagnostics.directError && (
                <p>
                  <span className="text-[#FF4D6D]">Connector A (Direct Sheet):</span>{' '}
                  {diagnostics.directError}
                </p>
              )}
              {diagnostics.appsScriptError && (
                <p>
                  <span className="text-[#38BDF8]">Connector B (Apps Script):</span>{' '}
                  {diagnostics.appsScriptError}
                </p>
              )}
            </div>
            <p className="pt-1 text-xs text-[#94A3B8]">
              Tip: Open your Google Sheet and verify{' '}
              <span className="font-medium text-white">
                Share → Anyone with the link → Viewer
              </span>{' '}
              for instant Direct Sheet JSONP sync.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#111420] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#00A3FF]/50 hover:text-white whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#00A3FF]" />
            <span>Open Google Sheet</span>
          </a>
          <button
            type="button"
            onClick={onRetry}
            disabled={isSyncing}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FF1E42]/45 bg-[#FF1E42]/20 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF1E42]/30 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Retry Live Sync</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#111420] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Connection Settings</span>
          </button>
        </div>
      </div>
    </section>
  );
}
