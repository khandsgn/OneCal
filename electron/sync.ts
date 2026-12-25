import http from 'http';
import crypto from 'crypto';
import { shell } from 'electron';
import {
  AppData,
  CalDavConfig,
  CalendarEvent,
  GoogleConfig,
  IcsFeedConfig,
  SyncStatus,
} from './types';
import { eventToIcsBlock, parseIcsEvents } from './ics';

function basicAuthHeader(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

export async function testCalDavConnection(
  config: CalDavConfig
): Promise<{ ok: boolean; message: string; calendars?: Array<{ url: string; name: string }> }> {
  if (!config.serverUrl || !config.username || !config.password) {
    return { ok: false, message: 'Please enter server URL, username, and app password.' };
  }

  try {
    const res = await fetch(config.serverUrl, {
      method: 'PROPFIND',
      headers: {
        Authorization: basicAuthHeader(config.username, config.password),
        Depth: '1',
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: `<?xml version="1.0" encoding="utf-8" ?>
        <d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
          <d:prop>
            <d:displayname/>
            <d:resourcetype/>
          </d:prop>
        </d:propfind>`,
    });

    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: 'Authentication failed. Check your username and app password.' };
    }
    if (!res.ok && res.status !== 207) {
      return { ok: false, message: `Server returned HTTP ${res.status}. Check the CalDAV URL.` };
    }

    const xml = await res.text();
    const responses = xml.split(/<(?:\w+:)?response\b/i).slice(1);
    const calendars: Array<{ url: string; name: string }> = [];
    const base = new URL(config.serverUrl);

    for (const block of responses) {
      if (!/caldav[^>]*calendar|calendar\s*\/?>/i.test(block)) continue;
      const hrefMatch = block.match(/<(?:\w+:)?href[^>]*>([^<]+)<\/(?:\w+:)?href>/i);
      const nameMatch = block.match(/<(?:\w+:)?displayname[^>]*>([^<]*)<\/(?:\w+:)?displayname>/i);
      if (hrefMatch) {
        const href = hrefMatch[1].trim();
        const fullUrl = href.startsWith('http') ? href : `${base.origin}${href}`;
        calendars.push({
          url: fullUrl,
          name: nameMatch?.[1]?.trim() || 'Calendar',
        });
      }
    }

    return {
      ok: true,
      message:
        calendars.length > 0
          ? `Connected! Found ${calendars.length} calendar(s).`
          : 'Connected to CalDAV server successfully.',
      calendars,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach CalDAV server.',
    };
  }
}

