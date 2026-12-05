import { LeadRow, NormalizedStatus } from '../types/lead';

/**
 * Normalizes raw spreadsheet status text into one of 4 canonical states.
 */
export function normalizeStatus(raw: string): NormalizedStatus {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return 'Blank';
  if (
    cleaned === 'not qualified' ||
    cleaned === 'not-qualified' ||
    cleaned === 'unqualified' ||
    cleaned === 'disqualified' ||
    cleaned === 'rejected'
  ) {
    return 'Not Qualified';
  }
  if (cleaned === 'qualified' || cleaned === 'confirmed' || cleaned === 'booked') {
    return 'Qualified';
  }
  if (cleaned === 'pending' || cleaned === 'follow up' || cleaned === 'in progress') {
    return 'Pending';
  }
  return 'Pending';
}

/**
 * Converts free-text Indian currency budgets into numeric INR Lakhs.
 * Supports:
 * - Ranges: "₹8-20 lakh" -> 14, "1.2 - 1.8 cr" -> 150, "80L - 1.2 Cr" -> 100
 * - Typos: "1 core", "1 cr", "1.5 crore" -> 100, 100, 150
 * - Lakhs: "50 Lakh", "50 lakh", "50lakh", "50 L" -> 50
 * - Thousands / raw INR values: "800k" -> 8, "5000000" -> 50
 */
export function parseBudgetToLakhs(raw: string): number | null {
  if (!raw || !raw.trim()) return null;

  const cleaned = raw
    .toLowerCase()
    .replace(/[₹,$]/g, '')
    .replace(/rs\.?/g, '')
    .replace(/inr/g, '')
    .replace(/,/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\bto\b/g, '-')
    .trim();

  if (!cleaned) return null;

  const detectMultiplier = (segment: string): number | null => {
    if (/(crores?|cores?|crs?\b)/i.test(segment)) return 100;
    if (/(lakhs?|lacs?|\bl\b)/i.test(segment)) return 1;
    if (/(thousands?|\bk\b)/i.test(segment)) return 0.01;
    // Handle compact suffixes directly attached to digits like "50lakh", "1.5cr", "80l"
    if (/\d\s*(crores?|cores?|cr)/i.test(segment)) return 100;
    if (/\d\s*(lakhs?|lacs?|l)\b/i.test(segment)) return 1;
    if (/\d\s*k\b/i.test(segment)) return 0.01;
    return null;
  };

  const extractNumber = (segment: string): number | null => {
    const match = segment.match(/\d+(?:\.\d+)?/);
    if (!match) return null;
    const n = parseFloat(match[0]);
    return Number.isFinite(n) ? n : null;
  };

  // Range format: e.g. "8-20 lakh" or "80l - 1.2 cr"
  if (cleaned.includes('-')) {
    const parts = cleaned.split('-').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const leftNum = extractNumber(parts[0]);
      const rightNum = extractNumber(parts[1]);
      if (leftNum !== null && rightNum !== null) {
        const rightMult = detectMultiplier(parts[1]) ?? detectMultiplier(cleaned);
        const leftMult = detectMultiplier(parts[0]) ?? rightMult;

        const convert = (num: number, mult: number | null) => {
          if (mult !== null) return num * mult;
          if (num >= 100000) return num / 100000;
          return num;
        };

        const low = convert(leftNum, leftMult);
        const high = convert(rightNum, rightMult);
        return (low + high) / 2;
      }
    }
  }

  const singleNum = extractNumber(cleaned);
  if (singleNum === null) return null;

  const mult = detectMultiplier(cleaned);
  if (mult !== null) {
    return singleNum * mult;
  }

  // Raw INR integer (e.g., 5000000 -> 50 Lakhs)
  if (singleNum >= 100000) {
    return singleNum / 100000;
  }

  // Assume lakhs if modest standalone figure like "50"
  return singleNum;
}

/**
 * Formats a Lakh sum cleanly: >= 100 Lakhs -> "₹X.XX Cr", else "₹XX.X L".
 */
export function formatPipelineValue(totalLakhs: number): string {
  if (!Number.isFinite(totalLakhs) || totalLakhs <= 0) return '₹0 L';
  if (totalLakhs >= 100) {
    return `₹${(totalLakhs / 100).toFixed(2)} Cr`;
  }
  const decimals = Number.isInteger(totalLakhs) ? 0 : 1;
  return `₹${totalLakhs.toFixed(decimals)} L`;
}

/**
 * Title-cases words cleanly while preserving comma spacing for chart grouping.
 */
function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (word === '/' || word === '&' || word === '-') return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function normalizeLocation(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return 'Unspecified';
  return toTitleCase(cleaned);
}

