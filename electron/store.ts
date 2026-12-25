import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { AppData } from './types';

function formatLocalDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatLocalIso(offsetDays = 0, hour = 10, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createDefaultData(): AppData {
  const now = new Date().toISOString();
  return {
    calendars: [
      {
        id: 'my-calendar',
        name: 'My calendar',
        color: '#0381FE',
        visible: true,
        source: 'local',
      },
      {
        id: 'personal',
        name: 'Personal',
        color: '#22C55E',
        visible: true,
        source: 'local',
      },
      {
        id: 'work',
        name: 'Work & Study',
        color: '#F97316',
        visible: true,
        source: 'local',
      },
      {
        id: 'reminders',
        name: 'Reminders',
        color: '#8B5CF6',
        visible: true,
        source: 'local',
      },
      {
        id: 'birthdays',
        name: 'Birthdays & D-Day',
        color: '#EC4899',
        visible: true,
        source: 'local',
      },
    ],
    events: [
      {
        id: 'sample-1',
        uid: 'sample-1@samsung-calendar-desktop',
        calendarId: 'my-calendar',
        type: 'event',
        title: 'Sync phone with Samsung Calendar Desktop',
        start: formatLocalIso(0, 10, 0),
        end: formatLocalIso(0, 11, 0),
        allDay: false,
        sticker: '📱',
        description:
          'Open Settings → Device Sync to link Google Calendar or CalDAV so your phone and laptop stay synced automatically.',
        recurrence: 'none',
        alertMinutes: 10,
        updatedAt: now,
      },
      {
        id: 'sample-2',
        uid: 'sample-2@samsung-calendar-desktop',
        calendarId: 'reminders',
        type: 'reminder',
        title: 'Turn on Google Calendar sync on phone',
        start: formatLocalIso(0, 18, 0),
        end: formatLocalIso(0, 18, 30),
        allDay: false,
        sticker: '✅',
        recurrence: 'none',
        alertMinutes: 30,
        completed: false,
        updatedAt: now,
      },
      {
        id: 'sample-3',
        uid: 'sample-3@samsung-calendar-desktop',
        calendarId: 'birthdays',
        type: 'event',
        title: 'New Year Countdown',
        start: formatLocalDate(6),
        end: formatLocalDate(6),
        allDay: true,
        sticker: '🎉',
        isDDay: true,
        recurrence: 'yearly',
        alertMinutes: null,
        updatedAt: now,
      },
      {
        id: 'sample-4',
        uid: 'sample-4@samsung-calendar-desktop',
        calendarId: 'work',
        type: 'event',
        title: 'Weekly planning',
        start: formatLocalIso(2, 9, 30),
        end: formatLocalIso(2, 10, 30),
        allDay: false,
        sticker: '💼',
        location: 'Home Office',
        recurrence: 'weekly',
        alertMinutes: 10,
        updatedAt: now,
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
      message: 'Local mode — connect a device sync account in Settings',
    },
  };
}

export class CalendarStore {
  private filePath: string;
  private data: AppData;

  constructor() {
    const userData = app.getPath('userData');
    this.filePath = path.join(userData, 'samsung-calendar-data.json');
    this.data = this.load();
  }

  private load(): AppData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<AppData>;
        const defaults = createDefaultData();
        return {
          ...defaults,
          ...parsed,
          settings: { ...defaults.settings, ...(parsed.settings || {}) },
          caldav: { ...defaults.caldav, ...(parsed.caldav || {}) },
          google: { ...defaults.google, ...(parsed.google || {}) },
          syncStatus: { ...defaults.syncStatus, ...(parsed.syncStatus || {}) },
          calendars:
            Array.isArray(parsed.calendars) && parsed.calendars.length > 0
              ? parsed.calendars
              : defaults.calendars,
          events: Array.isArray(parsed.events) ? parsed.events : defaults.events,
          icsFeeds: Array.isArray(parsed.icsFeeds) ? parsed.icsFeeds : [],
        };
      }
    } catch (err) {
      console.error('Failed to load calendar store:', err);
    }
    const fresh = createDefaultData();
    this.save(fresh);
    return fresh;
  }

  public getData(): AppData {
    return this.data;
  }

  public save(next: AppData): AppData {
    this.data = next;
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error('Failed to save calendar store:', err);
    }
    return this.data;
  }

  public update(mutator: (data: AppData) => void): AppData {
    mutator(this.data);
    return this.save(this.data);
  }
}