async function syncCalDavCalendar(data: AppData): Promise<number> {
  const cfg = data.caldav;
  if (!cfg.enabled || !cfg.serverUrl || !cfg.username || !cfg.password) return 0;

  const targetUrl = (cfg.selectedCalendarUrl || cfg.serverUrl).replace(/\/$/, '') + '/';
  const auth = basicAuthHeader(cfg.username, cfg.password);
  const calId = 'caldav-synced';

  if (!data.calendars.some((c) => c.id === calId)) {
    data.calendars.push({
      id: calId,
      name: `CalDAV (${cfg.provider})`,
      color: '#0EA5E9',
      visible: true,
      source: 'caldav',
      remoteUrl: targetUrl,
    });
  }

  // 1. Push dirty local events for this calendar
  const dirtyEvents = data.events.filter((e) => e.calendarId === calId && e.syncDirty);
  for (const ev of dirtyEvents) {
    const uid = ev.uid || ev.id;
    const itemUrl = ev.remoteHref || `${targetUrl}${encodeURIComponent(uid)}.ics`;
    try {
      if (ev.deleted) {
        await fetch(itemUrl, { method: 'DELETE', headers: { Authorization: auth } });
        ev.syncDirty = false;
      } else {
        const icsBody = eventToIcsBlock(ev);
        const putRes = await fetch(itemUrl, {
          method: 'PUT',
          headers: {
            Authorization: auth,
            'Content-Type': 'text/calendar; charset=utf-8',
          },
          body: icsBody,
        });
        if (putRes.ok || putRes.status === 201 || putRes.status === 204) {
          ev.remoteHref = itemUrl;
          ev.etag = putRes.headers.get('etag') || ev.etag;
          ev.syncDirty = false;
        }
      }
    } catch (err) {
      console.error('CalDAV push failed for event:', ev.id, err);
    }
  }

  // 2. Pull remote events using REPORT
  const res = await fetch(targetUrl, {
    method: 'REPORT',
    headers: {
      Authorization: auth,
      Depth: '1',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: `<?xml version="1.0" encoding="utf-8" ?>
      <c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
        <d:prop>
          <d:getetag/>
          <c:calendar-data/>
        </d:prop>
        <c:filter>
          <c:comp-filter name="VCALENDAR"/>
        </c:filter>
      </c:calendar-query>`,
  });

  if (!res.ok && res.status !== 207) {
    throw new Error(`CalDAV REPORT failed with HTTP ${res.status}`);
  }

  const xml = await res.text();
  const blocks = xml.split(/<(?:\w+:)?response\b/i).slice(1);
  const base = new URL(targetUrl);
  const remoteIds = new Set<string>();
  let syncedCount = 0;

  for (const block of blocks) {
    const dataMatch = block.match(/<(?:\w+:)?calendar-data[^>]*>([\s\S]*?)<\/(?:\w+:)?calendar-data>/i);
    if (!dataMatch) continue;
    const rawIcs = dataMatch[1]
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&#13;/g, '\r')
      .replace(/&#10;/g, '\n');
    const hrefMatch = block.match(/<(?:\w+:)?href[^>]*>([^<]+)<\/(?:\w+:)?href>/i);
    const etagMatch = block.match(/<(?:\w+:)?getetag[^>]*>([^<]+)<\/(?:\w+:)?getetag>/i);
    const fullHref = hrefMatch
      ? hrefMatch[1].trim().startsWith('http')
        ? hrefMatch[1].trim()
        : `${base.origin}${hrefMatch[1].trim()}`
      : undefined;

    const parsed = parseIcsEvents(rawIcs, calId);
    for (const ev of parsed) {
      ev.remoteHref = fullHref;
      ev.etag = etagMatch?.[1]?.trim();
      ev.syncDirty = false;
      remoteIds.add(ev.id);

      const idx = data.events.findIndex((x) => x.id === ev.id);
      if (idx >= 0) {
        if (!data.events[idx].syncDirty) {
          data.events[idx] = { ...data.events[idx], ...ev };
        }
      } else {
        data.events.push(ev);
      }
      syncedCount++;
    }
  }

  // Remove stale non-dirty remote events that were deleted on server
  data.events = data.events.filter((ev) => {
    if (ev.calendarId !== calId) return true;
    if (ev.syncDirty) return true;
    if (ev.deleted) return false;
    return remoteIds.has(ev.id);
  });

  return syncedCount;
}

async function syncIcsFeed(feed: IcsFeedConfig, data: AppData): Promise<number> {
  const res = await fetch(feed.url);
  if (!res.ok) {
    throw new Error(`ICS feed "${feed.name}" failed with HTTP ${res.status}`);
  }
  const raw = await res.text();
  const parsed = parseIcsEvents(raw, feed.calendarId);

  if (!data.calendars.some((c) => c.id === feed.calendarId)) {
    data.calendars.push({
      id: feed.calendarId,
      name: feed.name,
      color: feed.color || '#10B981',
      visible: true,
      source: 'ics',
      readOnly: true,
      remoteUrl: feed.url,
    });
  }

  // Replace feed events cleanly
  data.events = data.events.filter((e) => e.calendarId !== feed.calendarId);
  data.events.push(...parsed);
  feed.lastSynced = new Date().toISOString();
  return parsed.length;
}

async function refreshGoogleToken(google: GoogleConfig): Promise<string> {
  if (google.accessToken && google.tokenExpiry && Date.now() < google.tokenExpiry - 60_000) {
    return google.accessToken;
  }
  if (!google.refreshToken) {
    throw new Error('Google account session expired. Please reconnect in Settings.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: google.clientId,
      client_secret: google.clientSecret,
      refresh_token: google.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || 'Failed to refresh Google access token.');
  }
  google.accessToken = json.access_token;
  google.tokenExpiry = Date.now() + (json.expires_in || 3600) * 1000;
  return json.access_token;
}

export async function startGoogleOAuth(
  clientId: string,
  clientSecret: string
): Promise<GoogleConfig> {
  if (!clientId.trim() || !clientSecret.trim()) {
    throw new Error('Please enter both Google OAuth Client ID and Client Secret.');
  }

  const state = crypto.randomBytes(16).toString('hex');

  return new Promise<GoogleConfig>((resolve, reject) => {
    let settled = false;
    const server = http.createServer(async (req, res) => {
      if (!req.url || !req.url.startsWith('/oauth2callback')) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      const urlObj = new URL(req.url, `http://127.0.0.1:${port}`);
      const code = urlObj.searchParams.get('code');
      const returnedState = urlObj.searchParams.get('state');
      const error = urlObj.searchParams.get('error');

      if (error || !code || returnedState !== state) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end(
          '<html><body style="font-family:Segoe UI,sans-serif;padding:40px;text-align:center;"><h2>Sign-in cancelled or failed</h2><p>You can close this window and return to Samsung Calendar.</p></body></html>'
        );
        server.close();
        if (!settled) {
          settled = true;
          reject(new Error(error || 'OAuth authorization failed.'));
        }
        return;
      }

      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: clientId.trim(),
            client_secret: clientSecret.trim(),
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenJson = (await tokenRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          error_description?: string;
        };
        if (!tokenRes.ok || !tokenJson.access_token) {
          throw new Error(tokenJson.error_description || 'Token exchange failed.');
        }

        let userEmail: string | undefined;
        try {
          const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          });
          if (infoRes.ok) {
            const info = (await infoRes.json()) as { email?: string };
            userEmail = info.email;
          }
        } catch {
          // ignore optional email fetch failure
        }

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(
          '<html><body style="font-family:Segoe UI,sans-serif;padding:40px;text-align:center;"><h2>Connected to Samsung Calendar Desktop!</h2><p>You can safely close this tab.</p></body></html>'
        );
        server.close();

        if (!settled) {
          settled = true;
          resolve({
            enabled: true,
            clientId: clientId.trim(),
            clientSecret: clientSecret.trim(),
            accessToken: tokenJson.access_token,
            refreshToken: tokenJson.refresh_token,
            tokenExpiry: Date.now() + (tokenJson.expires_in || 3600) * 1000,
            selectedCalendarId: 'primary',
            userEmail,
          });
        }
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end('<html><body><h2>Error exchanging token</h2></body></html>');
        server.close();
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId.trim());
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set(
        'scope',
        'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email'
      );
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('state', state);

      shell.openExternal(authUrl.toString());
    });

    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error('Google sign-in timed out after 2 minutes.'));
      }
    }, 120_000);
  });
}

