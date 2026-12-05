import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ToastMessage } from '../types/lead';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const borderClass =
            toast.type === 'success'
              ? 'border-[#00A3FF]/45 shadow-[0_12px_36px_rgba(0,0,0,0.85),0_0_24px_-8px_rgba(0,163,255,0.5)]'
              : toast.type === 'error'
                ? 'border-[#FF1E42]/50 shadow-[0_12px_36px_rgba(0,0,0,0.85),0_0_24px_-8px_rgba(255,30,66,0.5)]'
                : 'border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.85)]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, x: 40, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-[#0D1018]/95 px-4 py-3 backdrop-blur-xl ${borderClass}`}
            >
              {toast.type === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#00A3FF]" />
              )}
              {toast.type === 'error' && (
                <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#FF1E42]" />
              )}
              {toast.type === 'info' && (
                <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#94A3B8]" />
              )}

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#64748B] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
