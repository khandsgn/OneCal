export type CalendarSourceType = 'local' | 'caldav' | 'google' | 'ics';
export type ViewMode = 'year' | 'month' | 'week' | 'day' | 'agenda';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface CalendarAccount {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  source: CalendarSourceType;
  readOnly?: boolean;
  remoteUrl?: string;
  remoteId?: string;
}

export interface CalendarEvent {
  id: string;
  uid?: string;
  calendarId: string;
  type: 'event' | 'reminder';
  title: string;
  start: string; // ISO string or YYYY-MM-DD for all-day
  end: string;   // ISO string or YYYY-MM-DD for all-day
  allDay: boolean;
  location?: string;
  description?: string;
  url?: string;
  sticker?: string;
  colorOverride?: string;
  recurrence: RecurrenceRule;
  alertMinutes: number | null;
  isDDay?: boolean;
  completed?: boolean;
  updatedAt: string;
  deleted?: boolean;
  etag?: string;
  remoteHref?: string;
  remoteId?: string;
  syncDirty?: boolean;
}

export interface CalDavConfig {
  enabled: boolean;
  provider: 'google' | 'icloud' | 'nextcloud' | 'fastmail' | 'custom';
  serverUrl: string;
  username: string;
  password: string;
  calendarHomeUrl?: string;
  selectedCalendarUrl?: string;
}

export interface GoogleConfig {
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiry?: number;
  selectedCalendarId?: string;
  userEmail?: string;
}

export interface IcsFeedConfig {
  id: string;
  name: string;
  url: string;
  color: string;
  calendarId: string;
  lastSynced?: string;
}

export interface AppSettings {
  theme: 'system' | 'light' | 'dark';
  weekStart: 0 | 1;
  timeFormat: '12h' | '24h';
  defaultView: ViewMode;
  showWeekNumbers: boolean;
  showStickers: boolean;
  highlightShortEvents?: boolean;
  notificationsEnabled: boolean;
  autoSyncIntervalMinutes: number;
  accentColor: string;
  sidebarCollapsed: boolean;
}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'error' | 'offline';
  lastSyncedAt: string | null;
  message: string;
  syncedCount?: number;
}

export interface AppData {
  calendars: CalendarAccount[];
  events: CalendarEvent[];
  settings: AppSettings;
  caldav: CalDavConfig;
  google: GoogleConfig;
  icsFeeds: IcsFeedConfig[];
  syncStatus: SyncStatus;
}

export interface SamsungCalAPI {
  getData: () => Promise<AppData>;
  saveEvent: (ev: CalendarEvent) => Promise<AppData>;
  deleteEvent: (id: string) => Promise<AppData>;
  saveCalendar: (cal: CalendarAccount) => Promise<AppData>;
  deleteCalendar: (id: string) => Promise<AppData>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppData>;
  saveCalDav: (config: CalDavConfig) => Promise<AppData>;
  testCalDav: (config: CalDavConfig) => Promise<{
    ok: boolean;
    message: string;
    calendars?: Array<{ url: string; name: string }>;
  }>;
  connectGoogle: (clientId: string, clientSecret: string) => Promise<AppData>;
  disconnectGoogle: () => Promise<AppData>;
  saveIcsFeeds: (feeds: IcsFeedConfig[]) => Promise<AppData>;
  syncNow: () => Promise<AppData>;
  importIcs: () => Promise<{ data: AppData; imported: number }>;
  exportIcs: () => Promise<{ ok: boolean; path?: string }>;
  onDataUpdated: (cb: (data: AppData) => void) => () => void;
  onQuickCreate: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    samsungCal?: SamsungCalAPI;
  }
}

export const ONE_UI_COLORS = [
  '#0381FE', // Samsung Blue
  '#22C55E', // Emerald
  '#F97316', // Coral Orange
  '#E53935', // Signature Red
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#06B6D4', // Teal
  '#EAB308', // Amber
  '#64748B', // Slate
];

export const STICKER_CATEGORIES: Record<string, string[]> = {
  Popular: ['🎂', '🎉', '❤️', '⭐', '🔥', '✅', '📌', '📱', '💼', '✈️', '🏋️', '☕'],
  Life: ['🏠', '🛒', '🍽️', '🎬', '🎵', '🎮', '📚', '🎓', '💊', '🩺', '🧹', '🚗'],
  Work: ['💻', '📊', '📝', '📞', '🤝', '⏰', '💡', '🚀', '📧', '🗂️', '🏆', '💰'],
  Fun: ['🌴', '🏖️', '⛰️', '🎁', '🥂', '🍕', '⚽', '🎨', '📸', '🌙', '☀️', '🌈'],
};
