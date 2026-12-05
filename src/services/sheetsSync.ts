import {
  ConnectionConfig,
  ConnectorDiagnostics,
  LeadFormValues,
  LeadRow,
  SyncSource,
} from '../types/lead';
import {
  normalizeLocation,
  normalizePropertyType,
  normalizeStatus,
  parseBudgetToLakhs,
} from '../utils/normalizers';

export const DEFAULT_CONNECTION_CONFIG: ConnectionConfig = {
  sheetId: '16WEz2bS0cE-Y6kUbfOGMfPiGFwnHW5dKhxRzDlDkiCU',
  gid: '0',
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbxvGuBaF2ZTrVyFtJdB8bP7OF_8opNL0LWfbQip_uX8V1fsZDqhy_blbFVu1sHTdswC/exec',
  appsScriptSecret: 'EstateLedger_7fK9xP2mQ8vR5nL3cW6z',
  mode: 'auto',
};

const STORAGE_KEY = 'estateledger_connection_config_v1';
const JSONP_TIMEOUT_MS = 8000;

export function loadConnectionConfig(): ConnectionConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONNECTION_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ConnectionConfig>;
    return {
      sheetId: parsed.sheetId?.trim() || DEFAULT_CONNECTION_CONFIG.sheetId,
      gid: parsed.gid !== undefined && parsed.gid !== '' ? String(parsed.gid).trim() : DEFAULT_CONNECTION_CONFIG.gid,
      appsScriptUrl: parsed.appsScriptUrl?.trim() || DEFAULT_CONNECTION_CONFIG.appsScriptUrl,
      appsScriptSecret:
        parsed.appsScriptSecret?.trim() || DEFAULT_CONNECTION_CONFIG.appsScriptSecret,
      mode:
        parsed.mode === 'direct' || parsed.mode === 'apps-script' || parsed.mode === 'auto'
          ? parsed.mode
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_CONNECTION_CONFIG };
  }
}

export function saveConnectionConfig(config: ConnectionConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore localStorage quota/privacy errors gracefully
  }
}

export function getGoogleSheetEditUrl(config: ConnectionConfig): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.sheetId)}/edit#gid=${encodeURIComponent(config.gid || '0')}`;
}

function toLeadRow(
  rowNumber: number,
  cells: [string, string, string, string, string, string, string, string],
): LeadRow {
  const [name, contact, propertyType, location, budget, bookingStatus, bookingSlot, bookingEventId] =
    cells.map((v) => String(v ?? '').trim());

  return {
    rowNumber,
    name,
    contact,
    propertyType,
    location,
    budget,
    bookingStatus,
    bookingSlot,
    bookingEventId,
    normalizedStatus: normalizeStatus(bookingStatus),
    normalizedLocation: normalizeLocation(location),
    normalizedPropertyType: normalizePropertyType(propertyType),
    budgetLakhs: parseBudgetToLakhs(budget),
  };
}

interface GvizCell {
  v?: string | number | boolean | null;
  f?: string | null;
}

interface GvizRow {
  c?: Array<GvizCell | null>;
}

interface GvizResponse {
  status?: string;
  errors?: Array<{ detailed_message?: string; message?: string }>;
  table?: {
    cols?: Array<{ label?: string }>;
    rows?: GvizRow[];
  };
}

function extractGvizCell(cell: GvizCell | null | undefined): string {
  if (!cell) return '';
  if (cell.f !== undefined && cell.f !== null && String(cell.f).trim() !== '') {
    return String(cell.f);
  }
  if (cell.v !== undefined && cell.v !== null) {
    return String(cell.v);
  }
  return '';
}

/**
 * Connector A (Primary): Direct Google Sheets Visualization API (gviz/tq) JSONP.
 * Bypasses iframe CORS restrictions cleanly with an 8-second timeout and script cleanup.
 */
