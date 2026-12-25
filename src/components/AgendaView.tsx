import React from 'react';
import { addDays, format, isToday, startOfDay } from 'date-fns';
import { CheckCircle2, Circle, MapPin, Repeat } from 'lucide-react';
import { CalendarAccount, CalendarEvent } from '../types';
import {
  formatEventTimeRange,
  getDDayLabel,
  getEventColor,
  getEventsForDate,
} from '../lib/dateUtils';

interface AgendaViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  timeFormat: '12h' | '24h';
  showStickers: boolean;
  accentColor: string;
  onSelectEvent: (ev: CalendarEvent) => void;
  onToggleComplete: (ev: CalendarEvent) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  currentDate,
  events,
  calendars,
  timeFormat,
  showStickers,
  accentColor,
  onSelectEvent,
  onToggleComplete,
}) => {
  const start = startOfDay(currentDate);
  const daysWithEvents: Array<{ date: Date; items: CalendarEvent[] }> = [];

  for (let i = -7; i < 60; i++) {
    const d = addDays(start, i);
    const items = getEventsForDate(events, calendars, d);
    if (items.length > 0) {
      daysWithEvents.push({ date: d, items });
    }
  }

  return (
    <div className="flex-1 overflow-y-auto pr-1 pb-6">
      <div className="max-w-3xl mx-auto flex flex-col gap-3">
        {daysWithEvents.length === 0 ? (
          <div className="rounded-[28px] bg-white dark:bg-[#17171A] p-12 text-center shadow-oneui dark:shadow-oneui-dark">
            <div className="text-4xl mb-3">🗓️</div>
            <h3 className="text-base font-bold">No upcoming events</h3>
            <p className="text-sm text-neutral-500 mt-1">
              Click “Add event” to create your first schedule item.
            </p>
          </div>
        ) : (
          daysWithEvents.map(({ date, items }) => {
            const today = isToday(date);
            const dow = date.getDay();
            return (
              <div
                key={date.toISOString()}
                className="rounded-[24px] bg-white dark:bg-[#17171A] p-4 shadow-oneui dark:shadow-oneui-dark border border-black/[0.03] dark:border-white/[0.05]"
              >
                <div className="flex items-center gap-3 mb-3 px-1">
                  <span
                    className={`h-10 w-10 rounded-2xl flex items-center justify-center text-base font-bold ${
                      today
                        ? 'text-white shadow-sm'
                        : 'bg-black/[0.04] dark:bg-white/[0.06]'
                    } ${
                      !today && dow === 0
                        ? 'text-[#E53935]'
                        : !today && dow === 6
                          ? 'text-[#1E88E5]'
                          : ''
                    }`}
                    style={today ? { backgroundColor: accentColor } : undefined}
                  >
                    {format(date, 'd')}
                  </span>
                  <div>
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span>{format(date, 'EEEE')}</span>
                      {today && (
                        <span
                          className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: accentColor }}
                        >
                          Today
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {format(date, 'MMMM yyyy')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {items.map((ev) => {
                    const color = getEventColor(ev, calendars);
                    return (
                      <div
                        key={ev.id}
                        onClick={() => onSelectEvent(ev)}
                        className="flex items-center gap-3 rounded-2xl bg-[#F6F6F9] dark:bg-[#222227] px-3.5 py-2.5 cursor-pointer hover:brightness-[0.98] dark:hover:bg-[#2A2A31] transition"
                      >
                        {ev.type === 'reminder' ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleComplete(ev);
                            }}
                            style={{ color }}
                            className="shrink-0"
                          >
                            {ev.completed ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                        ) : (
                          <span
                            className="h-7 w-1 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                        )}

                        <div className="w-24 shrink-0 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                          {formatEventTimeRange(ev, timeFormat)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {showStickers && ev.sticker && <span>{ev.sticker}</span>}
                            <span
                              className={`text-sm font-semibold truncate ${
                                ev.completed ? 'line-through opacity-50' : ''
                              }`}
                            >
                              {ev.title}
                            </span>
                            {ev.recurrence !== 'none' && (
                              <Repeat className="h-3 w-3 text-neutral-400 shrink-0" />
                            )}
                          </div>
                          {ev.location && (
                            <div className="flex items-center gap-1 text-[11px] text-neutral-500 mt-0.5 truncate">
                              <MapPin className="h-3 w-3" />
                              <span className="truncate">{ev.location}</span>
                            </div>
                          )}
                        </div>

                        {ev.isDDay && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EC4899] text-white shrink-0">
                            {getDDayLabel(ev.start, ev.allDay)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
