export type CalendarSourceType = 'local' | 'caldav' | 'google' | 'ics';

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

export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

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
  alertMinutes: number | null; // null = none, 0 = at time, 10, 30, 60, 1440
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
  weekStart: 0 | 1; // 0 = Sunday, 1 = Monday
  timeFormat: '12h' | '24h';
  defaultView: 'year' | 'month' | 'week' | 'day' | 'agenda';
  showWeekNumbers: boolean;
  showStickers: boolean;
  notificationsEnabled: boolean;
  autoSyncIntervalMinutes: number; // 0 = manual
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