function fetchViaDirectGvizJsonp(config: ConnectionConfig): Promise<LeadRow[]> {
  return new Promise((resolve, reject) => {
    const callbackName = `__estateLedgerGviz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const win = window as unknown as Record<string, unknown>;
    let settled = false;
    let scriptEl: HTMLScriptElement | null = null;
    let timer: number | undefined;

    const cleanup = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      try {
        delete win[callbackName];
      } catch {
        win[callbackName] = undefined;
      }
    };

    win[callbackName] = (response: GvizResponse) => {
      if (settled) return;
      settled = true;
      cleanup();

      if (!response || response.status === 'error') {
        const msg =
          response?.errors?.[0]?.detailed_message ||
          response?.errors?.[0]?.message ||
          'Google Sheets returned an error (verify the sheet is shared as Viewer).';
        reject(new Error(msg));
        return;
      }

      const rawRows = response.table?.rows ?? [];
      const leads: LeadRow[] = [];

      rawRows.forEach((row, index) => {
        const cols = row?.c ?? [];
        const cells: [string, string, string, string, string, string, string, string] = [
          extractGvizCell(cols[0]),
          extractGvizCell(cols[1]),
          extractGvizCell(cols[2]),
          extractGvizCell(cols[3]),
          extractGvizCell(cols[4]),
          extractGvizCell(cols[5]),
          extractGvizCell(cols[6]),
          extractGvizCell(cols[7]),
        ];

        const hasAnyValue = cells.some((val) => val.trim() !== '');
        if (!hasAnyValue) return;

        // Exact 1-based sheet row number (Row 1 = Headers, so first data row is 2)
        leads.push(toLeadRow(index + 2, cells));
      });

      resolve(leads);
    };

    timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          'Direct Google Sheets JSONP timed out after 8s. Ensure the sheet is shared as "Anyone with the link → Viewer".',
        ),
      );
    }, JSONP_TIMEOUT_MS);

    const url =
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.sheetId)}/gviz/tq` +
      `?gid=${encodeURIComponent(config.gid || '0')}` +
      `&headers=1` +
      `&tqx=out:json;responseHandler:${callbackName}` +
      `&_=${Date.now()}`;

    scriptEl = document.createElement('script');
    scriptEl.src = url;
    scriptEl.async = true;
    scriptEl.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          'Direct Google Sheets script load failed (sheet may be private or network blocked).',
        ),
      );
    };

    document.head.appendChild(scriptEl);
  });
}

/**
 * Normalizes various Apps Script GET_CUSTOMERS payload shapes into LeadRow[].
 */
function parseAppsScriptPayload(payload: unknown): LeadRow[] {
  if (!payload) {
    throw new Error('Empty response received from Apps Script.');
  }

  const obj = payload as Record<string, unknown>;
  if (obj.success === false || obj.ok === false || obj.error) {
    throw new Error(String(obj.error || obj.message || 'Apps Script returned an error.'));
  }

  let list: unknown[] | null = null;
  if (Array.isArray(payload)) {
    list = payload;
  } else if (Array.isArray(obj.customers)) {
    list = obj.customers;
  } else if (Array.isArray(obj.data)) {
    list = obj.data;
  } else if (Array.isArray(obj.rows)) {
    list = obj.rows;
  } else if (Array.isArray(obj.leads)) {
    list = obj.leads;
  }

  if (!list) {
    throw new Error('Unexpected Apps Script response structure.');
  }

  const leads: LeadRow[] = [];

  list.forEach((item, index) => {
    if (Array.isArray(item)) {
      const cells: [string, string, string, string, string, string, string, string] = [
        String(item[0] ?? ''),
        String(item[1] ?? ''),
        String(item[2] ?? ''),
        String(item[3] ?? ''),
        String(item[4] ?? ''),
        String(item[5] ?? ''),
        String(item[6] ?? ''),
        String(item[7] ?? ''),
      ];
      if (!cells.some((c) => c.trim() !== '')) return;
      // Skip header row if returned inside raw 2D array
      if (index === 0 && cells[0].trim().toLowerCase() === 'name' && cells[1].trim().toLowerCase() === 'contact') {
        return;
      }
      leads.push(toLeadRow(index + 2, cells));
      return;
    }

    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const pick = (...keys: string[]) => {
        for (const k of keys) {
          if (rec[k] !== undefined && rec[k] !== null) return String(rec[k]);
        }
        // Fallback case-insensitive/trimmed key search
        const normalizedKeys = keys.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, ''));
        for (const [rk, rv] of Object.entries(rec)) {
          const nrk = rk.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (normalizedKeys.includes(nrk) && rv !== undefined && rv !== null) {
            return String(rv);
          }
        }
        return '';
      };

      const rawRowNum = Number(rec.row ?? rec.rowNumber ?? rec.rowIndex ?? index + 2);
      const rowNumber = Number.isFinite(rawRowNum) && rawRowNum >= 2 ? rawRowNum : index + 2;

      const cells: [string, string, string, string, string, string, string, string] = [
        pick('name', 'Name', 'customerName'),
        pick('contact', 'Contact', 'phone'),
        pick('propertyType', 'Property Type ', 'Property Type', 'property_type'),
        pick('location', 'Prop. Location', 'propLocation', 'Location'),
        pick('budget', 'Budget'),
        pick('bookingStatus', 'Booking Status', 'status'),
        pick('bookingSlot', 'Booking Slot', 'slot'),
        pick('bookingEventId', 'Booking Event ID', 'eventId'),
      ];

      if (!cells.some((c) => c.trim() !== '')) return;
      leads.push(toLeadRow(rowNumber, cells));
    }
  });

  return leads;
}

