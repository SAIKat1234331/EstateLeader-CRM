import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatePresence, motion } from 'motion/react';
import { LeadRow, NormalizedStatus, StatusFilter } from '../types/lead';
import {
  buildBookingTimeline,
  formatPipelineValue,
  getBudgetTier,
} from '../utils/normalizers';

interface AnalyticsSuiteProps {
  leads: LeadRow[];
  isLoading: boolean;
  activeStatusFilter: StatusFilter;
  activeLocationFilter: string;
  onSelectStatus: (status: StatusFilter) => void;
  onSelectLocation: (location: string) => void;
}

const STATUS_COLORS: Record<NormalizedStatus, string> = {
  Qualified: '#00A3FF',
  Pending: '#FF1E42',
  'Not Qualified': '#991B1B',
  Blank: '#475569',
};

const CHART_CARD_TRANSITION = (index: number) => ({
  duration: 0.52,
  delay: 0.14 + index * 0.09,
  ease: [0.16, 1, 0.3, 1] as const,
});

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: Record<string, unknown>;
}

function GlassTooltip({
  active,
  payload,
  label,
  valueSuffix = 'leads',
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  valueSuffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const rawPayload = item.payload ?? {};
  const displayLabel = label || String(rawPayload.name ?? rawPayload.label ?? item.name ?? '');
  const totalLakhs = typeof rawPayload.totalLakhs === 'number' ? rawPayload.totalLakhs : null;
  const qualifiedCount =
    typeof rawPayload.qualifiedCount === 'number' ? rawPayload.qualifiedCount : null;

  return (
    <div className="rounded-xl border border-white/12 bg-[#0B0D14]/95 px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.75)] backdrop-blur-xl">
      <p className="text-xs font-semibold text-white">{displayLabel}</p>
      <div className="mt-1 flex items-center gap-2 font-mono text-xs text-[#38BDF8] tabular-nums">
        <span className="font-bold text-white">{item.value}</span>
        <span className="text-[#94A3B8]">{valueSuffix}</span>
      </div>
      {totalLakhs !== null && totalLakhs > 0 && (
        <p className="mt-1 font-mono text-[11px] text-[#CBD5E1] tabular-nums">
          Est. Value: <span className="text-[#7DD3FC]">{formatPipelineValue(totalLakhs)}</span>
        </p>
      )}
      {qualifiedCount !== null && (
        <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8] tabular-nums">
          Qualified: <span className="text-[#00A3FF]">{qualifiedCount}</span>
        </p>
      )}
    </div>
  );
}

