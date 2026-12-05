import { FormEvent, useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, RotateCcw, Save, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ConnectionConfig, ConnectionMode } from '../types/lead';
import { DEFAULT_CONNECTION_CONFIG, getGoogleSheetEditUrl } from '../services/sheetsSync';

interface SettingsModalProps {
  isOpen: boolean;
  config: ConnectionConfig;
  onClose: () => void;
  onSaveConfig: (nextConfig: ConnectionConfig) => void;
}

const MODE_OPTIONS: Array<{ value: ConnectionMode; label: string; desc: string }> = [
  {
    value: 'auto',
    label: 'Auto (Dual Engine)',
    desc: 'Tries Direct Sheet JSONP first, automatically falls back to Apps Script',
  },
  {
    value: 'direct',
    label: 'Direct Sheet Only',
    desc: 'Uses Google Visualization API (gviz/tq) JSONP directly',
  },
  {
    value: 'apps-script',
    label: 'Apps Script Only',
    desc: 'Fetches directly from your Apps Script Web App GET endpoint',
  },
];

export function SettingsModal({ isOpen, config, onClose, onSaveConfig }: SettingsModalProps) {
  const [draft, setDraft] = useState<ConnectionConfig>(config);
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
      setShowSecret(false);
    }
  }, [isOpen, config]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      sheetId: draft.sheetId.trim() || DEFAULT_CONNECTION_CONFIG.sheetId,
      gid: draft.gid.trim() || '0',
      appsScriptUrl: draft.appsScriptUrl.trim(),
      appsScriptSecret: draft.appsScriptSecret.trim(),
      mode: draft.mode,
    });
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_CONNECTION_CONFIG });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="connection-settings-title"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-white/12 bg-[#0C0E16]/96 shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="kpi-icon-blink-blue flex h-9 w-9 items-center justify-center rounded-lg border border-[#00A3FF]/30 bg-[#00A3FF]/12 text-[#00A3FF]">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2
                    id="connection-settings-title"
                    className="font-[family-name:var(--font-display)] text-base font-bold text-white"
                  >
                    Live Connection Settings
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Persisted locally in your browser · configure Google Sheet & Apps Script
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#94A3B8] hover:border-white/25 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {/* Connection Mode Selector */}
              <div>
                <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">Connection Mode</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {MODE_OPTIONS.map((opt) => {
                    const active = draft.mode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, mode: opt.value }))}
                        className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#00A3FF]/60 bg-[#00A3FF]/12 text-white shadow-[0_0_18px_-8px_rgba(0,163,255,0.65)]'
                            : 'border-white/[0.08] bg-[#07090F] text-[#94A3B8] hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="mt-1 text-[11px] leading-snug text-[#64748B]">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sheet ID & GID */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-3">
                  <label htmlFor="cfg-sheet-id" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Google Spreadsheet ID
                  </label>
                  <input
                    id="cfg-sheet-id"
                    type="text"
                    value={draft.sheetId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, sheetId: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3 font-mono text-xs text-white focus:border-[#00A3FF]/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cfg-gid" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    Tab GID
                  </label>
                  <input
                    id="cfg-gid"
                    type="text"
                    value={draft.gid}
                    onChange={(e) => setDraft((prev) => ({ ...prev, gid: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3 font-mono text-xs text-white focus:border-[#00A3FF]/60 focus:outline-none"
                  />
                </div>
              </div>

              {/* Apps Script Web App URL */}
              <div>
                <label htmlFor="cfg-script-url" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  Apps Script Web App URL
                </label>
                <input
                  id="cfg-script-url"
                  type="url"
                  value={draft.appsScriptUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, appsScriptUrl: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3 font-mono text-xs text-white focus:border-[#00A3FF]/60 focus:outline-none"
                />
              </div>

              {/* Apps Script Secret Key */}
              <div>
                <label htmlFor="cfg-secret" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  Apps Script Secret Key
                </label>
                <div className="relative">
                  <input
                    id="cfg-secret"
                    type={showSecret ? 'text' : 'password'}
                    value={draft.appsScriptSecret}
                    onChange={(e) => setDraft((prev) => ({ ...prev, appsScriptSecret: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] pl-3 pr-10 font-mono text-xs text-white focus:border-[#00A3FF]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((s) => !s)}
                    aria-label={showSecret ? 'Hide secret key' : 'Show secret key'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-white cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Quick Open Sheet Link */}
              <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs">
                <span className="text-[#94A3B8]">Verify Google Sheet sharing permissions</span>
                <a
                  href={getGoogleSheetEditUrl(draft)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#38BDF8] hover:text-white"
                >
                  <span>Open Sheet</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 rounded-lg border border-white/10 px-4 text-xs font-medium text-[#CBD5E1] hover:border-white/25 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="cta-crimson-blue inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save & Sync Now</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
