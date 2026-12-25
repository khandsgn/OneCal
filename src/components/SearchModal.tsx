import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Search, X } from 'lucide-react';
import { CalendarAccount, CalendarEvent } from '../types';
import { getEventColor, parseEventDate } from '../lib/dateUtils';

interface SearchModalProps {
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  onClose: () => void;
  onSelectEvent: (ev: CalendarEvent) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  events,
  calendars,
  onClose,
  onSelectEvent,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = events.filter((e) => !e.deleted);
    if (!q) return active.slice(0, 12);
    return active.filter((ev) => {
      const calName = calendars.find((c) => c.id === ev.calendarId)?.name || '';
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.location || '').toLowerCase().includes(q) ||
        (ev.description || '').toLowerCase().includes(q) ||
        calName.toLowerCase().includes(q)
      );
    });
  }, [query, events, calendars]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-lg rounded-[28px] bg-white dark:bg-[#1C1C20] shadow-oneui-lg border border-black/5 dark:border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
          <Search className="h-5 w-5 text-neutral-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, reminders, locations..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 flex flex-col gap-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-400">
              No matching events found.
            </div>
          ) : (
            results.map((ev) => {
              const color = getEventColor(ev, calendars);
              const dt = parseEventDate(ev.start, ev.allDay);
              return (
                <button
                  key={ev.id}
                  onClick={() => {
                    onSelectEvent(ev);
                    onClose();
                  }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition"
                >
                  <span
                    className="h-7 w-1 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                      {ev.sticker && <span>{ev.sticker}</span>}
                      <span className="truncate">{ev.title}</span>
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {format(dt, 'EEE, MMM d, yyyy')}
                      {ev.location ? ` • ${ev.location}` : ''}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