function fetchViaAppsScriptJsonp(config: ConnectionConfig): Promise<LeadRow[]> {
  return new Promise((resolve, reject) => {
    const callbackName = `__estateLedgerGas_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const win = window as unknown as Record<string, unknown>;
    let settled = false;
    let scriptEl: HTMLScriptElement | null = null;
    let timer: number | undefined;

    const cleanup = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      try {
        delete win[callbackName];
      } catch {
        win[callbackName] = undefined;
      }
    };

    win[callbackName] = (payload: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        resolve(parseAppsScriptPayload(payload));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to parse Apps Script JSONP data.'));
      }
    };

    timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Apps Script JSONP fallback timed out after 8s.'));
    }, JSONP_TIMEOUT_MS);

    const sep = config.appsScriptUrl.includes('?') ? '&' : '?';
    const url =
      `${config.appsScriptUrl}${sep}action=GET_CUSTOMERS` +
      `&secret=${encodeURIComponent(config.appsScriptSecret)}` +
      `&callback=${callbackName}` +
      `&_=${Date.now()}`;

    scriptEl = document.createElement('script');
    scriptEl.src = url;
    scriptEl.async = true;
    scriptEl.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Apps Script JSONP script load failed.'));
    };

    document.head.appendChild(scriptEl);
  });
}

/**
 * Connector B (Fallback): Apps Script Web App GET via fetch (redirect: follow),
 * automatically falling back to JSONP if CORS blocks the fetch call.
 */
async function fetchViaAppsScript(config: ConnectionConfig): Promise<LeadRow[]> {
  if (!config.appsScriptUrl) {
    throw new Error('Apps Script Web App URL is not configured.');
  }

  const sep = config.appsScriptUrl.includes('?') ? '&' : '?';
  const url =
    `${config.appsScriptUrl}${sep}action=GET_CUSTOMERS` +
    `&secret=${encodeURIComponent(config.appsScriptSecret)}` +
    `&_=${Date.now()}`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), JSONP_TIMEOUT_MS);
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Apps Script HTTP ${response.status}`);
    }

    const text = await response.text();
    const parsed = JSON.parse(text);
    return parseAppsScriptPayload(parsed);
  } catch (fetchErr) {
    // Fallback to JSONP if fetch was blocked by CORS or redirect policy
    try {
      return await fetchViaAppsScriptJsonp(config);
    } catch (jsonpErr) {
      const fetchMsg = fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
      const jsonpMsg = jsonpErr instanceof Error ? jsonpErr.message : String(jsonpErr);
      throw new Error(`Fetch failed (${fetchMsg}); JSONP fallback failed (${jsonpMsg})`);
    }
  }
}

