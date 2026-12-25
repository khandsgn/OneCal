import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Palette,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppData,
  AppSettings,
  CalDavConfig,
  IcsFeedConfig,
  ONE_UI_COLORS,
  ViewMode,
} from '../types';
import { api } from '../lib/api';

interface SettingsModalProps {
  data: AppData;
  initialTab: 'sync' | 'display' | 'data';
  onUpdateData: (next: AppData) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onClose: () => void;
}

const CALDAV_PRESETS: Record<
  CalDavConfig['provider'],
  { label: string; url: string; hint: string }
> = {
  google: {
    label: 'Google CalDAV',
    url: 'https://apidata.googleusercontent.com/caldav/v2/',
    hint: 'Use your Gmail address + Google App Password (or use Google OAuth above).',
  },
  icloud: {
    label: 'iCloud',
    url: 'https://caldav.icloud.com/',
    hint: 'Use your Apple ID email + app-specific password.',
  },
  fastmail: {
    label: 'Fastmail',
    url: 'https://caldav.fastmail.com/dav/calendars/user/',
    hint: 'Use your Fastmail address + app password.',
  },
  nextcloud: {
    label: 'Nextcloud',
    url: 'https://your-server.com/remote.php/dav/',
    hint: 'Replace with your Nextcloud instance URL.',
  },
  custom: {
    label: 'Custom',
    url: '',
    hint: 'Enter any standard RFC 4791 CalDAV endpoint URL.',
  },
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  data,
  initialTab,
  onUpdateData,
  onUpdateSettings,
  onClose,
}) => {
  const [tab, setTab] = useState<'sync' | 'display' | 'data'>(initialTab);
  const [caldav, setCaldav] = useState<CalDavConfig>(data.caldav);
  const [caldavResult, setCaldavResult] = useState<{
    ok: boolean;
    message: string;
    calendars?: Array<{ url: string; name: string }>;
  } | null>(null);
  const [testingCaldav, setTestingCaldav] = useState(false);

  const [googleClientId, setGoogleClientId] = useState(data.google.clientId || '');
  const [googleClientSecret, setGoogleClientSecret] = useState(data.google.clientSecret || '');
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [googleMsg, setGoogleMsg] = useState('');

  const [newFeedName, setNewFeedName] = useState('');
  const [newFeedUrl, setNewFeedUrl] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const accent = data.settings.accentColor;

  const handleTestCalDav = async () => {
    setTestingCaldav(true);
    setCaldavResult(null);
    const res = await api.testCalDav(caldav);
    setCaldavResult(res);
    if (res.ok && res.calendars && res.calendars.length > 0 && !caldav.selectedCalendarUrl) {
      setCaldav((prev) => ({ ...prev, selectedCalendarUrl: res.calendars![0].url }));
    }
    setTestingCaldav(false);
  };

  const handleSaveCalDav = async () => {
    const next = await api.saveCalDav(caldav);
    onUpdateData(next);
    if (caldav.enabled) {
      const synced = await api.syncNow();
      onUpdateData(synced);
    }
  };

  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    setGoogleMsg('');
    try {
      const next = await api.connectGoogle(googleClientId, googleClientSecret);
      onUpdateData(next);
      setGoogleMsg('Connected and synced!');
    } catch (err) {
      setGoogleMsg(err instanceof Error ? err.message : 'Failed to connect Google.');
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    const next = await api.disconnectGoogle();
    onUpdateData(next);
    setGoogleMsg('Disconnected.');
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeedName.trim() || !newFeedUrl.trim()) return;
    const id = `ics-${Date.now()}`;
    const feed: IcsFeedConfig = {
      id,
      name: newFeedName.trim(),
      url: newFeedUrl.trim(),
      color: ONE_UI_COLORS[Math.floor(Math.random() * 6)],
      calendarId: `cal-${id}`,
    };
    const next = await api.saveIcsFeeds([...data.icsFeeds, feed]);
    onUpdateData(next);
    setNewFeedName('');
    setNewFeedUrl('');
    const synced = await api.syncNow();
    onUpdateData(synced);
  };

  const handleRemoveFeed = async (id: string) => {
    const next = await api.saveIcsFeeds(data.icsFeeds.filter((f) => f.id !== id));
    onUpdateData(next);
  };

  const handleImport = async () => {
    const res = await api.importIcs();
    onUpdateData(res.data);
    setImportMsg(res.imported > 0 ? `Imported ${res.imported} events.` : 'No events imported.');
  };

  const handleExport = async () => {
    const res = await api.exportIcs();
    if (res.ok) setImportMsg('Calendar exported successfully.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[28px] bg-white dark:bg-[#1C1C20] shadow-oneui-lg border border-black/5 dark:border-white/10 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-black/[0.06] dark:border-white/[0.07]">
          <h2 className="text-lg font-bold">Settings & Device Sync</h2>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-black/[0.05] dark:border-white/[0.06]">
          {[
            { id: 'sync' as const, label: 'Device Sync', icon: Smartphone },
            { id: 'display' as const, label: 'Display', icon: Palette },
            { id: 'data' as const, label: 'Backup & .ics', icon: Database },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.08]'
                }`}
                style={active ? { backgroundColor: accent } : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'sync' && (
            <>
              {/* How Samsung Calendar Phone Sync Works */}
              <div className="rounded-2xl bg-blue-500/[0.08] dark:bg-blue-400/[0.1] border border-blue-500/20 p-4 text-xs leading-relaxed">
                <div className="font-bold text-sm text-blue-600 dark:text-blue-400 mb-1">
                  How to keep your Samsung Phone & Laptop 100% synced
                </div>
                <p className="text-neutral-700 dark:text-neutral-200">
                  Samsung Cloud doesn’t expose a public desktop API, so the fastest two-way
                  live bridge is:
                </p>
                <ol className="list-decimal list-inside mt-1.5 space-y-0.5 text-neutral-700 dark:text-neutral-300">
                  <li>
                    On your phone, open <strong>Samsung Calendar → Menu → Settings → Manage calendars</strong> and add your <strong>Google</strong> or <strong>CalDAV</strong> account as the default calendar.
                  </li>
                  <li>
                    Connect that same account below. Every event you add on either device syncs automatically!
                  </li>
                </ol>
              </div>

              {/* Auto-Sync Interval */}
              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <div>
                  <div className="text-sm font-semibold">Auto-sync frequency</div>
                  <div className="text-[11px] text-neutral-500">
                    Also syncs instantly whenever you create or edit an event.
                  </div>
                </div>
                <select
                  value={data.settings.autoSyncIntervalMinutes}
                  onChange={(e) =>
                    onUpdateSettings({ autoSyncIntervalMinutes: Number(e.target.value) })
                  }
                  className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
                >
                  <option value={1}>Every 1 minute</option>
                  <option value={5}>Every 5 minutes</option>
                  <option value={15}>Every 15 minutes</option>
                  <option value={30}>Every 30 minutes</option>
                  <option value={0}>Manual only</option>
                </select>
              </div>

              {/* Google Calendar OAuth */}
              <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">Google Calendar (Two-way OAuth)</div>
                    <div className="text-[11px] text-neutral-500">
                      {data.google.enabled && data.google.userEmail
                        ? `Connected as ${data.google.userEmail}`
                        : 'Best option for Android Samsung Calendar users'}
                    </div>
                  </div>
                  {data.google.enabled && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={googleClientId}
                    onChange={(e) => setGoogleClientId(e.target.value)}
                    placeholder="OAuth Client ID (Desktop App)"
                    className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                  <input
                    type="password"
                    value={googleClientSecret}
                    onChange={(e) => setGoogleClientSecret(e.target.value)}
                    placeholder="OAuth Client Secret"
                    className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-500">{googleMsg}</span>
                  <div className="flex items-center gap-2">
                    {data.google.enabled && (
                      <button
                        type="button"
                        onClick={handleDisconnectGoogle}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-red-500 hover:bg-red-500/10"
                      >
                        Disconnect
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={connectingGoogle}
                      onClick={handleConnectGoogle}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                      style={{ backgroundColor: accent }}
                    >
                      {connectingGoogle ? 'Waiting for browser...' : 'Sign in with Google'}
                    </button>
                  </div>
                </div>
              </div>

              {/* CalDAV Sync */}
              <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">CalDAV Two-Way Sync</div>
                    <div className="text-[11px] text-neutral-500">
                      {CALDAV_PRESETS[caldav.provider].hint}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCaldav((p) => ({ ...p, enabled: !p.enabled }))}
                    className={`w-10 h-5 rounded-full p-0.5 flex items-center transition ${
                      caldav.enabled ? '' : 'bg-neutral-300 dark:bg-neutral-600'
                    }`}
                    style={caldav.enabled ? { backgroundColor: accent } : undefined}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white transition-transform ${
                        caldav.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(CALDAV_PRESETS) as CalDavConfig['provider'][]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        setCaldav((prev) => ({
                          ...prev,
                          provider: p,
                          serverUrl: CALDAV_PRESETS[p].url || prev.serverUrl,
                        }))
                      }
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                        caldav.provider === p
                          ? 'text-white'
                          : 'bg-white dark:bg-[#1A1A1E] text-neutral-600 dark:text-neutral-300 border border-black/5 dark:border-white/10'
                      }`}
                      style={caldav.provider === p ? { backgroundColor: accent } : undefined}
                    >
                      {CALDAV_PRESETS[p].label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <input
                    type="url"
                    value={caldav.serverUrl}
                    onChange={(e) => setCaldav((p) => ({ ...p, serverUrl: e.target.value }))}
                    placeholder="CalDAV Server URL"
                    className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={caldav.username}
                      onChange={(e) => setCaldav((p) => ({ ...p, username: e.target.value }))}
                      placeholder="Email / Username"
                      className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                    />
                    <input
                      type="password"
                      value={caldav.password}
                      onChange={(e) => setCaldav((p) => ({ ...p, password: e.target.value }))}
                      placeholder="App Password"
                      className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                    />
                  </div>
                </div>

                {caldavResult && (
                  <div
                    className={`text-xs font-medium ${
                      caldavResult.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                    }`}
                  >
                    {caldavResult.message}
                  </div>
                )}

                {caldavResult?.calendars && caldavResult.calendars.length > 0 && (
                  <select
                    value={caldav.selectedCalendarUrl || ''}
                    onChange={(e) =>
                      setCaldav((p) => ({ ...p, selectedCalendarUrl: e.target.value }))
                    }
                    className="w-full rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  >
                    {caldavResult.calendars.map((c) => (
                      <option key={c.url} value={c.url}>
                        {c.name} ({c.url})
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleTestCalDav}
                    disabled={testingCaldav}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-[#1A1A1E] border border-black/10 dark:border-white/10 hover:bg-black/5 flex items-center gap-1.5"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${testingCaldav ? 'animate-spin' : ''}`} />
                    Test
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCalDav}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    Save & Sync
                  </button>
                </div>
              </div>

              {/* ICS Live Subscription Feeds */}
              <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-4 space-y-3">
                <div>
                  <div className="text-sm font-bold">Live ICS Subscription URLs (Read-only)</div>
                  <div className="text-[11px] text-neutral-500">
                    Paste your Google Calendar “Secret address in iCal format” or Outlook ICS link for instant one-way auto-sync.
                  </div>
                </div>

                {data.icsFeeds.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 bg-white dark:bg-[#1A1A1E] rounded-xl px-3 py-2 border border-black/5 dark:border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{f.name}</div>
                      <div className="text-[10px] text-neutral-400 truncate">{f.url}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFeed(f.id)}
                      className="p-1 text-neutral-400 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <form onSubmit={handleAddFeed} className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2">
                  <input
                    type="text"
                    value={newFeedName}
                    onChange={(e) => setNewFeedName(e.target.value)}
                    placeholder="Feed name"
                    className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                  <input
                    type="url"
                    value={newFeedUrl}
                    onChange={(e) => setNewFeedUrl(e.target.value)}
                    placeholder="https://... .ics"
                    className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1"
                    style={{ backgroundColor: accent }}
                  >
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </form>
              </div>
            </>
          )}

          {tab === 'display' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <span className="text-sm font-semibold">Theme</span>
                <select
                  value={data.settings.theme}
                  onChange={(e) =>
                    onUpdateSettings({ theme: e.target.value as AppSettings['theme'] })
                  }
                  className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
                >
                  <option value="system">Match Windows system</option>
                  <option value="light">One UI Light</option>
                  <option value="dark">One UI Dark</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <span className="text-sm font-semibold">Start week on</span>
                <select
                  value={data.settings.weekStart}
                  onChange={(e) =>
                    onUpdateSettings({ weekStart: Number(e.target.value) as 0 | 1 })
                  }
                  className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
                >
                  <option value={1}>Monday</option>
                  <option value={0}>Sunday</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <span className="text-sm font-semibold">Time format</span>
                <select
                  value={data.settings.timeFormat}
                  onChange={(e) =>
                    onUpdateSettings({ timeFormat: e.target.value as '12h' | '24h' })
                  }
                  className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
                >
                  <option value="24h">24-hour (14:30)</option>
                  <option value="12h">12-hour (2:30 PM)</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <span className="text-sm font-semibold">Default view</span>
                <select
                  value={data.settings.defaultView}
                  onChange={(e) =>
                    onUpdateSettings({ defaultView: e.target.value as ViewMode })
                  }
                  className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
                >
                  <option value="year">Year</option>
                  <option value="month">Month</option>
                  <option value="week">Week</option>
                  <option value="day">Day</option>
                  <option value="agenda">List</option>
                </select>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3">
                <span className="text-sm font-semibold">Accent color</span>
                <div className="flex items-center gap-2">
                  {ONE_UI_COLORS.slice(0, 7).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateSettings({ accentColor: c })}
                      className={`h-6 w-6 rounded-full transition ${
                        accent === c
                          ? 'ring-2 ring-offset-2 ring-neutral-500 dark:ring-offset-[#232328]'
                          : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {[
                { key: 'highlightShortEvents' as const, label: 'Highlight short events (day shading)' },
                { key: 'showStickers' as const, label: 'Show stickers on calendar' },
                { key: 'showWeekNumbers' as const, label: 'Show week numbers' },
                { key: 'notificationsEnabled' as const, label: 'Desktop reminder notifications' },
              ].map((opt) => (
                <div
                  key={opt.key}
                  className="flex items-center justify-between rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] px-4 py-3"
                >
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const current =
                        opt.key === 'highlightShortEvents'
                          ? data.settings.highlightShortEvents ?? true
                          : Boolean(data.settings[opt.key]);
                      onUpdateSettings({ [opt.key]: !current });
                    }}
                    className={`w-11 h-6 rounded-full p-0.5 flex items-center transition ${
                      (opt.key === 'highlightShortEvents'
                        ? data.settings.highlightShortEvents ?? true
                        : Boolean(data.settings[opt.key]))
                        ? ''
                        : 'bg-neutral-300 dark:bg-neutral-600'
                    }`}
                    style={
                      (opt.key === 'highlightShortEvents'
                        ? data.settings.highlightShortEvents ?? true
                        : Boolean(data.settings[opt.key]))
                        ? { backgroundColor: accent }
                        : undefined
                    }
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                        (opt.key === 'highlightShortEvents'
                          ? data.settings.highlightShortEvents ?? true
                          : Boolean(data.settings[opt.key]))
                          ? 'translate-x-5'
                          : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-5 space-y-3">
                <div className="text-sm font-bold">Import & Export iCalendar (.ics)</div>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Import your exported Samsung Calendar, Google Calendar, or Outlook `.ics`
                  backup file directly into the desktop app — or export everything as a backup.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleImport}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold text-white flex items-center gap-2 shadow-sm"
                    style={{ backgroundColor: accent }}
                  >
                    <Upload className="h-4 w-4" />
                    Import .ics file
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold bg-white dark:bg-[#1A1A1E] border border-black/10 dark:border-white/10 hover:bg-black/5 flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export all to .ics
                  </button>
                </div>
                {importMsg && (
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {importMsg}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-4 text-xs text-neutral-500 space-y-1">
                <div className="font-bold text-neutral-700 dark:text-neutral-200">
                  Keyboard shortcuts
                </div>
                <div>• <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">N</kbd> — New event</div>
                <div>• <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">T</kbd> — Jump to today</div>
                <div>• <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">Ctrl+F</kbd> — Search events</div>
                <div>• <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">←</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">→</kbd> — Previous / next period</div>
                <div>• <kbd className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">1–5</kbd> — Switch Year / Month / Week / Day / List</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
