import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Lock,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { LeadFormValues, LeadRow } from '../types/lead';

interface LeadDrawerProps {
  isOpen: boolean;
  lead: LeadRow | null; // null = Add mode, LeadRow = Edit mode
  existingLocations: string[];
  existingPropertyTypes: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSave: (values: LeadFormValues, rowNumber?: number) => Promise<void>;
  onDelete: (rowNumber: number) => Promise<void>;
}

const EMPTY_FORM: LeadFormValues = {
  name: '',
  contact: '',
  propertyType: '',
  location: '',
  budget: '',
  bookingStatus: 'Pending',
  bookingSlot: '',
};

export function LeadDrawer({
  isOpen,
  lead,
  existingLocations,
  existingPropertyTypes,
  isSubmitting,
  onClose,
  onSave,
  onDelete,
}: LeadDrawerProps) {
  const [form, setForm] = useState<LeadFormValues>(EMPTY_FORM);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isEdit = lead !== null;

  useEffect(() => {
    if (!isOpen) {
      setShowDeleteConfirm(false);
      setValidationError(null);
      return;
    }

    if (lead) {
      setForm({
        name: lead.name,
        contact: lead.contact,
        propertyType: lead.propertyType,
        location: lead.location,
        budget: lead.budget,
        bookingStatus: lead.bookingStatus,
        bookingSlot: lead.bookingSlot,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setValidationError(null);
    setShowDeleteConfirm(false);
  }, [isOpen, lead]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        if (showDeleteConfirm) setShowDeleteConfirm(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, showDeleteConfirm, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.contact.trim() && !form.name.trim()) {
      setValidationError('Please enter at least a Customer Name or Contact number.');
      return;
    }
    setValidationError(null);
    await onSave(form, lead?.rowNumber);
  };

  const handleConfirmDelete = async () => {
    if (!lead) return;
    await onDelete(lead.rowNumber);
    setShowDeleteConfirm(false);
  };

  const handleCopyEventId = async () => {
    if (!lead?.bookingEventId) return;
    try {
      await navigator.clipboard.writeText(lead.bookingEventId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => !isSubmitting && onClose()}
            aria-hidden="true"
          />

          {/* Slide-Over Panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={isEdit ? `Edit Lead Row ${lead.rowNumber}` : 'Add New Lead'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#0B0D14]/96 shadow-[-20px_0_60px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
          >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-white">
                {isEdit ? 'Edit Customer Lead' : 'Add New Lead'}
              </h2>
              {isEdit && (
                <span className="rounded-md border border-[#00A3FF]/35 bg-[#00A3FF]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#7DD3FC]">
                  Row #{lead.rowNumber}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {isEdit
                ? 'Updates sync directly to Google Sheets via Apps Script'
                : 'Appends a new live customer row to Google Sheets'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close drawer"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#94A3B8] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form id="lead-drawer-form" onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {validationError && (
            <div className="rounded-lg border border-[#FF1E42]/45 bg-[#FF1E42]/15 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
              {validationError}
            </div>
          )}

          <div>
            <label htmlFor="lead-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Customer Name
            </label>
            <input
              id="lead-name"
              type="text"
              value={form.name}
              disabled={isSubmitting}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Riya Patra"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 text-sm text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="lead-contact" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Contact Number
            </label>
            <input
              id="lead-contact"
              type="text"
              value={form.contact}
              disabled={isSubmitting}
              onChange={(e) => setForm((prev) => ({ ...prev, contact: e.target.value }))}
              placeholder="e.g., 919332699034"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 font-mono text-sm text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-property-type" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Property Type
              </label>
              <input
                id="lead-property-type"
                type="text"
                list="property-type-suggestions"
                value={form.propertyType}
                disabled={isSubmitting}
                onChange={(e) => setForm((prev) => ({ ...prev, propertyType: e.target.value }))}
                placeholder="e.g., Apartment / Flat"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 text-sm text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
              />
              <datalist id="property-type-suggestions">
                {existingPropertyTypes.map((pt) => (
                  <option key={pt} value={pt} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="lead-budget" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Budget (INR)
              </label>
              <input
                id="lead-budget"
                type="text"
                value={form.budget}
                disabled={isSubmitting}
                onChange={(e) => setForm((prev) => ({ ...prev, budget: e.target.value }))}
                placeholder="e.g., 50 Lakh or 1.2 Cr"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 font-mono text-sm text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lead-location" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Property Location
            </label>
            <input
              id="lead-location"
              type="text"
              list="location-suggestions"
              value={form.location}
              disabled={isSubmitting}
              onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
              placeholder="e.g., New Town, Kolkata"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 text-sm text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
            />
            <datalist id="location-suggestions">
              {existingLocations.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-status" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Booking Status
              </label>
              <select
                id="lead-status"
                value={form.bookingStatus}
                disabled={isSubmitting}
                onChange={(e) => setForm((prev) => ({ ...prev, bookingStatus: e.target.value }))}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3 text-sm text-white focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
              >
                <option value="Qualified">Qualified</option>
                <option value="Pending">Pending</option>
                <option value="Not Qualified">Not Qualified</option>
                <option value="">Blank (Unset)</option>
              </select>
            </div>

            <div>
              <label htmlFor="lead-slot" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Booking Slot
              </label>
              <input
                id="lead-slot"
                type="text"
                value={form.bookingSlot}
                disabled={isSubmitting}
                onChange={(e) => setForm((prev) => ({ ...prev, bookingSlot: e.target.value }))}
                placeholder="e.g., 8 December 2026, 3:00 PM"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#07090F] px-3.5 font-mono text-xs text-white placeholder-[#475569] focus:border-[#00A3FF]/60 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {/* Read-Only Booking Event ID when editing */}
          {isEdit && (
            <div className="rounded-xl border border-white/[0.08] bg-[#07090F]/80 p-3.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8]">
                  <Lock className="h-3.5 w-3.5 text-[#64748B]" />
                  Booking Event ID (Read-Only)
                </span>
                {lead.bookingEventId && (
                  <button
                    type="button"
                    onClick={handleCopyEventId}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#38BDF8] hover:text-white cursor-pointer"
                  >
                    {copiedId ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                  </button>
                )}
              </div>
              <p className="break-all font-mono text-xs text-[#CBD5E1]">
                {lead.bookingEventId || 'Not linked to a calendar booking event'}
              </p>
            </div>
          )}
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-[#080A10] px-6 py-4">
          {isEdit ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setShowDeleteConfirm(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#FF1E42]/35 bg-[#FF1E42]/12 px-3.5 text-xs font-semibold text-[#FDA4AF] transition-colors hover:border-[#FF1E42]/70 hover:bg-[#FF1E42]/22 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Row</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-lg border border-white/10 bg-transparent px-4 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="lead-drawer-form"
              disabled={isSubmitting}
              className="cta-crimson-blue inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSubmitting ? 'Syncing...' : isEdit ? 'Save Changes' : 'Add to Sheet'}</span>
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Custom Dark Delete Confirmation Modal (No browser confirm/alert) */}
      <AnimatePresence>
        {showDeleteConfirm && isEdit && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
              onClick={() => !isSubmitting && setShowDeleteConfirm(false)}
              aria-hidden="true"
            />
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-lead-title"
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[#FF1E42]/40 bg-[#100B12] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.9),0_0_32px_-8px_rgba(255,30,66,0.4)]"
            >
              <div className="flex items-start gap-3.5">
                <div className="kpi-icon-blink-crimson flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FF1E42]/40 bg-[#FF1E42]/18 text-[#FF4D6D]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="delete-lead-title"
                    className="font-[family-name:var(--font-display)] text-base font-bold text-white"
                  >
                    Delete Row #{lead.rowNumber} from Google Sheet?
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    You are about to permanently delete{' '}
                    <strong className="text-white">{lead.name || 'Unnamed Lead'}</strong> (
                    <span className="font-mono text-[#94A3B8]">{lead.contact || 'No phone'}</span>)
                    from the live spreadsheet. This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowDeleteConfirm(false)}
                  className="h-9 rounded-lg border border-white/12 bg-white/[0.04] px-4 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.08] cursor-pointer"
                >
                  Keep Lead
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmDelete}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white shadow-[0_0_20px_-4px_rgba(255,30,66,0.65)] transition-colors hover:bg-[#EF4444] disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isSubmitting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
      )}
    </AnimatePresence>
  );
}
