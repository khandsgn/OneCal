import { contextBridge, ipcRenderer } from 'electron';
import { AppData, CalDavConfig, CalendarAccount, CalendarEvent, IcsFeedConfig } from './types';

contextBridge.exposeInMainWorld('samsungCal', {
  getData: (): Promise<AppData> => ipcRenderer.invoke('calendar:get-data'),
  saveEvent: (ev: CalendarEvent): Promise<AppData> =>
    ipcRenderer.invoke('calendar:save-event', ev),
  deleteEvent: (id: string): Promise<AppData> =>
    ipcRenderer.invoke('calendar:delete-event', id),
  saveCalendar: (cal: CalendarAccount): Promise<AppData> =>
    ipcRenderer.invoke('calendar:save-calendar', cal),
  deleteCalendar: (id: string): Promise<AppData> =>
    ipcRenderer.invoke('calendar:delete-calendar', id),
  updateSettings: (partial: Partial<AppData['settings']>): Promise<AppData> =>
    ipcRenderer.invoke('calendar:update-settings', partial),
  saveCalDav: (config: CalDavConfig): Promise<AppData> =>
    ipcRenderer.invoke('calendar:save-caldav', config),
  testCalDav: (config: CalDavConfig) =>
    ipcRenderer.invoke('calendar:test-caldav', config),
  connectGoogle: (clientId: string, clientSecret: string): Promise<AppData> =>
    ipcRenderer.invoke('calendar:connect-google', { clientId, clientSecret }),
  disconnectGoogle: (): Promise<AppData> =>
    ipcRenderer.invoke('calendar:disconnect-google'),
  saveIcsFeeds: (feeds: IcsFeedConfig[]): Promise<AppData> =>
    ipcRenderer.invoke('calendar:save-ics-feeds', feeds),
  syncNow: (): Promise<AppData> => ipcRenderer.invoke('calendar:sync-now'),
  importIcs: (): Promise<{ data: AppData; imported: number }> =>
    ipcRenderer.invoke('calendar:import-ics'),
  exportIcs: (): Promise<{ ok: boolean; path?: string }> =>
    ipcRenderer.invoke('calendar:export-ics'),
  onDataUpdated: (cb: (data: AppData) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, data: AppData) => cb(data);
    ipcRenderer.on('calendar:data-updated', handler);
    return () => ipcRenderer.removeListener('calendar:data-updated', handler);
  },
  onQuickCreate: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('calendar:quick-create', handler);
    return () => ipcRenderer.removeListener('calendar:quick-create', handler);
  },
});
