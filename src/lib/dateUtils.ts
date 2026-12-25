import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarAccount, CalendarEvent } from '../types';

export function toDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function parseEventDate(value: string, allDay: boolean): Date {
  if (allDay || /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  return parseISO(value);
}

export function getMonthGridDays(monthDate: Date, weekStart: 0 | 1): Date[] {
  const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: weekStart });
  const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: weekStart });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  // Keep consistent 6 rows (42 days) for crisp One UI stability
  while (days.length < 42) {
    days.push(addDays(days[days.length - 1], 1));
  }
  return days;
}

export function getWeekDays(date: Date, weekStart: 0 | 1): Date[] {
  const start = startOfWeek(date, { weekStartsOn: weekStart });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getEventColor(ev: CalendarEvent, calendars: CalendarAccount[]): string {
  if (ev.colorOverride) return ev.colorOverride;
  const cal = calendars.find((c) => c.id === ev.calendarId);
  return cal?.color || '#0381FE';
}

export function occursOnDate(ev: CalendarEvent, targetDate: Date): boolean {
  if (ev.deleted) return false;
  const target = startOfDay(targetDate);
  const start = startOfDay(parseEventDate(ev.start, ev.allDay));
  const end = startOfDay(parseEventDate(ev.end || ev.start, ev.allDay));

  if (target < start) return false;
  const spanDays = Math.max(0, differenceInCalendarDays(end, start));

  if (ev.recurrence === 'none') {
    return target >= start && target <= end;
  }

  if (ev.recurrence === 'daily') {
    return true;
  }

  if (ev.recurrence === 'weekly') {
    const diff = differenceInCalendarDays(target, start);
    return diff >= 0 && diff % 7 <= spanDays;
  }

  if (ev.recurrence === 'monthly') {
    const dayMatches = target.getDate() === start.getDate();
    if (dayMatches) return true;
    if (spanDays > 0) {
      const diff = target.getDate() - start.getDate();
      return diff >= 0 && diff <= spanDays;
    }
    return false;
  }

  if (ev.recurrence === 'yearly') {
    return (
      target.getMonth() === start.getMonth() && target.getDate() === start.getDate()
    );
  }

  return isSameDay(target, start);
}

export function getEventsForDate(
  events: CalendarEvent[],
  calendars: CalendarAccount[],
  date: Date
): CalendarEvent[] {
  const visibleIds = new Set(calendars.filter((c) => c.visible).map((c) => c.id));
  return events
    .filter((ev) => !ev.deleted && visibleIds.has(ev.calendarId) && occursOnDate(ev, date))
    .sort((a, b) => {
      if (a.allDay && !b.allDay) return -1;
      if (!a.allDay && b.allDay) return 1;
      if (a.allDay && b.allDay) return a.title.localeCompare(b.title);
      return parseEventDate(a.start, false).getTime() - parseEventDate(b.start, false).getTime();
    });
}

export function getDDayLabel(dateStr: string, allDay: boolean): string {
  const today = startOfDay(new Date());
  const target = startOfDay(parseEventDate(dateStr, allDay));
  const diff = differenceInCalendarDays(target, today);
  if (diff === 0) return 'D-Day';
  if (diff > 0) return `D-${diff}`;
  return `D+${Math.abs(diff)}`;
}

export function formatEventTime(iso: string, timeFormat: '12h' | '24h'): string {
  const dt = parseISO(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return format(dt, timeFormat === '24h' ? 'HH:mm' : 'h:mm a');
}

export function formatEventTimeRange(ev: CalendarEvent, timeFormat: '12h' | '24h'): string {
  if (ev.allDay) return 'All day';
  const start = formatEventTime(ev.start, timeFormat);
  if (ev.type === 'reminder') return start;
  const end = formatEventTime(ev.end || ev.start, timeFormat);
  return end && end !== start ? `${start} – ${end}` : start;
}

export function formatRelativeSync(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return format(new Date(iso), 'MMM d, HH:mm');
}

export function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
