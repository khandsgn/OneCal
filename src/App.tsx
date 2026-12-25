import React, { useEffect, useState, useCallback } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  format,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from 'date-fns';
import { Plus } from 'lucide-react';
import { AppData, AppSettings, CalendarEvent, ViewMode } from './types';
import { api } from './lib/api';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MonthView } from './components/MonthView';
import { WeekDayView } from './components/WeekDayView';
import { YearView } from './components/YearView';
import { AgendaView } from './components/AgendaView';
import { DayDetailDrawer } from './components/DayDetailDrawer';
import { EventModal } from './components/EventModal';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [view, setView] = useState<ViewMode>('month');
  const [systemDark, setSystemDark] = useState<boolean>(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [modalDefaultHour, setModalDefaultHour] = useState<number>(10);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'sync' | 'display' | 'data'>('sync');
  const [agendaWidth, setAgendaWidth] = useState<number>(300);

  const startResizeAgenda = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = agendaWidth;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(520, Math.max(240, startW + (startX - ev.clientX)));
      setAgendaWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    api.getData().then((loaded) => {
      setData(loaded);
      setView(loaded.settings.defaultView || 'month');
    });
    const unsubData = api.onDataUpdated((updated) => setData(updated));
    const unsubQuick = api.onQuickCreate(() => {
      setEditingEvent(null);
      setEventModalOpen(true);
    });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onMq);
    return () => {
      unsubData();
      unsubQuick();
      mq.removeEventListener('change', onMq);
    };
  }, []);

  const isDark =
    data?.settings.theme === 'dark' ||
    (data?.settings.theme === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(isDark));
  }, [isDark]);

  const handleNavigate = useCallback(
    (dir: -1 | 1) => {
      setCurrentDate((prev) => {
        if (view === 'year') return dir === 1 ? addYears(prev, 1) : subYears(prev, 1);
        if (view === 'month') return dir === 1 ? addMonths(prev, 1) : subMonths(prev, 1);
        if (view === 'week') return dir === 1 ? addWeeks(prev, 1) : subWeeks(prev, 1);
        return dir === 1 ? addDays(prev, 1) : subDays(prev, 1);
      });
    },
    [view]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        setEventModalOpen(false);
        setSearchOpen(false);
        setSettingsOpen(false);
        return;
      }
      if (inInput) return;

      if (e.key.toLowerCase() === 'n') {
        setEditingEvent(null);
        setEventModalOpen(true);
      } else if (e.key.toLowerCase() === 't') {
        const now = new Date();
        setCurrentDate(now);
        setSelectedDate(now);
      } else if (e.key === 'ArrowLeft') {
        handleNavigate(-1);
      } else if (e.key === 'ArrowRight') {
        handleNavigate(1);
      } else if (e.key === '1') setView('year');
      else if (e.key === '2') setView('month');
      else if (e.key === '3') setView('week');
      else if (e.key === '4') setView('day');
      else if (e.key === '5') setView('agenda');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNavigate]);

  if (!data) {
    return (
      <div className="h-full flex items-center justify-center bg-[#F2F2F5] dark:bg-[#010102]">
        <div className="text-sm font-semibold text-neutral-500">Loading Samsung Calendar…</div>
      </div>
    );
  }

  const accent = data.settings.accentColor || '#0381FE';

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const next = await api.updateSettings(partial);
    setData(next);
  };

  const handleSaveEvent = async (ev: CalendarEvent) => {
    const next = await api.saveEvent(ev);
    setData(next);
    setEventModalOpen(false);
    setEditingEvent(null);
  };

  const handleDeleteEvent = async (id: string) => {
    const next = await api.deleteEvent(id);
    setData(next);
    setEventModalOpen(false);
    setEditingEvent(null);
  };

  const handleToggleComplete = async (ev: CalendarEvent) => {
    const next = await api.saveEvent({
      ...ev,
      completed: !ev.completed,
      updatedAt: new Date().toISOString(),
    });
    setData(next);
  };

  const handleQuickAdd = async (title: string, date: Date) => {
    const ev: CalendarEvent = {
      id: crypto.randomUUID(),
      uid: `${crypto.randomUUID()}@samsung-calendar-desktop`,
      calendarId: data.calendars[0]?.id || 'my-calendar',
      type: 'event',
      title,
      start: format(date, 'yyyy-MM-dd'),
      end: format(date, 'yyyy-MM-dd'),
      allDay: true,
      recurrence: 'none',
      alertMinutes: null,
      updatedAt: new Date().toISOString(),
    };
    const next = await api.saveEvent(ev);
    setData(next);
  };

  const handleToggleCalendar = async (id: string) => {
    const cal = data.calendars.find((c) => c.id === id);
    if (!cal) return;
    const next = await api.saveCalendar({ ...cal, visible: !cal.visible });
    setData(next);
  };

  const handleAddCalendar = async (name: string, color: string) => {
    const next = await api.saveCalendar({
      id: `cal-${Date.now()}`,
      name,
      color,
      visible: true,
      source: 'local',
    });
    setData(next);
  };

  const handleDeleteCalendar = async (id: string) => {
    const next = await api.deleteCalendar(id);
    setData(next);
  };

  const handleSyncNow = async () => {
    const next = await api.syncNow();
    setData(next);
  };

  const openCreateAt = (date: Date, hour = 10) => {
    setSelectedDate(date);
    setModalDefaultHour(hour);
    setEditingEvent(null);
    setEventModalOpen(true);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#EAECEF] dark:bg-[#09090C] text-[#0E0E11] dark:text-[#F5F5F7] overflow-hidden">
      <TopBar
        currentDate={currentDate}
        view={view}
        onViewChange={setView}
        onPrev={() => handleNavigate(-1)}
        onNext={() => handleNavigate(1)}
        onToday={() => {
          const now = new Date();
          setCurrentDate(now);
          setSelectedDate(now);
        }}
        onSelectDate={(d) => {
          setCurrentDate(d);
          setSelectedDate(d);
        }}
        onToggleSidebar={() =>
          handleUpdateSettings({ sidebarCollapsed: !data.settings.sidebarCollapsed })
        }
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={(tab = 'sync') => {
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        onSyncNow={handleSyncNow}
        onCreateEvent={() => openCreateAt(selectedDate, 10)}
        syncStatus={data.syncStatus}
        isDark={Boolean(isDark)}
        onToggleTheme={() =>
          handleUpdateSettings({ theme: isDark ? 'light' : 'dark' })
        }
        accentColor={accent}
      />

      <main className="flex-1 flex gap-2.5 px-3 pb-3 min-h-0 overflow-hidden">
        {!data.settings.sidebarCollapsed && (
          <Sidebar
            view={view}
            onViewChange={setView}
            calendars={data.calendars}
            events={data.events}
            accentColor={accent}
            syncStatus={data.syncStatus}
            onToggleCalendar={handleToggleCalendar}
            onAddCalendar={handleAddCalendar}
            onDeleteCalendar={handleDeleteCalendar}
            onOpenSettings={(tab = 'sync') => {
              setSettingsTab(tab);
              setSettingsOpen(true);
            }}
            onSelectEvent={(ev) => {
              setEditingEvent(ev);
              setEventModalOpen(true);
            }}
          />
        )}

        {/* Active View Area */}
        <section className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          {view === 'month' && (
            <MonthView
              currentDate={currentDate}
              selectedDate={selectedDate}
              events={data.events}
              calendars={data.calendars}
              weekStart={data.settings.weekStart}
              showWeekNumbers={data.settings.showWeekNumbers}
              showStickers={data.settings.showStickers}
              highlightShortEvents={data.settings.highlightShortEvents ?? true}
              accentColor={accent}
              onSelectDate={(d) => setSelectedDate(d)}
              onDoubleClickDate={(d) => openCreateAt(d, 10)}
              onSelectEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
            />
          )}

          {(view === 'week' || view === 'day') && (
            <WeekDayView
              mode={view}
              currentDate={currentDate}
              events={data.events}
              calendars={data.calendars}
              weekStart={data.settings.weekStart}
              timeFormat={data.settings.timeFormat}
              showStickers={data.settings.showStickers}
              accentColor={accent}
              onSelectSlot={(d, h) => openCreateAt(d, h)}
              onSelectEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
            />
          )}

          {view === 'year' && (
            <YearView
              currentDate={currentDate}
              events={data.events}
              calendars={data.calendars}
              weekStart={data.settings.weekStart}
              accentColor={accent}
              onSelectMonth={(d) => {
                setCurrentDate(d);
                setView('month');
              }}
            />
          )}

          {view === 'agenda' && (
            <AgendaView
              currentDate={currentDate}
              events={data.events}
              calendars={data.calendars}
              timeFormat={data.settings.timeFormat}
              showStickers={data.settings.showStickers}
              accentColor={accent}
              onSelectEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
              onToggleComplete={handleToggleComplete}
            />
          )}

          {/* Floating Action Button (One UI 7 mobile-familiar touch when drawer hidden) */}
          <button
            onClick={() => openCreateAt(selectedDate, 10)}
            className="xl:hidden fixed right-6 bottom-6 h-14 w-14 rounded-full text-white shadow-oneui-lg flex items-center justify-center hover:brightness-105 active:scale-95 transition z-30"
            style={{ backgroundColor: accent }}
            title="Add event"
          >
            <Plus className="h-6 w-6" />
          </button>
        </section>

        {/* One UI 8 Resizable Split-View Agenda Pane */}
        {(view === 'month' || view === 'year') && (
          <>
            <div
              onMouseDown={startResizeAgenda}
              onDoubleClick={() => setAgendaWidth(300)}
              title="Drag to resize agenda pane (double-click to reset)"
              className="hidden lg:flex w-1.5 -mx-1 cursor-col-resize items-center justify-center group z-20"
            >
              <div className="h-10 w-1 rounded-full bg-black/15 dark:bg-white/15 group-hover:bg-blue-500/70 transition-colors" />
            </div>
            <DayDetailDrawer
              selectedDate={selectedDate}
              events={data.events}
              calendars={data.calendars}
              timeFormat={data.settings.timeFormat}
              accentColor={accent}
              width={agendaWidth}
              onSelectEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
              onToggleComplete={handleToggleComplete}
              onQuickAdd={handleQuickAdd}
              onOpenFullCreate={(d) => openCreateAt(d, 10)}
            />
          </>
        )}
      </main>

      {eventModalOpen && (
        <EventModal
          initialEvent={editingEvent}
          defaultDate={selectedDate}
          defaultHour={modalDefaultHour}
          calendars={data.calendars}
          accentColor={accent}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onClose={() => {
            setEventModalOpen(false);
            setEditingEvent(null);
          }}
        />
      )}

      {searchOpen && (
        <SearchModal
          events={data.events}
          calendars={data.calendars}
          onClose={() => setSearchOpen(false)}
          onSelectEvent={(ev) => {
            setEditingEvent(ev);
            setEventModalOpen(true);
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          data={data}
          initialTab={settingsTab}
          onUpdateData={setData}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