export interface LiveSyncResult {
  leads: LeadRow[];
  source: SyncSource;
  syncedAt: Date;
}

/**
 * Dual Live Sync Engine: executes Connector A / B according to mode.
 * Strict Real-Data Policy: never returns mock/dummy rows on failure.
 */
export async function syncLiveLeads(config: ConnectionConfig): Promise<LiveSyncResult> {
  let directError: string | undefined;
  let appsScriptError: string | undefined;

  if (config.mode === 'direct' || config.mode === 'auto') {
    try {
      const leads = await fetchViaDirectGvizJsonp(config);
      return { leads, source: 'direct', syncedAt: new Date() };
    } catch (err) {
      directError = err instanceof Error ? err.message : String(err);
      if (config.mode === 'direct') {
        const diag: ConnectorDiagnostics = {
          directError,
          summary: `Direct Sheet sync failed: ${directError}`,
          timestamp: Date.now(),
        };
        throw diag;
      }
    }
  }

  if (config.mode === 'apps-script' || config.mode === 'auto') {
    try {
      const leads = await fetchViaAppsScript(config);
      return { leads, source: 'apps-script', syncedAt: new Date() };
    } catch (err) {
      appsScriptError = err instanceof Error ? err.message : String(err);
    }
  }

  const diag: ConnectorDiagnostics = {
    directError,
    appsScriptError,
    summary:
      config.mode === 'auto'
        ? 'Both Direct Google Sheet and Apps Script connectors failed to reach live data.'
        : `Apps Script sync failed: ${appsScriptError}`,
    timestamp: Date.now(),
  };

  throw diag;
}

/**
 * Write helper for ADD_CUSTOMER, UPDATE_CUSTOMER, and DELETE_CUSTOMER via Apps Script.
 * Uses text/plain;charset=utf-8 to prevent CORS preflight OPTIONS requests.
 */
async function postAppsScriptAction(
  config: ConnectionConfig,
  payload: Record<string, unknown>,
): Promise<void> {
  if (!config.appsScriptUrl) {
    throw new Error('Apps Script Web App URL is required for write actions.');
  }

  const body = JSON.stringify({
    secret: config.appsScriptSecret,
    ...payload,
  });

  try {
    const res = await fetch(config.appsScriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body,
    });

    const text = await res.text();
    if (text) {
      try {
        const json = JSON.parse(text) as Record<string, unknown>;
        if (json.success === false || json.ok === false || json.error) {
          throw new Error(String(json.error || json.message || 'Apps Script rejected the write request.'));
        }
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.message.includes('Apps Script')) {
          throw parseErr;
        }
        // If Apps Script returned plain text or non-JSON OK status, check HTTP status
        if (!res.ok) {
          throw new Error(`Write request failed with HTTP ${res.status}`);
        }
      }
    } else if (!res.ok) {
      throw new Error(`Write request failed with HTTP ${res.status}`);
    }
  } catch (err) {
    // Handle sandboxed iframe CORS opaque redirect after Apps Script POST
    if (err instanceof TypeError) {
      await fetch(config.appsScriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body,
      });
      // Give Apps Script a brief moment to commit the row before re-syncing
      await new Promise((r) => window.setTimeout(r, 900));
      return;
    }
    throw err;
  }
}

export async function addCustomerLead(
  config: ConnectionConfig,
  customer: LeadFormValues,
): Promise<void> {
  await postAppsScriptAction(config, {
    action: 'ADD_CUSTOMER',
    customer,
  });
}

export async function updateCustomerLead(
  config: ConnectionConfig,
  row: number,
  customer: LeadFormValues,
): Promise<void> {
  await postAppsScriptAction(config, {
    action: 'UPDATE_CUSTOMER',
    row,
    customer,
  });
}

export async function deleteCustomerLead(
  config: ConnectionConfig,
  row: number,
): Promise<void> {
  await postAppsScriptAction(config, {
    action: 'DELETE_CUSTOMER',
    row,
  });
}
