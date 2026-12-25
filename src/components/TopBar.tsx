import React, { useState, useRef, useEffect } from 'react';
import { format, setMonth, setYear } from 'date-fns';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { SyncStatus, ViewMode } from '../types';

interface TopBarProps {
  currentDate: Date;
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onSelectDate: (d: Date) => void;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  onOpenSettings: (tab?: 'sync' | 'display' | 'data') => void;
  onSyncNow: () => void;
  onCreateEvent: () => void;
  syncStatus: SyncStatus;
  isDark: boolean;
  onToggleTheme: () => void;
  accentColor: string;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const TopBar: React.FC<TopBarProps> = ({
  currentDate,
  view,
  onPrev,
  onNext,
  onToday,
  onSelectDate,
  onToggleSidebar,
  onOpenSearch,
  onOpenSettings,
  onSyncNow,
  onCreateEvent,
  syncStatus,
  isDark,
  onToggleTheme,
  accentColor,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const titleText =
    view === 'year'
      ? format(currentDate, 'yyyy')
      : view === 'day'
        ? format(currentDate, 'MMM d, yyyy')
        : format(currentDate, 'MMMM yyyy');

  const todayNum = new Date().getDate();

  return (
    <header className="flex flex-col shrink-0 select-none">
      {/* Slim Windows drag strip */}
      <div className="h-8 app-drag flex items-center px-4 pr-36 justify-between text-[11px] text-neutral-500">
        <span className="font-medium tracking-tight opacity-75">OneCal</span>
        <button
          onClick={() => onOpenSettings('sync')}
          className="app-no-drag flex items-center gap-1.5 rounded-full px-2.5 py-0.5 hover:bg-black/5 dark:hover:bg-white/10 transition"
          title={syncStatus.message}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              syncStatus.state === 'synced'
                ? 'bg-emerald-500'
                : syncStatus.state === 'syncing'
                  ? 'bg-blue-400 animate-pulse'
                  : syncStatus.state === 'error'
                    ? 'bg-red-500'
                    : 'bg-neutral-500'
            }`}
          />
          <span>
            {syncStatus.state === 'syncing'
              ? 'Syncing…'
              : syncStatus.state === 'synced'
                ? 'Synced'
                : syncStatus.state === 'error'
                  ? 'Sync error'
                  : 'Sync off'}
          </span>
        </button>
      </div>

      {/* One UI 8 Floating Glass Pill Toolbar */}
      <div className="h-14 px-3.5 pb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Left Floating Glass Capsule */}
          <div className="flex items-center gap-0.5 rounded-full bg-white/70 dark:bg-[#1C1C22]/70 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] shadow-sm px-1 py-0.5">
            <button
              onClick={onToggleSidebar}
              className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
              title="Toggle drawer"
            >
              <Menu className="h-[19px] w-[19px] stroke-[1.9]" />
            </button>

            <div className="relative" ref={pickerRef}>
              <button
                onClick={() => setPickerOpen((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition"
              >
                <h1 className="text-[19px] font-bold tracking-[-0.02em] leading-none">
                  {titleText}
                </h1>
                <ChevronDown
                  className={`h-4 w-4 opacity-70 transition-transform mt-0.5 ${
                    pickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {pickerOpen && (
                <div className="animate-modal-in absolute left-0 top-12 z-50 w-72 rounded-[28px] bg-white/85 dark:bg-[#1E1E24]/85 backdrop-blur-2xl shadow-oneui-lg border border-black/[0.08] dark:border-white/[0.12] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <button
                      onClick={() => onSelectDate(setYear(currentDate, currentDate.getFullYear() - 1))}
                      className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="font-bold text-base">{currentDate.getFullYear()}</span>
                    <button
                      onClick={() => onSelectDate(setYear(currentDate, currentDate.getFullYear() + 1))}
                      className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MONTHS.map((m, idx) => {
                      const active = idx === currentDate.getMonth();
                      return (
                        <button
                          key={m}
                          onClick={() => {
                            onSelectDate(setMonth(currentDate, idx));
                            setPickerOpen(false);
                          }}
                          className={`py-2 rounded-2xl text-sm font-medium transition ${
                            active
                              ? 'text-white font-bold shadow-sm'
                              : 'hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                          style={active ? { backgroundColor: accentColor } : undefined}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="h-4 w-px bg-black/10 dark:bg-white/10 mx-0.5" />
            <button
              onClick={onPrev}
              className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
              title="Previous"
            >
              <ChevronLeft className="h-4 w-4 opacity-80" />
            </button>
            <button
              onClick={onNext}
              className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
              title="Next"
            >
              <ChevronRight className="h-4 w-4 opacity-80" />
            </button>
          </div>
        </div>

        {/* Right Floating Glass Action Pill (One UI 8 signature capsule) */}
        <div className="flex items-center gap-0.5 rounded-full bg-white/70 dark:bg-[#1C1C22]/70 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] shadow-sm px-1.5 py-0.5">
          <button
            onClick={onToday}
            className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
            title="Jump to today (T)"
          >
            <span className="h-[21px] w-[21px] rounded-[6px] border-[1.8px] border-neutral-900 dark:border-neutral-100 flex items-center justify-center text-[10px] font-bold leading-none pt-[0.5px]">
              {todayNum}
            </span>
          </button>

          <button
            onClick={onOpenSearch}
            className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
            title="Search (Ctrl+F)"
          >
            <Search className="h-[18px] w-[18px] stroke-[1.9]" />
          </button>

          <button
            onClick={onSyncNow}
            className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
            title={`Sync now — ${syncStatus.message}`}
          >
            <RefreshCw
              className={`h-[17px] w-[17px] opacity-85 ${
                syncStatus.state === 'syncing' ? 'animate-spin-slow' : ''
              }`}
              style={syncStatus.state === 'syncing' ? { color: accentColor } : undefined}
            />
          </button>

          <button
            onClick={onToggleTheme}
            className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition"
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px] opacity-85" />
            ) : (
              <Moon className="h-[18px] w-[18px] opacity-85" />
            )}
          </button>

          <button
            onClick={onCreateEvent}
            className="ml-0.5 h-8 px-3 rounded-full text-white text-xs font-semibold flex items-center gap-1 shadow-sm hover:brightness-110 transition"
            style={{ backgroundColor: accentColor }}
            title="Add event (N)"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
};