function addOneDayDate(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function subOneDayDate(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

async function syncGoogleCalendar(data: AppData): Promise<number> {
  const g = data.google;
  if (!g.enabled || !g.clientId || (!g.accessToken && !g.refreshToken)) return 0;

  const token = await refreshGoogleToken(g);
  const calId = 'google-synced';
  const gCalId = encodeURIComponent(g.selectedCalendarId || 'primary');
  const baseUrl = `https://www.googleapis.com/calendar/v3/calendars/${gCalId}/events`;

  if (!data.calendars.some((c) => c.id === calId)) {
    data.calendars.push({
      id: calId,
      name: g.userEmail ? `Google (${g.userEmail})` : 'Google Calendar',
      color: '#4285F4',
      visible: true,
      source: 'google',
      remoteId: g.selectedCalendarId || 'primary',
    });
  }

  // Push local dirty events
  const dirty = data.events.filter((e) => e.calendarId === calId && e.syncDirty);
  for (const ev of dirty) {
    try {
      if (ev.deleted) {
        if (ev.remoteId) {
          await fetch(`${baseUrl}/${encodeURIComponent(ev.remoteId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        ev.syncDirty = false;
      } else {
        const body: Record<string, unknown> = {
          summary: ev.sticker ? `${ev.sticker} ${ev.title}` : ev.title,
          description: ev.description || '',
          location: ev.location || '',
          start: ev.allDay
            ? { date: ev.start.slice(0, 10) }
            : { dateTime: new Date(ev.start).toISOString() },
          end: ev.allDay
            ? { date: addOneDayDate((ev.end || ev.start).slice(0, 10)) }
            : { dateTime: new Date(ev.end || ev.start).toISOString() },
        };
        if (ev.recurrence && ev.recurrence !== 'none') {
          body.recurrence = [`RRULE:FREQ=${ev.recurrence.toUpperCase()}`];
        }

        const isUpdate = Boolean(ev.remoteId);
        const res = await fetch(
          isUpdate ? `${baseUrl}/${encodeURIComponent(ev.remoteId!)}` : baseUrl,
          {
            method: isUpdate ? 'PATCH' : 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          }
        );
        if (res.ok) {
          const saved = (await res.json()) as { id: string; updated?: string };
          ev.remoteId = saved.id;
          ev.updatedAt = saved.updated || new Date().toISOString();
          ev.syncDirty = false;
        }
      }
    } catch (err) {
      console.error('Google push failed for event:', ev.id, err);
    }
  }

  // Pull events (from 6 months ago to 1 year ahead)
  const timeMin = new Date();
  timeMin.setMonth(timeMin.getMonth() - 6);
  const timeMax = new Date();
  timeMax.setFullYear(timeMax.getFullYear() + 1);

  const listUrl = `${baseUrl}?maxResults=250&singleEvents=false&timeMin=${encodeURIComponent(
    timeMin.toISOString()
  )}&timeMax=${encodeURIComponent(timeMax.toISOString())}`;

  const res = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Google Calendar sync failed with HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    items?: Array<{
      id: string;
      status?: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      updated?: string;
      start?: { date?: string; dateTime?: string };
      end?: { date?: string; dateTime?: string };
      recurrence?: string[];
    }>;
  };

  const items = json.items || [];
  const remoteIds = new Set<string>();
  let syncedCount = 0;

  for (const item of items) {
    if (item.status === 'cancelled') continue;
    const allDay = Boolean(item.start?.date && !item.start?.dateTime);
    const start = allDay
      ? item.start!.date!
      : item.start?.dateTime || new Date().toISOString();
    let end = allDay
      ? item.end?.date
        ? subOneDayDate(item.end.date)
        : start
      : item.end?.dateTime || start;
    if (end < start) end = start;

    let recurrence: CalendarEvent['recurrence'] = 'none';
    const rrule = item.recurrence?.find((r) => r.startsWith('RRULE:'));
    if (rrule) {
      if (rrule.includes('DAILY')) recurrence = 'daily';
      else if (rrule.includes('WEEKLY')) recurrence = 'weekly';
      else if (rrule.includes('MONTHLY')) recurrence = 'monthly';
      else if (rrule.includes('YEARLY')) recurrence = 'yearly';
    }

    const id = `google:${item.id}`;
    remoteIds.add(id);

    const mapped: CalendarEvent = {
      id,
      uid: item.id,
      remoteId: item.id,
      calendarId: calId,
      type: 'event',
      title: item.summary || '(No title)',
      start,
      end,
      allDay,
      description: item.description,
      location: item.location,
      url: item.htmlLink,
      recurrence,
      alertMinutes: null,
      updatedAt: item.updated || new Date().toISOString(),
      syncDirty: false,
    };

    const idx = data.events.findIndex((e) => e.id === id || e.remoteId === item.id);
    if (idx >= 0) {
      if (!data.events[idx].syncDirty) {
        data.events[idx] = { ...data.events[idx], ...mapped };
      }
    } else {
      data.events.push(mapped);
    }
    syncedCount++;
  }

  data.events = data.events.filter((ev) => {
    if (ev.calendarId !== calId) return true;
    if (ev.syncDirty) return true;
    if (ev.deleted) return false;
    return remoteIds.has(ev.id);
  });

  return syncedCount;
}

export async function runFullSync(data: AppData): Promise<SyncStatus> {
  const hasAny =
    (data.google.enabled && Boolean(data.google.accessToken || data.google.refreshToken)) ||
    (data.caldav.enabled && Boolean(data.caldav.serverUrl && data.caldav.username)) ||
    data.icsFeeds.length > 0;

  if (!hasAny) {
    return {
      state: 'idle',
      lastSyncedAt: data.syncStatus.lastSyncedAt,
      message: 'Local mode — connect Google Calendar, CalDAV, or an ICS feed in Settings',
    };
  }

  let total = 0;
  const errors: string[] = [];

  if (data.google.enabled && (data.google.accessToken || data.google.refreshToken)) {
    try {
      total += await syncGoogleCalendar(data);
    } catch (err) {
      errors.push(`Google: ${err instanceof Error ? err.message : 'Sync failed'}`);
    }
  }

  if (data.caldav.enabled && data.caldav.serverUrl) {
    try {
      total += await syncCalDavCalendar(data);
    } catch (err) {
      errors.push(`CalDAV: ${err instanceof Error ? err.message : 'Sync failed'}`);
    }
  }

  for (const feed of data.icsFeeds) {
    try {
      total += await syncIcsFeed(feed, data);
    } catch (err) {
      errors.push(`ICS (${feed.name}): ${err instanceof Error ? err.message : 'Sync failed'}`);
    }
  }

  if (errors.length > 0) {
    return {
      state: 'error',
      lastSyncedAt: new Date().toISOString(),
      message: errors.join(' • '),
      syncedCount: total,
    };
  }

  return {
    state: 'synced',
    lastSyncedAt: new Date().toISOString(),
    message: `Synced ${total} event${total === 1 ? '' : 's'} with your device`,
    syncedCount: total,
  };
}
