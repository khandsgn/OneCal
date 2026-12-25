import React from 'react';
import { format, isSameDay, isToday } from 'date-fns';
import { CalendarAccount, CalendarEvent } from '../types';
import {
  formatEventTimeRange,
  getEventColor,
  getEventsForDate,
  getWeekDays,
  parseEventDate,
} from '../lib/dateUtils';

interface WeekDayViewProps {
  mode: 'week' | 'day';
  currentDate: Date;
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  weekStart: 0 | 1;
  timeFormat: '12h' | '24h';
  showStickers: boolean;
  accentColor: string;
  onSelectSlot: (date: Date, hour: number) => void;
  onSelectEvent: (ev: CalendarEvent) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 56;

export const WeekDayView: React.FC<WeekDayViewProps> = ({
  mode,
  currentDate,
  events,
  calendars,
  weekStart,
  timeFormat,
  showStickers,
  accentColor,
  onSelectSlot,
  onSelectEvent,
}) => {
  const days = mode === 'week' ? getWeekDays(currentDate, weekStart) : [currentDate];
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const formatHour = (h: number) => {
    if (timeFormat === '24h') return `${String(h).padStart(2, '0')}:00`;
    if (h === 0) return '12 AM';
    if (h < 12) return `${h} AM`;
    if (h === 12) return '12 PM';
    return `${h - 12} PM`;
  };

  return (
    <div className="flex-1 flex flex-col rounded-[28px] bg-white dark:bg-[#17171A] shadow-oneui dark:shadow-oneui-dark border border-black/[0.03] dark:border-white/[0.05] overflow-hidden min-h-0">
      {/* Header Row */}
      <div
        className="grid border-b border-black/[0.05] dark:border-white/[0.06] shrink-0"
        style={{
          gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div className="flex items-end justify-center pb-2 text-[10px] font-semibold text-neutral-400">
          All day
        </div>
        {days.map((day) => {
          const today = isToday(day);
          const dow = day.getDay();
          const allDayEvs = getEventsForDate(events, calendars, day).filter((e) => e.allDay);
          return (
            <div
              key={day.toISOString()}
              className="flex flex-col items-center py-2.5 px-1 border-l border-black/[0.04] dark:border-white/[0.05]"
            >
              <span
                className={`text-[11px] font-semibold uppercase tracking-wide ${
                  dow === 0
                    ? 'text-[#E53935]'
                    : dow === 6
                      ? 'text-[#1E88E5]'
                      : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {format(day, 'EEE')}
              </span>
              <span
                className={`mt-1 h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  today ? 'text-white shadow-sm' : ''
                }`}
                style={today ? { backgroundColor: accentColor } : undefined}
              >
                {day.getDate()}
              </span>
              {allDayEvs.length > 0 && (
                <div className="w-full mt-1.5 flex flex-col gap-1">
                  {allDayEvs.map((ev) => {
                    const color = getEventColor(ev, calendars);
                    return (
                      <button
                        key={ev.id}
                        onClick={() => onSelectEvent(ev)}
                        className="w-full text-left truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
                        style={{ backgroundColor: color }}
                      >
                        {showStickers && ev.sticker ? `${ev.sticker} ` : ''}
                        {ev.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Scrollable Time Grid */}
      <div className="flex-1 overflow-y-auto relative">
        <div
          className="grid relative"
          style={{
            gridTemplateColumns: `64px repeat(${days.length}, minmax(0, 1fr))`,
            height: `${HOURS.length * HOUR_HEIGHT}px`,
          }}
        >
          {/* Time Labels Column */}
          <div className="relative">
            {HOURS.map((h) => (
              <div
                key={h}
                className="text-[11px] text-neutral-400 font-medium text-right pr-2.5 -mt-2"
                style={{ height: `${HOUR_HEIGHT}px` }}
              >
                {h === 0 ? '' : formatHour(h)}
              </div>
            ))}
          </div>

          {/* Day Columns */}
          {days.map((day) => {
            const timedEvents = getEventsForDate(events, calendars, day).filter(
              (e) => !e.allDay
            );
            const showNowLine = isSameDay(day, now);

            return (
              <div
                key={day.toISOString()}
                className="relative border-l border-black/[0.04] dark:border-white/[0.05]"
              >
                {HOURS.map((h) => (
                  <div
                    key={h}
                    onClick={() => onSelectSlot(day, h)}
                    className="border-b border-black/[0.04] dark:border-white/[0.04] hover:bg-blue-500/[0.03] cursor-pointer transition-colors"
                    style={{ height: `${HOUR_HEIGHT}px` }}
                  />
                ))}

                {/* Current time indicator */}
                {showNowLine && (
                  <div
                    className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                    style={{ top: `${(nowMinutes / 60) * HOUR_HEIGHT}px` }}
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E53935] -ml-[5px]" />
                    <div className="flex-1 h-[2px] bg-[#E53935]" />
                  </div>
                )}

                {/* Timed Events */}
                {timedEvents.map((ev) => {
                  const start = parseEventDate(ev.start, false);
                  const end = parseEventDate(ev.end || ev.start, false);
                  const startMin = start.getHours() * 60 + start.getMinutes();
                  let durationMin = Math.round((end.getTime() - start.getTime()) / 60000);
                  if (durationMin < 30 || Number.isNaN(durationMin)) durationMin = 45;
                  const top = (startMin / 60) * HOUR_HEIGHT;
                  const height = Math.max(26, (durationMin / 60) * HOUR_HEIGHT - 2);
                  const color = getEventColor(ev, calendars);

                  return (
                    <button
                      key={ev.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(ev);
                      }}
                      className={`absolute left-1 right-1 z-10 rounded-xl px-2 py-1 text-left overflow-hidden shadow-sm border transition hover:brightness-95 dark:hover:brightness-110 ${
                        ev.completed ? 'opacity-50 line-through' : ''
                      }`}
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        backgroundColor: `${color}26`,
                        borderColor: `${color}55`,
                      }}
                    >
                      <div
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <div className="pl-1.5 flex items-center gap-1 text-xs font-semibold truncate text-neutral-900 dark:text-neutral-100">
                        {showStickers && ev.sticker && <span>{ev.sticker}</span>}
                        <span className="truncate">{ev.title}</span>
                      </div>
                      {height >= 38 && (
                        <div className="pl-1.5 text-[10px] font-medium text-neutral-600 dark:text-neutral-300 truncate">
                          {formatEventTimeRange(ev, timeFormat)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
