export type NormalizedStatus = 'Qualified' | 'Pending' | 'Not Qualified' | 'Blank';

export type StatusFilter = 'All' | NormalizedStatus;

export type ConnectionMode = 'auto' | 'direct' | 'apps-script';

export type SyncSource = 'direct' | 'apps-script' | null;

export interface LeadRow {
  rowNumber: number;
  name: string;
  contact: string;
  propertyType: string;
  location: string;
  budget: string;
  bookingStatus: string;
  bookingSlot: string;
  bookingEventId: string;
  // Derived normalized analytics fields (original raw values above are preserved verbatim)
  normalizedStatus: NormalizedStatus;
  normalizedLocation: string;
  normalizedPropertyType: string;
  budgetLakhs: number | null;
}

export interface LeadFormValues {
  name: string;
  contact: string;
  propertyType: string;
  location: string;
  budget: string;
  bookingStatus: string;
  bookingSlot: string;
}

export interface ConnectionConfig {
  sheetId: string;
  gid: string;
  appsScriptUrl: string;
  appsScriptSecret: string;
  mode: ConnectionMode;
}

export interface ConnectorDiagnostics {
  directError?: string;
  appsScriptError?: string;
  summary: string;
  timestamp: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
