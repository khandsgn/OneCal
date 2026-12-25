import React, { useState } from 'react';
import { format } from 'date-fns';
import {
  Bell,
  Clock,
  Flag,
  Link as LinkIcon,
  MapPin,
  Repeat,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarAccount,
  CalendarEvent,
  ONE_UI_COLORS,
  RecurrenceRule,
  STICKER_CATEGORIES,
} from '../types';
import { toLocalDateTimeInput } from '../lib/dateUtils';

interface EventModalProps {
  initialEvent: CalendarEvent | null;
  defaultDate: Date;
  defaultHour?: number;
  calendars: CalendarAccount[];
  accentColor: string;
  onSave: (ev: CalendarEvent) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  initialEvent,
  defaultDate,
  defaultHour = 10,
  calendars,
  accentColor,
  onSave,
  onDelete,
  onClose,
}) => {
  const isNew = !initialEvent;
  const editableCalendars = calendars.filter((c) => !c.readOnly);
  const fallbackCalId = editableCalendars[0]?.id || calendars[0]?.id || 'my-calendar';

  const makeDefaultStart = () => {
    const d = new Date(defaultDate);
    d.setHours(defaultHour, 0, 0, 0);
    return d.toISOString();
  };
  const makeDefaultEnd = () => {
    const d = new Date(defaultDate);
    d.setHours(Math.min(23, defaultHour + 1), 0, 0, 0);
    return d.toISOString();
  };

  const [type, setType] = useState<'event' | 'reminder'>(initialEvent?.type || 'event');
  const [title, setTitle] = useState(initialEvent?.title || '');
  const [allDay, setAllDay] = useState(initialEvent?.allDay || false);
  const [startDate, setStartDate] = useState(
    initialEvent
      ? initialEvent.allDay
        ? initialEvent.start.slice(0, 10)
        : initialEvent.start.slice(0, 10)
      : format(defaultDate, 'yyyy-MM-dd')
  );
  const [endDate, setEndDate] = useState(
    initialEvent
      ? (initialEvent.end || initialEvent.start).slice(0, 10)
      : format(defaultDate, 'yyyy-MM-dd')
  );
  const [startDateTime, setStartDateTime] = useState(
    initialEvent && !initialEvent.allDay
      ? toLocalDateTimeInput(initialEvent.start)
      : toLocalDateTimeInput(makeDefaultStart())
  );
  const [endDateTime, setEndDateTime] = useState(
    initialEvent && !initialEvent.allDay
      ? toLocalDateTimeInput(initialEvent.end || initialEvent.start)
      : toLocalDateTimeInput(makeDefaultEnd())
  );
  const [calendarId, setCalendarId] = useState(initialEvent?.calendarId || fallbackCalId);
  const [colorOverride, setColorOverride] = useState(initialEvent?.colorOverride || '');
  const [sticker, setSticker] = useState(initialEvent?.sticker || '');
  const [stickerOpen, setStickerOpen] = useState(false);
  const [recurrence, setRecurrence] = useState<RecurrenceRule>(
    initialEvent?.recurrence || 'none'
  );
  const [alertMinutes, setAlertMinutes] = useState<number | null>(
    initialEvent ? initialEvent.alertMinutes : 10
  );
  const [isDDay, setIsDDay] = useState(Boolean(initialEvent?.isDDay));
  const [location, setLocation] = useState(initialEvent?.location || '');
  const [url, setUrl] = useState(initialEvent?.url || '');
  const [description, setDescription] = useState(initialEvent?.description || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const startVal = allDay
      ? startDate
      : new Date(startDateTime).toISOString();
    const endVal = allDay
      ? endDate >= startDate
        ? endDate
        : startDate
      : new Date(endDateTime).getTime() >= new Date(startDateTime).getTime()
        ? new Date(endDateTime).toISOString()
        : startVal;

    const ev: CalendarEvent = {
      id: initialEvent?.id || crypto.randomUUID(),
      uid: initialEvent?.uid || `${crypto.randomUUID()}@samsung-calendar-desktop`,
      calendarId,
      type,
      title: title.trim(),
      start: startVal,
      end: endVal,
      allDay,
      location: location.trim() || undefined,
      description: description.trim() || undefined,
      url: url.trim() || undefined,
      sticker: sticker || undefined,
      colorOverride: colorOverride || undefined,
      recurrence,
      alertMinutes,
      isDDay,
      completed: initialEvent?.completed || false,
      updatedAt: new Date().toISOString(),
      remoteHref: initialEvent?.remoteHref,
      remoteId: initialEvent?.remoteId,
      etag: initialEvent?.etag,
    };

    onSave(ev);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-lg max-h-[90vh] flex flex-col rounded-[28px] bg-white dark:bg-[#1C1C20] shadow-oneui-lg border border-black/5 dark:border-white/10 overflow-hidden"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
          <div className="flex items-center gap-1 bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-full">
            <button
              type="button"
              onClick={() => setType('event')}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                type === 'event'
                  ? 'bg-white dark:bg-[#2F2F36] shadow-sm text-neutral-900 dark:text-white'
                  : 'text-neutral-500'
              }`}
            >
              Event
            </button>
            <button
              type="button"
              onClick={() => setType('reminder')}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                type === 'reminder'
                  ? 'bg-white dark:bg-[#2F2F36] shadow-sm text-neutral-900 dark:text-white'
                  : 'text-neutral-500'
              }`}
            >
              Reminder
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-2 space-y-3.5">
          {/* Title + Sticker Picker */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setStickerOpen((v) => !v)}
                className="h-11 w-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] flex items-center justify-center text-xl hover:bg-black/[0.08] dark:hover:bg-white/[0.12] transition"
                title="Add sticker"
              >
                {sticker || <Smile className="h-5 w-5 text-neutral-400" />}
              </button>
              {stickerOpen && (
                <div className="animate-modal-in absolute left-0 top-12 z-50 w-72 rounded-2xl bg-white dark:bg-[#242429] shadow-oneui-lg border border-black/10 dark:border-white/10 p-3 max-h-64 overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-neutral-500">Stickers</span>
                    {sticker && (
                      <button
                        type="button"
                        onClick={() => {
                          setSticker('');
                          setStickerOpen(false);
                        }}
                        className="text-[11px] text-red-500 font-medium"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {Object.entries(STICKER_CATEGORIES).map(([cat, emojis]) => (
                    <div key={cat} className="mb-2">
                      <div className="text-[10px] font-semibold text-neutral-400 mb-1">
                        {cat}
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {emojis.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setSticker(em);
                              setStickerOpen(false);
                            }}
                            className="h-9 w-9 rounded-xl text-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <input
              type="text"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'event' ? 'Title' : 'Reminder title'}
              className="flex-1 h-11 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {/* All-day & Date/Time */}
          <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <Clock className="h-4 w-4 text-neutral-500" />
                <span>All day</span>
              </div>
              <button
                type="button"
                onClick={() => setAllDay((v) => !v)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                  allDay ? '' : 'bg-neutral-300 dark:bg-neutral-600'
                }`}
                style={allDay ? { backgroundColor: accentColor } : undefined}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    allDay ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {allDay ? (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] font-medium text-neutral-500 space-y-1">
                  <span>Start date</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value > endDate) setEndDate(e.target.value);
                    }}
                    className="w-full rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                </label>
                <label className="text-[11px] font-medium text-neutral-500 space-y-1">
                  <span>End date</span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] font-medium text-neutral-500 space-y-1">
                  <span>Start</span>
                  <input
                    type="datetime-local"
                    value={startDateTime}
                    onChange={(e) => setStartDateTime(e.target.value)}
                    className="w-full rounded-xl bg-white dark:bg-[#1A1A1E] px-2.5 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                </label>
                <label className="text-[11px] font-medium text-neutral-500 space-y-1">
                  <span>End</span>
                  <input
                    type="datetime-local"
                    value={endDateTime}
                    onChange={(e) => setEndDateTime(e.target.value)}
                    className="w-full rounded-xl bg-white dark:bg-[#1A1A1E] px-2.5 py-2 text-xs outline-none border border-black/5 dark:border-white/10"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Calendar & Color Tag */}
          <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-neutral-500">Calendar</span>
              <select
                value={calendarId}
                onChange={(e) => setCalendarId(e.target.value)}
                className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs font-medium outline-none border border-black/5 dark:border-white/10"
              >
                {editableCalendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-500">Color</span>
              <div className="flex items-center gap-1.5">
                {ONE_UI_COLORS.slice(0, 8).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColorOverride(colorOverride === c ? '' : c)}
                    className={`h-5 w-5 rounded-full transition ${
                      colorOverride === c
                        ? 'ring-2 ring-offset-2 ring-neutral-500 dark:ring-offset-[#232328]'
                        : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Alert, Repeat, D-Day */}
          <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Bell className="h-4 w-4 text-neutral-500" />
                <span>Notification</span>
              </div>
              <select
                value={alertMinutes === null ? 'none' : String(alertMinutes)}
                onChange={(e) =>
                  setAlertMinutes(e.target.value === 'none' ? null : Number(e.target.value))
                }
                className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs outline-none border border-black/5 dark:border-white/10"
              >
                <option value="none">None</option>
                <option value="0">At start time</option>
                <option value="10">10 minutes before</option>
                <option value="30">30 minutes before</option>
                <option value="60">1 hour before</option>
                <option value="1440">1 day before</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Repeat className="h-4 w-4 text-neutral-500" />
                <span>Repeat</span>
              </div>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="rounded-xl bg-white dark:bg-[#1A1A1E] px-3 py-1.5 text-xs outline-none border border-black/5 dark:border-white/10"
              >
                <option value="none">Don’t repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Flag className="h-4 w-4 text-[#EC4899]" />
                <span>Show D-Day countdown badge</span>
              </div>
              <button
                type="button"
                onClick={() => setIsDDay((v) => !v)}
                className={`w-10 h-5 rounded-full transition-colors p-0.5 flex items-center ${
                  isDDay ? 'bg-[#EC4899]' : 'bg-neutral-300 dark:bg-neutral-600'
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                    isDDay ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Location, URL, Notes */}
          <div className="rounded-2xl bg-[#F6F6F9] dark:bg-[#232328] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location"
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>
            <div className="h-px bg-black/[0.05] dark:bg-white/[0.06]" />
            <div className="flex items-center gap-2">
              <LinkIcon className="h-4 w-4 text-neutral-400 shrink-0" />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="URL (optional)"
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>
            <div className="h-px bg-black/[0.05] dark:bg-white/[0.06]" />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes"
              className="w-full bg-transparent text-xs outline-none resize-none"
            />
          </div>
        </div>

        {/* Bottom Action Buttons (Samsung One UI Cancel / Save) */}
        <div className="px-5 py-3.5 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
          {!isNew ? (
            <button
              type="button"
              onClick={() => onDelete(initialEvent!.id)}
              className="h-10 px-3.5 rounded-full text-red-500 hover:bg-red-500/10 flex items-center gap-1.5 text-xs font-semibold transition"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-5 rounded-full text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-6 rounded-full text-sm font-semibold text-white shadow-sm hover:brightness-105 transition"
              style={{ backgroundColor: accentColor }}
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
