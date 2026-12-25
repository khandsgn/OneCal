import React, { useState } from 'react';
import { format, isToday } from 'date-fns';
import { ArrowUp, CheckCircle2, Circle, MapPin, Plus } from 'lucide-react';
import { CalendarAccount, CalendarEvent } from '../types';
import {
  formatEventTimeRange,
  getDDayLabel,
  getEventColor,
  getEventsForDate,
} from '../lib/dateUtils';

interface DayDetailDrawerProps {
  selectedDate: Date;
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  timeFormat: '12h' | '24h';
  accentColor: string;
  width?: number;
  onSelectEvent: (ev: CalendarEvent) => void;
  onToggleComplete: (ev: CalendarEvent) => void;
  onQuickAdd: (title: string, date: Date) => void;
  onOpenFullCreate: (date: Date) => void;
}

export const DayDetailDrawer: React.FC<DayDetailDrawerProps> = ({
  selectedDate,
  events,
  calendars,
  timeFormat,
  accentColor,
  width = 300,
  onSelectEvent,
  onToggleComplete,
  onQuickAdd,
  onOpenFullCreate,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const dayEvents = getEventsForDate(events, calendars, selectedDate);
  const dow = selectedDate.getDay();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    onQuickAdd(quickTitle.trim(), selectedDate);
    setQuickTitle('');
  };

  return (
    <aside
      style={{ width: `${width}px` }}
      className="hidden lg:flex shrink-0 flex-col rounded-[28px] bg-white/75 dark:bg-[#16161B]/75 backdrop-blur-2xl border border-black/[0.06] dark:border-white/[0.09] shadow-sm overflow-hidden"
    >
      {/* Exact Samsung Calendar Day Sheet Header */}
      <div className="px-5 pt-5 pb-3.5">
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span
              className={`text-[28px] font-bold leading-none tracking-tight ${
                dow === 0 ? 'text-[#FF5C5C]' : dow === 6 ? 'text-[#5CA0FF]' : ''
              }`}
            >
              {format(selectedDate, 'd')}
            </span>
            <span className="text-[18px] font-semibold text-neutral-800 dark:text-neutral-100">
              {format(selectedDate, 'EEE')}
            </span>
            <span className="text-[12px] text-neutral-500 ml-0.5">
              {format(selectedDate, 'MMM yyyy')}
            </span>
          </div>
          {isToday(selectedDate) && (
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
              Today
            </span>
          )}
        </div>
      </div>

      {/* Events List */}
      <div className="flex-1 overflow-y-auto px-3.5 pb-3 flex flex-col gap-2">
        {dayEvents.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
            <p className="text-[13.5px] font-medium text-neutral-500 dark:text-neutral-400">
              No events
            </p>
          </div>
        ) : (
          dayEvents.map((ev) => {
            const color = getEventColor(ev, calendars);
            return (
              <div
                key={ev.id}
                onClick={() => onSelectEvent(ev)}
                className="flex items-start gap-3 rounded-[18px] bg-black/[0.03] dark:bg-[#232326] px-3.5 py-3 cursor-pointer hover:bg-black/[0.06] dark:hover:bg-[#2B2B2F] transition"
              >
                {ev.type === 'reminder' ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(ev);
                    }}
                    className="mt-0.5 shrink-0"
                    style={{ color }}
                  >
                    {ev.completed ? (
                      <CheckCircle2 className="h-[18px] w-[18px]" />
                    ) : (
                      <Circle className="h-[18px] w-[18px]" />
                    )}
                  </button>
                ) : (
                  <span
                    className="mt-1 h-7 w-[3.5px] rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {ev.sticker && <span className="text-sm leading-none">{ev.sticker}</span>}
                    <span
                      className={`text-[14px] font-semibold truncate leading-snug ${
                        ev.completed ? 'line-through opacity-50' : ''
                      }`}
                    >
                      {ev.title}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12px] text-neutral-500 dark:text-neutral-400">
                    {formatEventTimeRange(ev, timeFormat)}
                  </div>
                  {ev.location && (
                    <div className="flex items-center gap-1 mt-1 text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{ev.location}</span>
                    </div>
                  )}
                  {ev.isDDay && (
                    <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EC4899]/20 text-[#FF5C8D]">
                      {getDDayLabel(ev.start, ev.allDay)}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Exact Samsung Calendar Quick-Add Pill */}
      <form onSubmit={handleSubmit} className="p-3.5 pt-2">
        <div className="h-11 rounded-full bg-black/[0.05] dark:bg-[#27272B] pl-4 pr-1.5 flex items-center gap-2 focus-within:ring-1 focus-within:ring-neutral-400 dark:focus-within:ring-white/30">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={`Add event on ${format(selectedDate, 'd MMM')}`}
            className="flex-1 min-w-0 bg-transparent text-[13px] outline-none placeholder:text-neutral-500"
          />
          <button
            type={quickTitle.trim() ? 'submit' : 'button'}
            onClick={() => {
              if (!quickTitle.trim()) onOpenFullCreate(selectedDate);
            }}
            className="h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition"
            style={{
              backgroundColor: quickTitle.trim() ? accentColor : 'rgba(128,128,136,0.22)',
              color: quickTitle.trim() ? '#FFFFFF' : undefined,
            }}
            title={quickTitle.trim() ? 'Save quick event' : 'Open event editor'}
          >
            {quickTitle.trim() ? (
              <ArrowUp className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4 opacity-80" />
            )}
          </button>
        </div>
      </form>
    </aside>
  );
};
