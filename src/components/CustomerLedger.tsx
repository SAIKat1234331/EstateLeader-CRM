import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  Edit3,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { LeadRow, NormalizedStatus, StatusFilter } from '../types/lead';
import {
  formatPhoneDisplay,
  formatPipelineValue,
  getTelHref,
  getWhatsAppUrl,
} from '../utils/normalizers';

interface CustomerLedgerProps {
  allLeads: LeadRow[];
  filteredLeads: LeadRow[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  locationFilter: string;
  onLocationFilterChange: (location: string) => void;
  locations: string[];
  onResetFilters: () => void;
  onEditLead: (lead: LeadRow) => void;
  onAddLead: () => void;
  onCopyEventId: (eventId: string) => void;
}

type SortField = 'rowNumber' | 'name' | 'budgetLakhs' | 'normalizedStatus';
type SortDirection = 'asc' | 'desc';

function getStatusBadgeClasses(status: NormalizedStatus): string {
  switch (status) {
    case 'Qualified':
      return 'border-[#00A3FF]/45 bg-[#00A3FF]/15 text-[#7DD3FC] shadow-[0_0_14px_-4px_rgba(0,163,255,0.6)]';
    case 'Pending':
      return 'border-[#FB923C]/45 bg-[#FF1E42]/16 text-[#FDBA74] shadow-[0_0_14px_-4px_rgba(255,30,66,0.5)]';
    case 'Not Qualified':
      return 'border-[#EF4444]/45 bg-[#991B1B]/35 text-[#FCA5A5] shadow-[0_0_14px_-4px_rgba(239,68,68,0.45)]';
    case 'Blank':
    default:
      return 'border-white/10 bg-white/[0.04] text-[#94A3B8]';
  }
}

export function CustomerLedger({
  allLeads,
  filteredLeads,
  isLoading,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  locationFilter,
  onLocationFilterChange,
  locations,
  onResetFilters,
  onEditLead,
  onAddLead,
  onCopyEventId,
}: CustomerLedgerProps) {
  const [sortField, setSortField] = useState<SortField>('rowNumber');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      All: allLeads.length,
      Qualified: 0,
      Pending: 0,
      'Not Qualified': 0,
      Blank: 0,
    };
    for (const lead of allLeads) {
      counts[lead.normalizedStatus] += 1;
    }
    return counts;
  }, [allLeads]);

  const sortedLeads = useMemo(() => {
    const copy = [...filteredLeads];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'rowNumber') {
        cmp = a.rowNumber - b.rowNumber;
      } else if (sortField === 'name') {
        const na = (a.name || 'Unnamed Lead').toLowerCase();
        const nb = (b.name || 'Unnamed Lead').toLowerCase();
        cmp = na.localeCompare(nb);
      } else if (sortField === 'budgetLakhs') {
        cmp = (a.budgetLakhs ?? -1) - (b.budgetLakhs ?? -1);
      } else if (sortField === 'normalizedStatus') {
        cmp = a.normalizedStatus.localeCompare(b.normalizedStatus);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredLeads, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'budgetLakhs' ? 'desc' : 'asc');
    }
  };

  const handleCopy = async (eventId: string) => {
    try {
      await navigator.clipboard.writeText(eventId);
      setCopiedId(eventId);
      onCopyEventId(eventId);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === eventId ? null : curr));
      }, 1800);
    } catch {
      // Fallback copy via textarea
      const ta = document.createElement('textarea');
      ta.value = eventId;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedId(eventId);
      onCopyEventId(eventId);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === eventId ? null : curr));
      }, 1800);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'All' || locationFilter !== 'All';

  const statusTabs: StatusFilter[] = ['All', 'Qualified', 'Pending', 'Not Qualified', 'Blank'];

  return (
    <motion.section
      id="customer-ledger"
      aria-label="Live Spreadsheet Customer Ledger"
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="carbon-card overflow-hidden rounded-xl"
    >
      <span className="card-beam-line" style={{ animationDelay: '2.6s' }} aria-hidden="true" />
      {/* Ledger Header & Toolbar */}
      <div className="border-b border-white/[0.08] p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-white">
                Live Customer Ledger
              </h2>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                Showing <strong className="text-[#00A3FF]">{filteredLeads.length}</strong> of{' '}
                <strong className="text-white">{allLeads.length}</strong> Leads
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Direct mirror of worksheet columns A–H · click any row action to edit live in Google Sheets
            </p>
          </div>

          {/* Search & Location Filter */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-[260px] flex-1 sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search name, phone, location, budget, ID..."
                aria-label="Search customer leads"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#080A10] pl-9 pr-8 text-xs text-white placeholder-[#64748B] transition-all focus:border-[#00A3FF]/60 focus:shadow-[0_0_20px_-6px_rgba(0,163,255,0.45)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FF1E42]" />
              <select
                value={locationFilter}
                onChange={(e) => onLocationFilterChange(e.target.value)}
                aria-label="Filter by property location"
                className="h-10 appearance-none rounded-lg border border-white/10 bg-[#080A10] pl-8 pr-8 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-white/20 focus:border-[#00A3FF]/60 focus:outline-none cursor-pointer"
              >
                <option value="All">All Locations ({locations.length})</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Status Filter Segmented Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by booking status">
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab;
              return (
                <motion.button
                  key={tab}
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onStatusFilterChange(tab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? tab === 'Pending' || tab === 'Not Qualified'
                        ? 'border-[#FF1E42]/55 bg-[#FF1E42]/18 text-white shadow-[0_0_16px_-6px_rgba(255,30,66,0.65)]'
                        : 'border-[#00A3FF]/55 bg-[#00A3FF]/18 text-white shadow-[0_0_16px_-6px_rgba(0,163,255,0.65)]'
                      : 'border-white/[0.08] bg-[#0B0D14] text-[#94A3B8] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-white/90' : 'text-[#64748B]'
                    }`}
                  >
                    {statusCounts[tab]}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] transition-colors hover:text-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1140px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/[0.08] bg-[#090B11]/90 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              <th className="py-3.5 pl-5 pr-3">
                <button
                  type="button"
                  onClick={() => toggleSort('rowNumber')}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <span>Row #</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </button>
              </th>
              <th className="px-3 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <span>Name</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </button>
              </th>
              <th className="px-3 py-3.5">Contact</th>
              <th className="px-3 py-3.5">Property Type</th>
              <th className="px-3 py-3.5">Prop. Location</th>
              <th className="px-3 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('budgetLakhs')}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <span>Budget</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </button>
              </th>
              <th className="px-3 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('normalizedStatus')}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <span>Booking Status</span>
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </button>
              </th>
              <th className="px-3 py-3.5">Booking Slot</th>
              <th className="px-3 py-3.5">Booking Event ID</th>
              <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.05] text-sm">
            {isLoading && allLeads.length === 0 ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="bg-transparent">
                  <td className="py-4 pl-5 pr-3">
                    <div className="skeleton-shimmer h-4 w-8 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-28 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-36 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-28 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-32 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-20 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-6 w-24 rounded-full" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-4 w-36 rounded" />
                  </td>
                  <td className="px-3 py-4">
                    <div className="skeleton-shimmer h-6 w-28 rounded" />
                  </td>
                  <td className="py-4 pl-3 pr-5 text-right">
                    <div className="skeleton-shimmer ml-auto h-7 w-14 rounded-md" />
                  </td>
                </tr>
              ))
            ) : sortedLeads.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-6 py-14 text-center">
                  {allLeads.length === 0 ? (
                    <div className="mx-auto max-w-md space-y-3">
                      <p className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
                        No live customer rows loaded yet
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        Once your Google Sheet connects or you add a lead, live rows will appear here automatically.
                      </p>
                      <button
                        type="button"
                        onClick={onAddLead}
                        className="cta-crimson-blue mt-2 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add First Lead</span>
                      </button>
                    </div>
                  ) : (
                    <div className="mx-auto max-w-md space-y-3">
                      <p className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
                        No leads match your current filters
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        Try clearing your search query or switching status and location filters.
                      </p>
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-[#00A3FF]/40 bg-[#00A3FF]/12 px-4 py-2 text-xs font-medium text-[#7DD3FC] hover:bg-[#00A3FF]/20 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Clear All Filters</span>
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              sortedLeads.map((lead, rowIndex) => {
                const telHref = getTelHref(lead.contact);
                const waHref = getWhatsAppUrl(lead.contact);
                const isCopied = copiedId === lead.bookingEventId;
                const displayEventId =
                  lead.bookingEventId.length > 14
                    ? `${lead.bookingEventId.slice(0, 8)}…${lead.bookingEventId.slice(-4)}`
                    : lead.bookingEventId;

                return (
                  <motion.tr
                    key={`${lead.rowNumber}-${lead.bookingEventId || lead.contact}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: Math.min(rowIndex * 0.035, 0.42),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="group transition-colors hover:bg-white/[0.04]"
                  >
                    {/* Row # */}
                    <td className="py-3.5 pl-5 pr-3 font-mono text-xs font-medium text-[#64748B] tabular-nums">
                      #{lead.rowNumber}
                    </td>

                    {/* Name */}
                    <td className="px-3 py-3.5 font-medium whitespace-nowrap">
                      {lead.name ? (
                        <span className="text-[#F8FAFC]">{lead.name}</span>
                      ) : (
                        <span className="italic text-[#64748B]">Unnamed Lead</span>
                      )}
                    </td>

                    {/* Contact + 1-click Call & WhatsApp */}
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#E2E8F0] tabular-nums">
                          {formatPhoneDisplay(lead.contact)}
                        </span>
                        {telHref && (
                          <div className="flex items-center gap-1">
                            <a
                              href={telHref}
                              title={`Call ${lead.name || 'Lead'}`}
                              aria-label={`Call ${lead.contact}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#00A3FF]/25 bg-[#00A3FF]/10 text-[#38BDF8] transition-colors hover:border-[#00A3FF]/60 hover:bg-[#00A3FF]/20 hover:text-white"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`WhatsApp ${lead.name || 'Lead'}`}
                              aria-label={`WhatsApp ${lead.contact}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-emerald-500/25 bg-emerald-500/10 text-emerald-400 transition-colors hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-emerald-200"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Property Type (raw text verbatim) */}
                    <td className="px-3 py-3.5 text-xs text-[#CBD5E1] whitespace-nowrap">
                      {lead.propertyType || <span className="text-[#475569]">—</span>}
                    </td>

                    {/* Prop. Location (raw text verbatim) */}
                    <td className="px-3 py-3.5 text-xs text-[#CBD5E1] whitespace-nowrap">
                      {lead.location || <span className="text-[#475569]">—</span>}
                    </td>

                    {/* Budget (raw text verbatim in monospace + parsed tooltip) */}
                    <td
                      className="px-3 py-3.5 font-mono text-xs font-semibold text-[#F8FAFC] tabular-nums whitespace-nowrap"
                      title={
                        lead.budgetLakhs !== null
                          ? `Normalized estimate: ${formatPipelineValue(lead.budgetLakhs)}`
                          : 'Unparsed budget text'
                      }
                    >
                      {lead.budget || <span className="font-sans font-normal text-[#475569]">—</span>}
                    </td>

                    {/* Booking Status (Glowing Neon Badge with Explicit Text Label) */}
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${getStatusBadgeClasses(
                          lead.normalizedStatus,
                        )}`}
                      >
                        {lead.bookingStatus || 'Blank'}
                      </span>
                    </td>

                    {/* Booking Slot */}
                    <td className="px-3 py-3.5 font-mono text-xs text-[#CBD5E1] tabular-nums whitespace-nowrap">
                      {lead.bookingSlot || <span className="text-[#475569]">—</span>}
                    </td>

                    {/* Booking Event ID (Truncated monospace chip + 1-click Copy) */}
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      {lead.bookingEventId ? (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0A0C13] px-2 py-1">
                          <code
                            title={lead.bookingEventId}
                            className="font-mono text-[11px] text-[#94A3B8]"
                          >
                            {displayEventId}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy(lead.bookingEventId)}
                            title="Copy full Booking Event ID"
                            aria-label="Copy Booking Event ID"
                            className="text-[#64748B] transition-colors hover:text-[#00A3FF] cursor-pointer"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-[#00A3FF]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-[#475569]">—</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onEditLead(lead)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121520] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] transition-all hover:border-[#00A3FF]/50 hover:bg-[#00A3FF]/15 hover:text-white cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#00A3FF]" />
                        <span>Edit</span>
                      </motion.button>
                    </td>
                  </motion.tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}
