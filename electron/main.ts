import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  nativeTheme,
  Notification,
  Tray,
  Menu,
  nativeImage,
  shell,
} from 'electron';
import path from 'path';
import fs from 'fs';
import { CalendarStore } from './store';
import { AppData, CalDavConfig, CalendarAccount, CalendarEvent, IcsFeedConfig } from './types';
import { exportEventsToIcs, parseIcsEvents } from './ics';
import { runFullSync, startGoogleOAuth, testCalDavConnection } from './sync';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: CalendarStore;
let isQuitting = false;
let autoSyncTimer: NodeJS.Timeout | null = null;
let notificationTimer: NodeJS.Timeout | null = null;
const notifiedEventIds = new Set<string>();

function createTrayIcon() {
  // Simple crisp blue calendar SVG icon encoded for Windows tray
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <rect x="2" y="4" width="28" height="26" rx="7" fill="#0381FE"/>
    <rect x="2" y="4" width="28" height="8" rx="4" fill="#026AD4"/>
    <text x="16" y="24" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700">${new Date().getDate()}</text>
  </svg>`;
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  );
}

function getEffectiveDark(): boolean {
  const theme = store?.getData().settings.theme || 'system';
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return nativeTheme.shouldUseDarkColors;
}

function updateWindowOverlay() {
  if (!mainWindow || process.platform !== 'win32') return;
  const dark = getEffectiveDark();
  mainWindow.setTitleBarOverlay({
    color: dark ? '#09090C' : '#EAECEF',
    symbolColor: dark ? '#F5F5F7' : '#111114',
    height: 32,
  });
}

function createWindow() {
  const dark = getEffectiveDark();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 620,
    backgroundColor: dark ? '#09090C' : '#EAECEF',
    title: 'OneCal',
    icon: createTrayIcon(),
    titleBarStyle: process.platform === 'win32' ? 'hidden' : 'default',
    titleBarOverlay:
      process.platform === 'win32'
        ? {
            color: dark ? '#09090C' : '#EAECEF',
            symbolColor: dark ? '#F5F5F7' : '#111114',
            height: 32,
          }
        : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const isDev = process.argv.includes('--dev');
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && tray) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupTray() {
  try {
    tray = new Tray(createTrayIcon());
    tray.setToolTip('OneCal');
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open OneCal',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        },
      },
      {
        label: 'New Event',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
          mainWindow?.webContents.send('calendar:quick-create');
        },
      },
      {
        label: 'Sync Now',
        click: () => {
          void triggerSync();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      mainWindow?.show();
      mainWindow?.focus();
    });
  } catch (err) {
    console.warn('Tray unavailable:', err);
  }
}

async function triggerSync(): Promise<AppData> {
  const current = store.getData();
  current.syncStatus = {
    ...current.syncStatus,
    state: 'syncing',
    message: 'Syncing with your device...',
  };
  mainWindow?.webContents.send('calendar:data-updated', current);

  const status = await runFullSync(current);
  current.syncStatus = status;
  store.save(current);
  mainWindow?.webContents.send('calendar:data-updated', current);
  return current;
}

function restartAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
  const minutes = store.getData().settings.autoSyncIntervalMinutes;
  if (minutes && minutes > 0) {
    autoSyncTimer = setInterval(() => {
      void triggerSync();
    }, minutes * 60 * 1000);
  }
}

function startNotificationChecker() {
  if (notificationTimer) clearInterval(notificationTimer);
  notificationTimer = setInterval(() => {
    const data = store.getData();
    if (!data.settings.notificationsEnabled || !Notification.isSupported()) return;

    const now = Date.now();
    for (const ev of data.events) {
      if (ev.deleted || ev.allDay || ev.completed) continue;
      if (ev.alertMinutes === null || ev.alertMinutes === undefined) continue;
      const startMs = new Date(ev.start).getTime();
      if (Number.isNaN(startMs)) continue;
      const triggerMs = startMs - ev.alertMinutes * 60 * 1000;
      const notifyKey = `${ev.id}:${ev.start}:${ev.alertMinutes}`;

      if (!notifiedEventIds.has(notifyKey) && now >= triggerMs && now - triggerMs < 60_000) {
        notifiedEventIds.add(notifyKey);
        const body =
          ev.alertMinutes === 0
            ? 'Starting now'
            : `Starts in ${ev.alertMinutes} minute${ev.alertMinutes === 1 ? '' : 's'}`;
        const n = new Notification({
          title: `${ev.sticker ? `${ev.sticker} ` : ''}${ev.title}`,
          body: ev.location ? `${body} • ${ev.location}` : body,
        });
        n.on('click', () => {
          mainWindow?.show();
          mainWindow?.focus();
        });
        n.show();
      }
    }
  }, 20_000);
}

function registerIpc() {
  ipcMain.handle('calendar:get-data', () => store.getData());

  ipcMain.handle('calendar:save-event', (_e, ev: CalendarEvent) => {
    const updated = store.update((data) => {
      const cal = data.calendars.find((c) => c.id === ev.calendarId);
      const isSyncedCal = cal?.source === 'caldav' || cal?.source === 'google';
      const nextEv: CalendarEvent = {
        ...ev,
        updatedAt: new Date().toISOString(),
        syncDirty: isSyncedCal ? true : ev.syncDirty,
      };
      const idx = data.events.findIndex((x) => x.id === nextEv.id);
      if (idx >= 0) {
        data.events[idx] = nextEv;
      } else {
        data.events.push(nextEv);
      }
    });
    const cal = updated.calendars.find((c) => c.id === ev.calendarId);
    if (cal?.source === 'caldav' || cal?.source === 'google') {
      void triggerSync();
    }
    return updated;
  });

  ipcMain.handle('calendar:delete-event', (_e, id: string) => {
    let shouldSync = false;
    const updated = store.update((data) => {
      const ev = data.events.find((x) => x.id === id);
      if (!ev) return;
      const cal = data.calendars.find((c) => c.id === ev.calendarId);
      if (cal && (cal.source === 'caldav' || cal.source === 'google')) {
        ev.deleted = true;
        ev.syncDirty = true;
        ev.updatedAt = new Date().toISOString();
        shouldSync = true;
      } else {
        data.events = data.events.filter((x) => x.id !== id);
      }
    });
    if (shouldSync) {
      void triggerSync();
    }
    return updated;
  });

  ipcMain.handle('calendar:save-calendar', (_e, cal: CalendarAccount) => {
    return store.update((data) => {
      const idx = data.calendars.findIndex((c) => c.id === cal.id);
      if (idx >= 0) data.calendars[idx] = cal;
      else data.calendars.push(cal);
    });
  });

  ipcMain.handle('calendar:delete-calendar', (_e, id: string) => {
    return store.update((data) => {
      data.calendars = data.calendars.filter((c) => c.id !== id);
      data.events = data.events.filter((ev) => ev.calendarId !== id);
    });
  });

  ipcMain.handle('calendar:update-settings', (_e, partial: Partial<AppData['settings']>) => {
    const updated = store.update((data) => {
      data.settings = { ...data.settings, ...partial };
    });
    updateWindowOverlay();
    restartAutoSync();
    return updated;
  });

  ipcMain.handle('calendar:save-caldav', (_e, config: CalDavConfig) => {
    const updated = store.update((data) => {
      data.caldav = config;
    });
    restartAutoSync();
    return updated;
  });

  ipcMain.handle('calendar:test-caldav', async (_e, config: CalDavConfig) => {
    return testCalDavConnection(config);
  });

  ipcMain.handle(
    'calendar:connect-google',
    async (_e, payload: { clientId: string; clientSecret: string }) => {
      const googleCfg = await startGoogleOAuth(payload.clientId, payload.clientSecret);
      store.update((data) => {
        data.google = googleCfg;
      });
      return triggerSync();
    }
  );

  ipcMain.handle('calendar:disconnect-google', () => {
    return store.update((data) => {
      data.google = {
        enabled: false,
        clientId: data.google.clientId,
        clientSecret: data.google.clientSecret,
      };
    });
  });

  ipcMain.handle('calendar:save-ics-feeds', (_e, feeds: IcsFeedConfig[]) => {
    return store.update((data) => {
      data.icsFeeds = feeds;
    });
  });

  ipcMain.handle('calendar:sync-now', async () => {
    return triggerSync();
  });

  ipcMain.handle('calendar:import-ics', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Import iCalendar (.ics)',
      filters: [{ name: 'iCalendar Files', extensions: ['ics'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { data: store.getData(), imported: 0 };
    }
    const raw = fs.readFileSync(result.filePaths[0], 'utf-8');
    const parsed = parseIcsEvents(raw, 'my-calendar');
    const updated = store.update((data) => {
      for (const ev of parsed) {
        const exists = data.events.findIndex((x) => x.uid && x.uid === ev.uid);
        if (exists >= 0) data.events[exists] = { ...data.events[exists], ...ev };
        else data.events.push(ev);
      }
    });
    return { data: updated, imported: parsed.length };
  });

  ipcMain.handle('calendar:export-ics', async () => {
    const result = await dialog.showSaveDialog({
      title: 'Export OneCal (.ics)',
      defaultPath: 'onecal-export.ics',
      filters: [{ name: 'iCalendar Files', extensions: ['ics'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    const ics = exportEventsToIcs(store.getData().events);
    fs.writeFileSync(result.filePath, ics, 'utf-8');
    return { ok: true, path: result.filePath };
  });
}

app.whenReady().then(() => {
  store = new CalendarStore();
  registerIpc();
  createWindow();
  setupTray();
  restartAutoSync();
  startNotificationChecker();

  nativeTheme.on('updated', () => {
    updateWindowOverlay();
  });

  // Trigger initial background sync on startup if configured
  setTimeout(() => {
    void triggerSync();
  }, 1500);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !tray) {
    app.quit();
  }
});
