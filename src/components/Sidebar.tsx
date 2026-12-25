import React, { useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  Check,
  Columns3,
  LayoutGrid,
  List,
  Plus,
  Settings,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  CalendarAccount,
  CalendarEvent,
  ONE_UI_COLORS,
  SyncStatus,
  ViewMode,
} from '../types';
import { formatRelativeSync, getDDayLabel } from '../lib/dateUtils';

interface SidebarProps {
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  calendars: CalendarAccount[];
  events: CalendarEvent[];
  accentColor: string;
  syncStatus: SyncStatus;
  onToggleCalendar: (id: string) => void;
  onAddCalendar: (name: string, color: string) => void;
  onDeleteCalendar: (id: string) => void;
  onOpenSettings: (tab?: 'sync' | 'display' | 'data') => void;
  onSelectEvent: (ev: CalendarEvent) => void;
}

const VIEW_ITEMS: Array<{ id: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'year', label: 'Year', icon: LayoutGrid },
  { id: 'month', label: 'Month', icon: CalendarDays },
  { id: 'week', label: 'Week', icon: CalendarRange },
  { id: 'day', label: 'Day', icon: Columns3 },
  { id: 'agenda', label: 'List', icon: List },
];

export const Sidebar: React.FC<SidebarProps> = ({
  view,
  onViewChange,
  calendars,
  events,
  accentColor,
  syncStatus,
  onToggleCalendar,
  onAddCalendar,
  onDeleteCalendar,
  onOpenSettings,
  onSelectEvent,
}) => {
  const [addingCal, setAddingCal] = useState(false);
  const [newCalName, setNewCalName] = useState('');
  const [newCalColor, setNewCalColor] = useState(ONE_UI_COLORS[0]);

  const dDayEvents = events.filter((ev) => !ev.deleted && ev.isDDay).slice(0, 3);

  const handleAddCalendar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCalName.trim()) return;
    onAddCalendar(newCalName.trim(), newCalColor);
    setNewCalName('');
    setAddingCal(false);
  };

  return (
    <aside className="w-[228px] shrink-0 flex flex-col rounded-[28px] bg-white/75 dark:bg-[#16161B]/75 backdrop-blur-2xl p-3 overflow-y-auto border border-black/[0.06] dark:border-white/[0.09] shadow-sm">
      {/* Top-right Settings gear (authentic Samsung Calendar drawer header) */}
      <div className="flex items-center justify-end px-1 mb-1">
        <button
          onClick={() => onOpenSettings('display')}
          className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition"
          title="Calendar settings"
        >
          <Settings className="h-[19px] w-[19px] opacity-80" />
        </button>
      </div>

      {/* View Switcher List (Year / Month / Week / Day / List) */}
      <nav className="flex flex-col gap-0.5 mb-3">
        {VIEW_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              onClick={() => onViewChange(id)}
              className={`h-11 px-3.5 rounded-[16px] flex items-center gap-3.5 text-[14px] transition ${
                active
                  ? 'bg-black/[0.07] dark:bg-[#2C2C30] font-semibold text-neutral-950 dark:text-white'
                  : 'font-normal text-neutral-700 dark:text-neutral-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="h-[18px] w-[18px] opacity-85" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="h-px bg-black/[0.07] dark:bg-white/[0.08] mx-3 my-2" />

      {/* Calendars Checklist (circular One UI checkboxes) */}
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
          My calendars
        </span>
        <button
          onClick={() => setAddingCal((v) => !v)}
          className="h-6 w-6 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-neutral-500"
          title="Add calendar"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-col gap-0.5">
        {calendars.map((cal) => (
          <div
            key={cal.id}
            className="group flex items-center justify-between rounded-[14px] px-3 py-2 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition"
          >
            <button
              onClick={() => onToggleCalendar(cal.id)}
              className="flex items-center gap-3 flex-1 text-left min-w-0"
            >
              <span
                className="h-[18px] w-[18px] rounded-full shrink-0 flex items-center justify-center border-[1.8px] transition"
                style={{
                  backgroundColor: cal.visible ? cal.color : 'transparent',
                  borderColor: cal.color,
                }}
              >
                {cal.visible && <Check className="h-3 w-3 text-white stroke-[3]" />}
              </span>
              <span className="text-[13.5px] font-medium truncate">{cal.name}</span>
            </button>
            {cal.id !== 'my-calendar' && (
              <button
                onClick={() => onDeleteCalendar(cal.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:text-red-500 transition"
                title="Remove calendar"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {addingCal && (
        <form onSubmit={handleAddCalendar} className="mt-2 mx-2 p-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] space-y-2">
          <input
            type="text"
            autoFocus
            value={newCalName}
            onChange={(e) => setNewCalName(e.target.value)}
            placeholder="Calendar name"
            className="w-full rounded-xl bg-white dark:bg-[#1E1E21] px-2.5 py-1.5 text-xs outline-none"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {ONE_UI_COLORS.slice(0, 7).map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setNewCalColor(c)}
                className={`h-4 w-4 rounded-full ${
                  newCalColor === c ? 'ring-2 ring-offset-1 ring-neutral-400' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex justify-end gap-1">
            <button
              type="button"
              onClick={() => setAddingCal(false)}
              className="px-2 py-1 rounded-lg text-[11px] text-neutral-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white"
              style={{ backgroundColor: accentColor }}
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Optional D-Day compact list */}
      {dDayEvents.length > 0 && (
        <>
          <div className="h-px bg-black/[0.07] dark:bg-white/[0.08] mx-3 my-2.5" />
          <div className="px-3 py-1 text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Countdowns
          </div>
          <div className="flex flex-col gap-0.5">
            {dDayEvents.map((ev) => (
              <button
                key={ev.id}
                onClick={() => onSelectEvent(ev)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-left transition"
              >
                <span className="text-[12.5px] font-medium truncate">
                  {ev.sticker ? `${ev.sticker} ` : ''}
                  {ev.title}
                </span>
                <span className="text-[11px] font-bold text-[#FF5C8D] shrink-0">
                  {getDDayLabel(ev.start, ev.allDay)}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Manage Calendars / Sync Footer (exact One UI pill button style) */}
      <div className="mt-auto pt-3 flex flex-col gap-2 px-1">
        <button
          onClick={() => onOpenSettings('sync')}
          className="w-full h-10 rounded-full bg-black/[0.06] dark:bg-[#2A2A2E] hover:bg-black/[0.1] dark:hover:bg-[#35353A] text-[13px] font-semibold flex items-center justify-center gap-2 transition"
        >
          <Smartphone className="h-4 w-4 opacity-80" />
          Manage calendars
        </button>
        <div className="text-center text-[10.5px] text-neutral-500 dark:text-neutral-500 truncate px-2">
          {syncStatus.state === 'synced'
            ? `Synced ${formatRelativeSync(syncStatus.lastSyncedAt)}`
            : syncStatus.state === 'syncing'
              ? 'Syncing with phone…'
              : 'Local mode • Tap above to sync'}
        </div>
      </div>
    </aside>
  );
};