export function AnalyticsSuite({
  leads,
  isLoading,
  activeStatusFilter,
  activeLocationFilter,
  onSelectStatus,
  onSelectLocation,
}: AnalyticsSuiteProps) {
  const [breakdownView, setBreakdownView] = useState<'propertyType' | 'budgetTier'>('propertyType');

  // 1. Booking Status Distribution
  const statusData = useMemo(() => {
    const counts: Record<NormalizedStatus, number> = {
      Qualified: 0,
      Pending: 0,
      'Not Qualified': 0,
      Blank: 0,
    };
    for (const lead of leads) {
      counts[lead.normalizedStatus] += 1;
    }
    return (['Qualified', 'Pending', 'Not Qualified', 'Blank'] as NormalizedStatus[])
      .map((name) => ({
        name,
        value: counts[name],
        color: STATUS_COLORS[name],
      }))
      .filter((d) => d.value > 0);
  }, [leads]);

  const qualifiedPct = useMemo(() => {
    if (leads.length === 0) return 0;
    const q = leads.filter((l) => l.normalizedStatus === 'Qualified').length;
    return (q / leads.length) * 100;
  }, [leads]);

  // 2. Leads by Normalized Location
  const locationData = useMemo(() => {
    const map = new Map<string, { name: string; count: number; totalLakhs: number }>();
    for (const lead of leads) {
      const loc = lead.normalizedLocation;
      const existing = map.get(loc);
      if (existing) {
        existing.count += 1;
        existing.totalLakhs += lead.budgetLakhs ?? 0;
      } else {
        map.set(loc, { name: loc, count: 1, totalLakhs: lead.budgetLakhs ?? 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [leads]);

  // 3. Property Type vs Budget Tier Breakdown
  const propertyTypeData = useMemo(() => {
    const map = new Map<string, { name: string; count: number; totalLakhs: number }>();
    for (const lead of leads) {
      const pt = lead.normalizedPropertyType;
      const existing = map.get(pt);
      if (existing) {
        existing.count += 1;
        existing.totalLakhs += lead.budgetLakhs ?? 0;
      } else {
        map.set(pt, { name: pt, count: 1, totalLakhs: lead.budgetLakhs ?? 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [leads]);

  const budgetTierData = useMemo(() => {
    const order = ['Under ₹25L', '₹25L – ₹75L', '₹75L+', 'Unspecified'] as const;
    const buckets = new Map<string, { name: string; count: number; totalLakhs: number }>();
    order.forEach((tier) => buckets.set(tier, { name: tier, count: 0, totalLakhs: 0 }));

    for (const lead of leads) {
      const tier = getBudgetTier(lead.budgetLakhs);
      const entry = buckets.get(tier)!;
      entry.count += 1;
      entry.totalLakhs += lead.budgetLakhs ?? 0;
    }

    return order
      .map((tier) => buckets.get(tier)!)
      .filter((item) => item.name !== 'Unspecified' || item.count > 0);
  }, [leads]);

  // 4. Booking Schedule Timeline
  const timelineData = useMemo(() => buildBookingTimeline(leads), [leads]);

  if (isLoading && leads.length === 0) {
    return (
      <section aria-label="Analytics loading" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="carbon-card rounded-xl p-5">
            <div className="mb-5 flex items-center justify-between">
              <div className="space-y-2">
                <div className="skeleton-shimmer h-4 w-44 rounded" />
                <div className="skeleton-shimmer h-3 w-56 rounded" />
              </div>
              <div className="skeleton-shimmer h-7 w-24 rounded-lg" />
            </div>
            <div className="skeleton-shimmer h-[250px] w-full rounded-lg" />
          </div>
        ))}
      </section>
    );
  }

  const activeBreakdownData = breakdownView === 'propertyType' ? propertyTypeData : budgetTierData;

  return (
    <section
      aria-label="Executive Interactive Analytics Suite"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* Chart 1: Booking Status Distribution (Interactive Donut) */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={CHART_CARD_TRANSITION(0)}
        className="carbon-card carbon-card-interactive flex flex-col overflow-hidden rounded-xl p-5"
      >
        <span className="card-beam-line" style={{ animationDelay: '0.5s' }} aria-hidden="true" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
              Booking Status Distribution
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Click any segment to filter the live customer ledger below
            </p>
          </div>
          {activeStatusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectStatus('All')}
              className="rounded-md border border-[#00A3FF]/35 bg-[#00A3FF]/12 px-2.5 py-1 text-[11px] font-medium text-[#7DD3FC] transition-colors hover:bg-[#00A3FF]/20 whitespace-nowrap cursor-pointer"
            >
              Reset: {activeStatusFilter}
            </button>
          )}
        </div>

        {leads.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-[#64748B]">
            No live rows available to chart
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            <div className="relative h-[240px] sm:col-span-7">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={66}
                    outerRadius={94}
                    paddingAngle={3}
                    stroke="#0A0C12"
                    strokeWidth={2}
                    animationDuration={850}
                    onClick={(entry) => {
                      const clicked = entry.name as NormalizedStatus;
                      onSelectStatus(activeStatusFilter === clicked ? 'All' : clicked);
                    }}
                    className="cursor-pointer"
                  >
                    {statusData.map((entry) => {
                      const dimmed =
                        activeStatusFilter !== 'All' && activeStatusFilter !== entry.name;
                      return (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          fillOpacity={dimmed ? 0.3 : 1}
                          style={{
                            filter:
                              !dimmed && entry.name === 'Qualified'
                                ? 'drop-shadow(0 0 10px rgba(0,163,255,0.4))'
                                : !dimmed && entry.name === 'Pending'
                                  ? 'drop-shadow(0 0 10px rgba(255,30,66,0.4))'
                                  : undefined,
                          }}
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip content={<GlassTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Metric Overlay */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-3xl font-bold text-white tabular-nums">
                  {leads.length}
                </span>
                <span className="text-[11px] font-medium text-[#94A3B8]">Total Leads</span>
                <span className="mt-0.5 font-mono text-[11px] font-semibold text-[#00A3FF] tabular-nums">
                  {qualifiedPct.toFixed(1)}% Qualified
                </span>
              </div>
            </div>

            {/* Interactive Legend */}
            <div className="flex flex-col gap-2 sm:col-span-5">
              {(['Qualified', 'Pending', 'Not Qualified', 'Blank'] as NormalizedStatus[]).map(
                (status) => {
                  const found = statusData.find((s) => s.name === status);
                  const count = found?.value ?? 0;
                  const pct = leads.length > 0 ? ((count / leads.length) * 100).toFixed(0) : '0';
                  const isActive = activeStatusFilter === status;

                  return (
                    <motion.button
                      key={status}
                      type="button"
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onSelectStatus(isActive ? 'All' : status)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#00A3FF]/50 bg-[#00A3FF]/12 text-white'
                          : 'border-white/[0.06] bg-white/[0.02] text-[#CBD5E1] hover:border-white/15 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-xs font-medium">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[status] }}
                        />
                        <span>{status}</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums">
                        <strong className="text-white">{count}</strong>
                        <span className="ml-1.5 text-[#64748B]">({pct}%)</span>
                      </span>
                    </motion.button>
                  );
                },
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* Chart 2: Leads by Property Location (Horizontal Gradient Bar) */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={CHART_CARD_TRANSITION(1)}
        className="carbon-card carbon-card-interactive flex flex-col overflow-hidden rounded-xl p-5"
      >
        <span className="card-beam-line" style={{ animationDelay: '1.8s' }} aria-hidden="true" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
              Leads by Property Location
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Normalized market hubs · click a bar to filter by location
            </p>
          </div>
          {activeLocationFilter !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectLocation('All')}
              className="rounded-md border border-[#FF1E42]/40 bg-[#FF1E42]/12 px-2.5 py-1 text-[11px] font-medium text-[#FDA4AF] transition-colors hover:bg-[#FF1E42]/20 whitespace-nowrap cursor-pointer"
            >
              Reset: {activeLocationFilter}
            </button>
          )}
        </div>

        {locationData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-[#64748B]">
            No location data to display
          </div>
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={locationData}
                layout="vertical"
                margin={{ top: 6, right: 34, left: 6, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="locCrimsonBlueGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#FF1E42" />
                    <stop offset="55%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#00A3FF" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fill: '#E2E8F0', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  content={<GlassTooltip />}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 6, 6, 0]}
                  barSize={26}
                  animationDuration={900}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const loc = String(entry.name ?? '');
                    if (!loc) return;
                    onSelectLocation(activeLocationFilter === loc ? 'All' : loc);
                  }}
                >
                  {locationData.map((item) => (
                    <Cell
                      key={item.name}
                      fill="url(#locCrimsonBlueGrad)"
                      fillOpacity={
                        activeLocationFilter !== 'All' && activeLocationFilter !== item.name
                          ? 0.3
                          : 1
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="right"
                    fill="#F8FAFC"
                    fontSize={12}
                    fontFamily="JetBrains Mono"
                    fontWeight={600}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </motion.div>

      {/* Chart 3: Property Type & Budget Tier Breakdown (Interactive Dual-View Bar Chart) */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={CHART_CARD_TRANSITION(2)}
        className="carbon-card carbon-card-interactive flex flex-col overflow-hidden rounded-xl p-5"
      >
        <span className="card-beam-line" style={{ animationDelay: '3.1s' }} aria-hidden="true" />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
              {breakdownView === 'propertyType'
                ? 'Property Type Breakdown'
                : 'Budget Tier Breakdown'}
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {breakdownView === 'propertyType'
                ? 'Normalized asset demand across inquiries'
                : 'Parsed Indian INR Lakhs/Crore budget tiers'}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-white/10 bg-[#090B11] p-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setBreakdownView('propertyType')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                breakdownView === 'propertyType'
                  ? 'bg-gradient-to-r from-[#FF1E42]/80 to-[#2563EB]/90 text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              By Property Type
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setBreakdownView('budgetTier')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                breakdownView === 'budgetTier'
                  ? 'bg-gradient-to-r from-[#FF1E42]/80 to-[#2563EB]/90 text-white shadow-sm'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              By Budget Tier
            </motion.button>
          </div>
        </div>

        {activeBreakdownData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-[#64748B]">
            No breakdown data available
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={breakdownView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="h-[240px] w-full"
            >
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={activeBreakdownData}
                  margin={{ top: 20, right: 16, left: -12, bottom: 6 }}
                >
                  <defs>
                    <linearGradient id="propTypeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00A3FF" />
                      <stop offset="100%" stopColor="#1D4ED8" />
                    </linearGradient>
                    <linearGradient id="budgetTierGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF1E42" />
                      <stop offset="100%" stopColor="#991B1B" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#E2E8F0', fontSize: 12 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    content={<GlassTooltip />}
                  />
                  <Bar
                    dataKey="count"
                    animationDuration={750}
                    fill={breakdownView === 'propertyType' ? 'url(#propTypeGrad)' : 'url(#budgetTierGrad)'}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={58}
                  >
                    <LabelList
                      dataKey="count"
                      position="top"
                      fill="#F8FAFC"
                      fontSize={12}
                      fontFamily="JetBrains Mono"
                      fontWeight={600}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </AnimatePresence>
        )}
      </motion.div>

      {/* Chart 4: Booking Schedule Timeline (Smooth Glowing Area / Spline Chart) */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={CHART_CARD_TRANSITION(3)}
        className="carbon-card carbon-card-interactive flex flex-col overflow-hidden rounded-xl p-5"
      >
        <span className="card-beam-line" style={{ animationDelay: '4.4s' }} aria-hidden="true" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-white">
              Booking Schedule Timeline
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Scheduled appointments parsed from Booking Slot dates vs unscheduled queue
            </p>
          </div>
          <span className="font-mono text-xs text-[#7DD3FC] tabular-nums">
            {timelineData.length} slot {timelineData.length === 1 ? 'bucket' : 'buckets'}
          </span>
        </div>

        {timelineData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-[#64748B]">
            No booking slot dates available
          </div>
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart
                data={timelineData}
                margin={{ top: 18, right: 20, left: -12, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="timelineAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00A3FF" stopOpacity={0.42} />
                    <stop offset="65%" stopColor="#FF1E42" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#050508" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#CBD5E1', fontSize: 11.5 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<GlassTooltip valueSuffix="appointments" />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#00A3FF"
                  strokeWidth={2.5}
                  animationDuration={1000}
                  fill="url(#timelineAreaGrad)"
                  dot={{
                    r: 4.5,
                    fill: '#090B10',
                    stroke: '#00A3FF',
                    strokeWidth: 2.5,
                  }}
                  activeDot={{
                    r: 6.5,
                    fill: '#FF1E42',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </motion.div>
    </section>
  );
}
