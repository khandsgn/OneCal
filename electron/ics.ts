import { CalendarEvent, RecurrenceRule } from './types';
import crypto from 'crypto';

function unfoldLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const lines: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line.trim().length > 0) {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function parseIcsDate(value: string, params: string): { iso: string; allDay: boolean } {
  const clean = value.trim();
  const isDateOnly =
    params.toUpperCase().includes('VALUE=DATE') || /^\d{8}$/.test(clean);

  if (isDateOnly && clean.length >= 8) {
    const y = clean.slice(0, 4);
    const m = clean.slice(4, 6);
    const d = clean.slice(6, 8);
    return { iso: `${y}-${m}-${d}`, allDay: true };
  }

  // Format: YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (match) {
    const [, y, mo, d, h, mi, s, z] = match;
    if (z === 'Z') {
      return { iso: new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`).toISOString(), allDay: false };
    }
    return {
      iso: new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)).toISOString(),
      allDay: false,
    };
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    return { iso: parsed.toISOString(), allDay: false };
  }
  return { iso: new Date().toISOString(), allDay: false };
}

function formatIcsDate(iso: string, allDay: boolean): string {
  if (allDay) {
    return iso.slice(0, 10).replace(/-/g, '');
  }
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  );
}

function addOneDay(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function subtractOneDay(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function parseRRule(val: string): RecurrenceRule {
  const upper = val.toUpperCase();
  if (upper.includes('FREQ=DAILY')) return 'daily';
  if (upper.includes('FREQ=WEEKLY')) return 'weekly';
  if (upper.includes('FREQ=MONTHLY')) return 'monthly';
  if (upper.includes('FREQ=YEARLY')) return 'yearly';
  return 'none';
}

export function parseIcsEvents(raw: string, calendarId: string): CalendarEvent[] {
  const lines = unfoldLines(raw);
  const results: CalendarEvent[] = [];
  let inItem: 'VEVENT' | 'VTODO' | null = null;
  let inAlarm = false;
  let current: Partial<CalendarEvent> & { rawEndAllDay?: boolean } = {};
  let alarmMinutes: number | null = null;

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === 'BEGIN:VEVENT' || upper === 'BEGIN:VTODO') {
      inItem = upper === 'BEGIN:VEVENT' ? 'VEVENT' : 'VTODO';
      inAlarm = false;
      alarmMinutes = null;
      current = {
        type: inItem === 'VTODO' ? 'reminder' : 'event',
        calendarId,
        recurrence: 'none',
        alertMinutes: null,
        allDay: false,
      };
      continue;
    }

    if (upper === 'BEGIN:VALARM') {
      inAlarm = true;
      continue;
    }
    if (upper === 'END:VALARM') {
      inAlarm = false;
      continue;
    }

    if (upper === 'END:VEVENT' || upper === 'END:VTODO') {
      if (inItem && current.title && current.start) {
        let end = current.end || current.start;
        if (current.allDay && current.end && current.end > current.start) {
          // ICS all-day DTEND is exclusive; convert to inclusive for UI
          end = subtractOneDay(current.end);
        }
        const uid = current.uid || crypto.randomUUID();
        results.push({
          id: `${calendarId}:${uid}`,
          uid,
          calendarId,
          type: current.type || 'event',
          title: current.title,
          start: current.start,
          end: end >= current.start ? end : current.start,
          allDay: Boolean(current.allDay),
          location: current.location,
          description: current.description,
          url: current.url,
          recurrence: current.recurrence || 'none',
          alertMinutes: alarmMinutes,
          completed: current.completed,
          updatedAt: current.updatedAt || new Date().toISOString(),
        });
      }
      inItem = null;
      current = {};
      continue;
    }

    if (!inItem) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = keyPart.indexOf(';');
    const prop = (semiIdx === -1 ? keyPart : keyPart.slice(0, semiIdx)).toUpperCase();
    const params = semiIdx === -1 ? '' : keyPart.slice(semiIdx + 1);

    if (inAlarm) {
      if (prop === 'TRIGGER') {
        const m = value.match(/-?P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i);
        if (m) {
          const days = Number(m[1] || 0);
          const hours = Number(m[2] || 0);
          const mins = Number(m[3] || 0);
          alarmMinutes = days * 1440 + hours * 60 + mins;
        }
      }
      continue;
    }

    switch (prop) {
      case 'UID':
        current.uid = unescapeIcsText(value).trim();
        break;
      case 'SUMMARY':
        current.title = unescapeIcsText(value);
        break;
      case 'DESCRIPTION':
        current.description = unescapeIcsText(value);
        break;
      case 'LOCATION':
        current.location = unescapeIcsText(value);
        break;
      case 'URL':
        current.url = value.trim();
        break;
      case 'DTSTART':
      case 'DUE': {
        const parsed = parseIcsDate(value, params);
        current.start = parsed.iso;
        current.allDay = parsed.allDay;
        break;
      }
      case 'DTEND': {
        const parsed = parseIcsDate(value, params);
        current.end = parsed.iso;
        break;
      }
      case 'RRULE':
        current.recurrence = parseRRule(value);
        break;
      case 'STATUS':
        if (value.toUpperCase() === 'COMPLETED') {
          current.completed = true;
        }
        break;
      case 'LAST-MODIFIED':
      case 'DTSTAMP': {
        const parsed = parseIcsDate(value, params);
        current.updatedAt = parsed.iso;
        break;
      }
    }
  }

  return results;
}

export function eventToIcsBlock(ev: CalendarEvent): string {
  const uid = ev.uid || ev.id;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OneCal//One UI 8//EN',
    'CALSCALE:GREGORIAN',
  ];

  const isTodo = ev.type === 'reminder';
  lines.push(isTodo ? 'BEGIN:VTODO' : 'BEGIN:VEVENT');
  lines.push(`UID:${uid}`);
  lines.push(`DTSTAMP:${formatIcsDate(ev.updatedAt || new Date().toISOString(), false)}`);
  lines.push(`LAST-MODIFIED:${formatIcsDate(ev.updatedAt || new Date().toISOString(), false)}`);

  const summary = ev.sticker ? `${ev.sticker} ${ev.title}` : ev.title;
  lines.push(`SUMMARY:${escapeIcsText(summary)}`);

  if (ev.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(ev.start, true)}`);
    if (!isTodo) {
      lines.push(`DTEND;VALUE=DATE:${formatIcsDate(addOneDay(ev.end || ev.start), true)}`);
    } else {
      lines.push(`DUE;VALUE=DATE:${formatIcsDate(ev.start, true)}`);
    }
  } else {
    lines.push(`DTSTART:${formatIcsDate(ev.start, false)}`);
    if (!isTodo) {
      lines.push(`DTEND:${formatIcsDate(ev.end || ev.start, false)}`);
    } else {
      lines.push(`DUE:${formatIcsDate(ev.start, false)}`);
    }
  }

  if (ev.description) lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
  if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
  if (ev.url) lines.push(`URL:${ev.url}`);
  if (ev.recurrence && ev.recurrence !== 'none') {
    lines.push(`RRULE:FREQ=${ev.recurrence.toUpperCase()}`);
  }
  if (isTodo && ev.completed) {
    lines.push('STATUS:COMPLETED');
  }

  if (ev.alertMinutes !== null && ev.alertMinutes !== undefined) {
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(ev.title)}`);
    lines.push(`TRIGGER:-PT${Math.max(0, ev.alertMinutes)}M`);
    lines.push('END:VALARM');
  }

  lines.push(isTodo ? 'END:VTODO' : 'END:VEVENT');
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportEventsToIcs(events: CalendarEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OneCal//One UI 8//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:OneCal',
  ];

  for (const ev of events) {
    if (ev.deleted) continue;
    const isTodo = ev.type === 'reminder';
    lines.push(isTodo ? 'BEGIN:VTODO' : 'BEGIN:VEVENT');
    lines.push(`UID:${ev.uid || ev.id}`);
    lines.push(`DTSTAMP:${formatIcsDate(ev.updatedAt || new Date().toISOString(), false)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(ev.start, true)}`);
      if (!isTodo) {
        lines.push(`DTEND;VALUE=DATE:${formatIcsDate(addOneDay(ev.end || ev.start), true)}`);
      }
    } else {
      lines.push(`DTSTART:${formatIcsDate(ev.start, false)}`);
      if (!isTodo) {
        lines.push(`DTEND:${formatIcsDate(ev.end || ev.start, false)}`);
      }
    }
    if (ev.description) lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    if (ev.url) lines.push(`URL:${ev.url}`);
    if (ev.recurrence && ev.recurrence !== 'none') {
      lines.push(`RRULE:FREQ=${ev.recurrence.toUpperCase()}`);
    }
    if (isTodo && ev.completed) {
      lines.push('STATUS:COMPLETED');
    }
    lines.push(isTodo ? 'END:VTODO' : 'END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
