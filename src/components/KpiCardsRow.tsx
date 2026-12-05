import { useMemo } from 'react';
import {
  CheckCircle2,
  Clock3,
  IndianRupee,
  Users,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { LeadRow, StatusFilter } from '../types/lead';
import { useCountUp } from '../hooks/useCountUp';
import { formatPipelineValue } from '../utils/normalizers';

interface KpiCardsRowProps {
  leads: LeadRow[];
  isLoading: boolean;
  activeStatusFilter: StatusFilter;
  onSelectStatus: (status: StatusFilter) => void;
  onScrollToLedger: () => void;
}

const CARD_TRANSITION = (index: number) => ({
  duration: 0.48,
  delay: index * 0.075,
  ease: [0.16, 1, 0.3, 1] as const,
});

export function KpiCardsRow({
  leads,
  isLoading,
  activeStatusFilter,
  onSelectStatus,
  onScrollToLedger,
}: KpiCardsRowProps) {
  const stats = useMemo(() => {
    const total = leads.length;
    let qualified = 0;
    let pending = 0;
    let notQualified = 0;
    let totalLakhs = 0;
    let pricedCount = 0;

    for (const lead of leads) {
      if (lead.normalizedStatus === 'Qualified') qualified += 1;
      else if (lead.normalizedStatus === 'Pending') pending += 1;
      else if (lead.normalizedStatus === 'Not Qualified') notQualified += 1;

      if (lead.budgetLakhs !== null) {
        totalLakhs += lead.budgetLakhs;
        pricedCount += 1;
      }
    }

    const conversionRate = total > 0 ? (qualified / total) * 100 : 0;
    const pendingRate = total > 0 ? (pending / total) * 100 : 0;
    const dropOffRate = total > 0 ? (notQualified / total) * 100 : 0;
    const avgTicketLakhs = pricedCount > 0 ? totalLakhs / pricedCount : 0;

    return {
      total,
      qualified,
      pending,
      notQualified,
      totalLakhs,
      conversionRate,
      pendingRate,
      dropOffRate,
      avgTicketLakhs,
      pricedCount,
    };
  }, [leads]);

  const animTotal = Math.round(useCountUp(stats.total));
  const animQualified = Math.round(useCountUp(stats.qualified));
  const animPending = Math.round(useCountUp(stats.pending));
  const animNotQualified = Math.round(useCountUp(stats.notQualified));
  const animLakhs = useCountUp(stats.totalLakhs, 850);

  if (isLoading && leads.length === 0) {
    return (
      <section aria-label="Executive KPIs loading" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="carbon-card rounded-xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="skeleton-shimmer h-3.5 w-24 rounded" />
              <div className="skeleton-shimmer h-8 w-8 rounded-lg" />
            </div>
            <div className="skeleton-shimmer mb-3 h-9 w-24 rounded-md" />
            <div className="skeleton-shimmer h-3 w-32 rounded" />
          </div>
        ))}
      </section>
    );
  }

  const toggleStatus = (target: StatusFilter) => {
    if (target === 'All') {
      onSelectStatus('All');
      return;
    }
    onSelectStatus(activeStatusFilter === target ? 'All' : target);
  };

  return (
    <section
      aria-label="Executive Pipeline KPIs"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {/* 1. Total Leads */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={CARD_TRANSITION(0)}
        whileHover={{ y: -4, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => toggleStatus('All')}
        className={`carbon-card carbon-card-interactive group flex flex-col justify-between overflow-hidden rounded-xl p-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF] ${
          activeStatusFilter === 'All'
            ? 'border-[#00A3FF]/40 shadow-[0_0_24px_-10px_rgba(0,163,255,0.4)]'
            : ''
        }`}
      >
        <span className="card-beam-line" style={{ animationDelay: '0s' }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8]">Total Leads</span>
          <div className="kpi-icon-blink-blue relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#00A3FF]/45 bg-[#00A3FF]/15 text-[#00A3FF]">
            <Users className="kpi-glyph-blink h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00A3FF] opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
            {animTotal}
          </span>
          <span className="text-xs font-medium text-[#7DD3FC]">Active Pipeline</span>
        </div>
        <div className="mt-3.5 space-y-1.5">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: stats.total > 0 ? '100%' : '0%' }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="bar-energy-sheen relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#2563EB] to-[#00A3FF]"
            />
          </div>
          <p className="text-[11px] text-[#64748B]">
            {activeStatusFilter === 'All' ? 'Showing full sheet ledger' : 'Click to clear filter'}
          </p>
        </div>
      </motion.button>

      {/* 2. Qualified Leads */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={CARD_TRANSITION(1)}
        whileHover={{ y: -4, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => toggleStatus('Qualified')}
        className={`carbon-card carbon-card-interactive group flex flex-col justify-between overflow-hidden rounded-xl p-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A3FF] ${
          activeStatusFilter === 'Qualified'
            ? 'border-[#00A3FF]/65 ring-1 ring-[#00A3FF]/45 shadow-[0_0_28px_-8px_rgba(0,163,255,0.5)]'
            : ''
        }`}
      >
        <span className="card-beam-line" style={{ animationDelay: '1.1s' }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8]">Qualified Leads</span>
          <div
            className="kpi-icon-blink-blue relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#00A3FF]/45 bg-[#00A3FF]/15 text-[#00A3FF]"
            style={{ animationDelay: '0.3s' }}
          >
            <CheckCircle2 className="kpi-glyph-blink h-4 w-4" style={{ animationDelay: '0.3s' }} />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00A3FF] opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
            {animQualified}
          </span>
          <span className="rounded-md border border-[#00A3FF]/30 bg-[#00A3FF]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8] tabular-nums">
            {stats.conversionRate.toFixed(1)}% Conv.
          </span>
        </div>
        <div className="mt-3.5 space-y-1.5">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, stats.conversionRate)}%` }}
              transition={{ duration: 0.95, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="bar-energy-sheen relative h-full overflow-hidden rounded-full bg-[#00A3FF] shadow-[0_0_12px_rgba(0,163,255,0.75)]"
            />
          </div>
          <p className="text-[11px] text-[#64748B]">
            {activeStatusFilter === 'Qualified' ? 'Filter active · click to reset' : 'Click to filter Qualified'}
          </p>
        </div>
      </motion.button>

      {/* 3. Pending Pipeline */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={CARD_TRANSITION(2)}
        whileHover={{ y: -4, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => toggleStatus('Pending')}
        className={`carbon-card carbon-card-crimson group flex flex-col justify-between overflow-hidden rounded-xl p-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF1E42] ${
          activeStatusFilter === 'Pending'
            ? 'border-[#FF1E42]/65 ring-1 ring-[#FF1E42]/45 shadow-[0_0_28px_-8px_rgba(255,30,66,0.5)]'
            : ''
        }`}
      >
        <span className="card-beam-line" style={{ animationDelay: '2.2s' }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8]">Pending Pipeline</span>
          <div
            className="kpi-icon-blink-amber relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#FB923C]/45 bg-[#FF1E42]/15 text-[#FB923C]"
            style={{ animationDelay: '0.6s' }}
          >
            <Clock3 className="kpi-glyph-blink h-4 w-4" style={{ animationDelay: '0.6s' }} />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FB923C] opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FDBA74]" />
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
            {animPending}
          </span>
          <span className="font-mono text-xs font-semibold text-[#FDBA74] tabular-nums">
            {stats.pendingRate.toFixed(1)}% Share
          </span>
        </div>
        <div className="mt-3.5 space-y-1.5">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, stats.pendingRate)}%` }}
              transition={{ duration: 0.95, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="bar-energy-sheen relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#FF1E42] to-[#F59E0B]"
            />
          </div>
          <p className="text-[11px] text-[#64748B]">
            {activeStatusFilter === 'Pending' ? 'Filter active · click to reset' : 'Click to filter Pending'}
          </p>
        </div>
      </motion.button>

      {/* 4. Not Qualified */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={CARD_TRANSITION(3)}
        whileHover={{ y: -4, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => toggleStatus('Not Qualified')}
        className={`carbon-card carbon-card-crimson group flex flex-col justify-between overflow-hidden rounded-xl p-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF1E42] ${
          activeStatusFilter === 'Not Qualified'
            ? 'border-[#EF4444]/65 ring-1 ring-[#EF4444]/45 shadow-[0_0_28px_-8px_rgba(239,68,68,0.5)]'
            : ''
        }`}
      >
        <span className="card-beam-line" style={{ animationDelay: '3.3s' }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8]">Not Qualified</span>
          <div
            className="kpi-icon-blink-crimson relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF1E42]/45 bg-[#991B1B]/30 text-[#FF4D6D]"
            style={{ animationDelay: '0.9s' }}
          >
            <XCircle className="kpi-glyph-blink h-4 w-4" style={{ animationDelay: '0.9s' }} />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF1E42] opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF4D6D]" />
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
            {animNotQualified}
          </span>
          <span className="font-mono text-xs font-semibold text-[#FDA4AF] tabular-nums">
            {stats.dropOffRate.toFixed(1)}% Drop-off
          </span>
        </div>
        <div className="mt-3.5 space-y-1.5">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, stats.dropOffRate)}%` }}
              transition={{ duration: 0.95, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bar-energy-sheen relative h-full overflow-hidden rounded-full bg-[#DC2626]"
            />
          </div>
          <p className="text-[11px] text-[#64748B]">
            {activeStatusFilter === 'Not Qualified'
              ? 'Filter active · click to reset'
              : 'Click to filter Not Qualified'}
          </p>
        </div>
      </motion.button>

      {/* 5. Est. Pipeline Value (Crimson-Blue Dual Highlight) */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={CARD_TRANSITION(4)}
        whileHover={{ y: -4, scale: 1.015 }}
        whileTap={{ scale: 0.985 }}
        onClick={onScrollToLedger}
        className="carbon-card carbon-card-dual group flex flex-col justify-between overflow-hidden rounded-xl p-5 text-left cursor-pointer sm:col-span-2 lg:col-span-1 focus-visible:outline-2 focus-visible:outline-[#00A3FF]"
      >
        <span className="card-beam-line" style={{ animationDelay: '4.2s' }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-[#E2E8F0]">
            Est. Pipeline Value
          </span>
          <div
            className="kpi-icon-blink-dual relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-gradient-to-br from-[#FF1E42]/35 to-[#00A3FF]/35 text-white"
            style={{ animationDelay: '1.2s' }}
          >
            <IndianRupee className="kpi-glyph-blink h-4 w-4" style={{ animationDelay: '1.2s' }} />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00A3FF] opacity-85" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
          </div>
        </div>
        <div className="mt-3">
          <span className="block bg-gradient-to-r from-[#FFFFFF] via-[#E0F2FE] to-[#7DD3FC] bg-clip-text font-mono text-3xl font-bold tracking-tight text-transparent tabular-nums">
            {formatPipelineValue(animLakhs)}
          </span>
        </div>
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
          <span className="text-[#CBD5E1]">
            Avg.{' '}
            <span className="font-mono font-semibold text-white tabular-nums">
              {stats.avgTicketLakhs > 0 ? formatPipelineValue(stats.avgTicketLakhs) : '—'}
            </span>
          </span>
          <span className="font-mono text-[#94A3B8] tabular-nums">
            {stats.pricedCount}/{stats.total} priced
          </span>
        </div>
      </motion.button>
    </section>
  );
}