export function normalizePropertyType(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return 'Unspecified';
  if (cleaned.includes('apartment') || cleaned.includes('flat')) {
    return 'Apartment / Flat';
  }
  if (cleaned.includes('plot') || cleaned.includes('land')) {
    return 'Plot';
  }
  if (cleaned.includes('villa') || cleaned.includes('bungalow')) {
    return 'Villa';
  }
  if (cleaned.includes('commercial') || cleaned.includes('office') || cleaned.includes('shop')) {
    return 'Commercial';
  }
  if (cleaned.includes('penthouse')) {
    return 'Penthouse';
  }
  return toTitleCase(raw);
}

export function getBudgetTier(lakhs: number | null): 'Under ₹25L' | '₹25L – ₹75L' | '₹75L+' | 'Unspecified' {
  if (lakhs === null) return 'Unspecified';
  if (lakhs < 25) return 'Under ₹25L';
  if (lakhs <= 75) return '₹25L – ₹75L';
  return '₹75L+';
}

export interface TimelinePoint {
  key: string;
  label: string;
  count: number;
  qualifiedCount: number;
  sortOrder: number;
  isPendingBucket: boolean;
}

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Parses Booking Slot strings like "8 December 2026,11:00 AM", "9 december 2026 ,12:00 AM",
 * ISO dates, or "Pending" into chronological timeline buckets.
 */
export function buildBookingTimeline(leads: LeadRow[]): TimelinePoint[] {
  const buckets = new Map<string, TimelinePoint>();

  for (const lead of leads) {
    const raw = (lead.bookingSlot || '').trim();
    const isQualified = lead.normalizedStatus === 'Qualified';

    let parsedDate: Date | null = null;

    if (raw && raw.toLowerCase() !== 'pending' && raw.toLowerCase() !== 'tbd') {
      // Pattern 1: "8 December 2026" or "9 dec 2026"
      const dmyMatch = raw.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
      if (dmyMatch) {
        const day = parseInt(dmyMatch[1], 10);
        const monthIdx = MONTHS[dmyMatch[2].toLowerCase()];
        const year = parseInt(dmyMatch[3], 10);
        if (monthIdx !== undefined && day >= 1 && day <= 31) {
          parsedDate = new Date(year, monthIdx, day);
        }
      }

      // Pattern 2: "December 8, 2026"
      if (!parsedDate) {
        const mdyMatch = raw.match(/([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{4})/);
        if (mdyMatch) {
          const monthIdx = MONTHS[mdyMatch[1].toLowerCase()];
          const day = parseInt(mdyMatch[2], 10);
          const year = parseInt(mdyMatch[3], 10);
          if (monthIdx !== undefined && day >= 1 && day <= 31) {
            parsedDate = new Date(year, monthIdx, day);
          }
        }
      }

      // Pattern 3: ISO or slash date YYYY-MM-DD / DD/MM/YYYY
      if (!parsedDate) {
        const isoMatch = raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (isoMatch) {
          parsedDate = new Date(
            parseInt(isoMatch[1], 10),
            parseInt(isoMatch[2], 10) - 1,
            parseInt(isoMatch[3], 10),
          );
        }
      }
    }

    if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
      const y = parsedDate.getFullYear();
      const m = parsedDate.getMonth();
      const d = parsedDate.getDate();
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const label = `${d} ${SHORT_MONTHS[m]} ${y}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count += 1;
        if (isQualified) existing.qualifiedCount += 1;
      } else {
        buckets.set(key, {
          key,
          label,
          count: 1,
          qualifiedCount: isQualified ? 1 : 0,
          sortOrder: parsedDate.getTime(),
          isPendingBucket: false,
        });
      }
    } else {
      const key = 'pending-unscheduled';
      const existing = buckets.get(key);
      if (existing) {
        existing.count += 1;
        if (isQualified) existing.qualifiedCount += 1;
      } else {
        buckets.set(key, {
          key,
          label: 'Pending / Unscheduled',
          count: 1,
          qualifiedCount: isQualified ? 1 : 0,
          sortOrder: Number.MAX_SAFE_INTEGER,
          isPendingBucket: true,
        });
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Formats an Indian or international phone number cleanly for monospace display.
 */
export function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw.trim() || '—';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `+${digits}`;
}

export function getWhatsAppUrl(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export function getTelHref(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return `tel:+${digits.length === 10 ? `91${digits}` : digits}`;
}

export function exportLeadsToCsv(leads: LeadRow[], filename = 'estateledger-leads.csv'): void {
  const headers = [
    'Row #',
    'Name',
    'Contact',
    'Property Type',
    'Prop. Location',
    'Budget',
    'Booking Status',
    'Booking Slot',
    'Booking Event ID',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = leads.map((lead) =>
    [
      lead.rowNumber,
      lead.name || 'Unnamed Lead',
      lead.contact,
      lead.propertyType,
      lead.location,
      lead.budget,
      lead.bookingStatus,
      lead.bookingSlot,
      lead.bookingEventId,
    ]
      .map(escapeCell)
      .join(','),
  );

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
