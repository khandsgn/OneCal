import React from 'react';
import {
  addDays,
  endOfMonth,
  endOfWeek,
  getWeek,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarAccount, CalendarEvent } from '../types';
import {
  getDDayLabel,
  getEventColor,
  getEventsForDate,
} from '../lib/dateUtils';

interface MonthViewProps {
  currentDate: Date;
  selectedDate: Date;
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  weekStart: 0 | 1;
  showWeekNumbers: boolean;
  showStickers: boolean;
  highlightShortEvents?: boolean;
  accentColor: string;
  onSelectDate: (d: Date) => void;
  onDoubleClickDate: (d: Date) => void;
  onSelectEvent: (ev: CalendarEvent) => void;
}

function getSmartMonthDays(monthDate: Date, weekStart: 0 | 1): Date[] {
  const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: weekStart });
  const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: weekStart });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export const MonthView: React.FC<MonthViewProps> = ({
  currentDate,
  selectedDate,
  events,
  calendars,
  weekStart,
  showWeekNumbers,
  showStickers,
  highlightShortEvents = true,
  accentColor,
  onSelectDate,
  onDoubleClickDate,
  onSelectEvent,
}) => {
  const days = getSmartMonthDays(currentDate, weekStart);
  const numRows = days.length / 7;
  const weekdayNames =
    weekStart === 1
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="flex-1 flex flex-col rounded-[28px] bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-2xl border border-black/[0.06] dark:border-white/[0.09] shadow-sm overflow-hidden min-h-0 px-2 pb-2">
      {/* Weekday Header Row */}
      <div
        className={`grid ${
          showWeekNumbers ? 'grid-cols-[26px_repeat(7,minmax(0,1fr))]' : 'grid-cols-7'
        } pt-3.5 pb-2.5 shrink-0`}
      >
        {showWeekNumbers && (
          <div className="text-[10px] font-medium text-neutral-500 text-center" />
        )}
        {weekdayNames.map((name, i) => {
          const dow = weekStart === 1 ? (i + 1) % 7 : i;
          return (
            <div
              key={name}
              className={`text-[12px] font-semibold text-center tracking-wide ${
                dow === 0
                  ? 'text-[#FF6B6B]'
                  : dow === 6
                    ? 'text-[#6CA8FF]'
                    : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {name}
            </div>
          );
        })}
      </div>

      {/* One UI 8 Month Grid with optional Full-Day Soft Shading */}
      <div
        className="flex-1 grid min-h-0"
        style={{ gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: numRows }, (_, rowIdx) => {
          const rowDays = days.slice(rowIdx * 7, rowIdx * 7 + 7);
          return (
            <div
              key={rowIdx}
              className={`grid ${
                showWeekNumbers
                  ? 'grid-cols-[26px_repeat(7,minmax(0,1fr))]'
                  : 'grid-cols-7'
              } border-t border-black/[0.055] dark:border-white/[0.07] min-h-0`}
            >
              {showWeekNumbers && (
                <div className="flex items-start justify-center pt-2 text-[10px] font-medium text-neutral-500">
                  {getWeek(rowDays[0], { weekStartsOn: weekStart })}
                </div>
              )}

              {rowDays.map((day) => {
                const inMonth = isSameMonth(day, currentDate);
                const today = isToday(day);
                const selected = isSameDay(day, selectedDate);
                const dow = day.getDay();
                const dayEvents = getEventsForDate(events, calendars, day);
                const visibleEvents = dayEvents.slice(0, 4);
                const extraCount = dayEvents.length - visibleEvents.length;
                const firstEventColor =
                  dayEvents.length > 0 ? getEventColor(dayEvents[0], calendars) : null;

                // One UI 8.5 soft full-day cell shading when events exist
                const dayShadeStyle =
                  highlightShortEvents && firstEventColor && inMonth && !selected
                    ? { backgroundColor: `${firstEventColor}11` }
                    : undefined;

                return (
                  <div
                    key={day.toISOString()}
                    onClick={() => onSelectDate(day)}
                    onDoubleClick={() => onDoubleClickDate(day)}
                    style={dayShadeStyle}
                    className={`relative flex flex-col px-1.5 pt-1.5 pb-1.5 m-[2px] rounded-[16px] cursor-pointer overflow-hidden transition-all ${
                      selected
                        ? 'bg-black/[0.06] dark:bg-white/[0.09] ring-1 ring-black/[0.1] dark:ring-white/[0.18]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.045]'
                    } ${!inMonth ? 'opacity-30' : ''}`}
                  >
                    {/* Centered Date Number */}
                    <div className="flex items-center justify-center mb-1.5 shrink-0">
                      <span
                        className={`inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-full text-[12.5px] leading-none tabular-nums transition ${
                          today
                            ? 'text-white font-bold shadow-sm'
                            : selected
                              ? 'bg-black/10 dark:bg-white/20 font-bold text-neutral-900 dark:text-white'
                              : dow === 0
                                ? 'text-[#FF6B6B] font-medium'
                                : dow === 6
                                  ? 'text-[#6CA8FF] font-medium'
                                  : 'text-neutral-800 dark:text-neutral-200 font-medium'
                        }`}
                        style={today ? { backgroundColor: accentColor } : undefined}
                      >
                        {day.getDate()}
                      </span>
                    </div>

                    {/* One UI 8 Capsule Event Pills */}
                    <div className="flex flex-col gap-[3px] min-h-0 overflow-hidden">
                      {visibleEvents.map((ev) => {
                        const color = getEventColor(ev, calendars);
                        const isSolid = ev.allDay && ev.type === 'event';
                        return (
                          <button
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectEvent(ev);
                            }}
                            className={`w-full text-left flex items-center gap-1 rounded-full px-2 py-[2.5px] text-[10.5px] font-medium leading-[1.2] truncate transition hover:brightness-110 ${
                              ev.completed ? 'line-through opacity-50' : ''
                            }`}
                            style={{
                              backgroundColor: isSolid ? color : `${color}2C`,
                              color: isSolid ? '#FFFFFF' : undefined,
                            }}
                            title={ev.title}
                          >
                            {!isSolid && (
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                            )}
                            {showStickers && ev.sticker && (
                              <span className="text-[10px] leading-none shrink-0">
                                {ev.sticker}
                              </span>
                            )}
                            <span
                              className={`truncate ${
                                isSolid
                                  ? 'text-white'
                                  : 'text-neutral-900 dark:text-neutral-100'
                              }`}
                            >
                              {ev.title}
                            </span>
                            {ev.isDDay && (
                              <span
                                className={`ml-auto text-[9px] font-bold shrink-0 ${
                                  isSolid ? 'text-white/95' : 'opacity-85'
                                }`}
                              >
                                {getDDayLabel(ev.start, ev.allDay)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {extraCount > 0 && (
                        <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 text-center leading-tight pt-0.5">
                          +{extraCount}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
