import { AppData, CalDavConfig, CalendarAccount, CalendarEvent, IcsFeedConfig, SamsungCalAPI } from '../types';

const LS_KEY = 'samsung-calendar-desktop-fallback-v1';

function createFallbackData(): AppData {
  const now = new Date();
  const iso = (offsetDays: number, h: number, m: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetDays);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const dateOnly = (offsetDays: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetDays);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  return {
    calendars: [
      { id: 'my-calendar', name: 'My calendar', color: '#0381FE', visible: true, source: 'local' },
      { id: 'personal', name: 'Personal', color: '#22C55E', visible: true, source: 'local' },
      { id: 'work', name: 'Work & Study', color: '#F97316', visible: true, source: 'local' },
      { id: 'reminders', name: 'Reminders', color: '#8B5CF6', visible: true, source: 'local' },
      { id: 'birthdays', name: 'Birthdays & D-Day', color: '#EC4899', visible: true, source: 'local' },
    ],
    events: [
      {
        id: 'sample-1',
        calendarId: 'my-calendar',
        type: 'event',
        title: 'Welcome to Samsung Calendar Desktop',
        start: iso(0, 10, 0),
        end: iso(0, 11, 0),
        allDay: false,
        sticker: '📱',
        recurrence: 'none',
        alertMinutes: 10,
        updatedAt: now.toISOString(),
      },
      {
        id: 'sample-2',
        calendarId: 'birthdays',
        type: 'event',
        title: 'New Year Countdown',
        start: dateOnly(6),
        end: dateOnly(6),
        allDay: true,
        sticker: '🎉',
        isDDay: true,
        recurrence: 'yearly',
        alertMinutes: null,
        updatedAt: now.toISOString(),
      },
    ],
    settings: {
      theme: 'system',
      weekStart: 1,
      timeFormat: '24h',
      defaultView: 'month',
      showWeekNumbers: false,
      showStickers: true,
      notificationsEnabled: true,
      autoSyncIntervalMinutes: 5,
      accentColor: '#0381FE',
      sidebarCollapsed: false,
    },
    caldav: {
      enabled: false,
      provider: 'google',
      serverUrl: 'https://apidata.googleusercontent.com/caldav/v2/',
      username: '',
      password: '',
    },
    google: {
      enabled: false,
      clientId: '',
      clientSecret: '',
    },
    icsFeeds: [],
    syncStatus: {
      state: 'idle',
      lastSyncedAt: null,
      message: 'Local preview mode',
    },
  };
}

function readLS(): AppData {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as AppData;
  } catch {
    // ignore
  }
  const fresh = createFallbackData();
  localStorage.setItem(LS_KEY, JSON.stringify(fresh));
  return fresh;
}

function writeLS(data: AppData): AppData {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
  return data;
}

const fallbackApi: SamsungCalAPI = {
  getData: async () => readLS(),
  saveEvent: async (ev: CalendarEvent) => {
    const data = readLS();
    const idx = data.events.findIndex((x) => x.id === ev.id);
    if (idx >= 0) data.events[idx] = ev;
    else data.events.push(ev);
    return writeLS(data);
  },
  deleteEvent: async (id: string) => {
    const data = readLS();
    data.events = data.events.filter((x) => x.id !== id);
    return writeLS(data);
  },
  saveCalendar: async (cal: CalendarAccount) => {
    const data = readLS();
    const idx = data.calendars.findIndex((c) => c.id === cal.id);
    if (idx >= 0) data.calendars[idx] = cal;
    else data.calendars.push(cal);
    return writeLS(data);
  },
  deleteCalendar: async (id: string) => {
    const data = readLS();
    data.calendars = data.calendars.filter((c) => c.id !== id);
    data.events = data.events.filter((e) => e.calendarId !== id);
    return writeLS(data);
  },
  updateSettings: async (partial) => {
    const data = readLS();
    data.settings = { ...data.settings, ...partial };
    return writeLS(data);
  },
  saveCalDav: async (config: CalDavConfig) => {
    const data = readLS();
    data.caldav = config;
    return writeLS(data);
  },
  testCalDav: async () => ({
    ok: false,
    message: 'Run inside the Electron desktop app to test live CalDAV sync.',
  }),
  connectGoogle: async () => readLS(),
  disconnectGoogle: async () => readLS(),
  saveIcsFeeds: async (feeds: IcsFeedConfig[]) => {
    const data = readLS();
    data.icsFeeds = feeds;
    return writeLS(data);
  },
  syncNow: async () => readLS(),
  importIcs: async () => ({ data: readLS(), imported: 0 }),
  exportIcs: async () => ({ ok: false }),
  onDataUpdated: () => () => {},
  onQuickCreate: () => () => {},
};

export const api: SamsungCalAPI = window.samsungCal ?? fallbackApi;
