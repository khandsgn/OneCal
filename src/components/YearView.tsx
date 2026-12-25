import React from 'react';
import { format, isSameMonth, isToday, setMonth } from 'date-fns';
import { CalendarAccount, CalendarEvent } from '../types';
import { getEventsForDate, getMonthGridDays } from '../lib/dateUtils';

interface YearViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  calendars: CalendarAccount[];
  weekStart: 0 | 1;
  accentColor: string;
  onSelectMonth: (d: Date) => void;
}

export const YearView: React.FC<YearViewProps> = ({
  currentDate,
  events,
  calendars,
  weekStart,
  accentColor,
  onSelectMonth,
}) => {
  const weekdayLabels =
    weekStart === 1 ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <div className="flex-1 overflow-y-auto pr-1">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-4">
        {Array.from({ length: 12 }, (_, monthIdx) => {
          const monthDate = setMonth(new Date(currentDate.getFullYear(), 0, 1), monthIdx);
          const days = getMonthGridDays(monthDate, weekStart);
          const isCurrMonth = isSameMonth(monthDate, new Date());

          return (
            <button
              key={monthIdx}
              onClick={() => onSelectMonth(monthDate)}
              className="text-left rounded-[24px] bg-white dark:bg-[#17171A] p-4 shadow-oneui dark:shadow-oneui-dark border border-black/[0.03] dark:border-white/[0.05] hover:scale-[1.01] hover:border-blue-500/30 transition"
            >
              <div
                className="text-sm font-bold mb-2.5 px-1"
                style={isCurrMonth ? { color: accentColor } : undefined}
              >
                {format(monthDate, 'MMMM')}
              </div>

              <div className="grid grid-cols-7 text-center mb-1">
                {weekdayLabels.map((lbl, i) => {
                  const dow = weekStart === 1 ? (i + 1) % 7 : i;
                  return (
                    <span
                      key={`${monthIdx}-${lbl}-${i}`}
                      className={`text-[9px] font-semibold ${
                        dow === 0
                          ? 'text-[#E53935]'
                          : dow === 6
                            ? 'text-[#1E88E5]'
                            : 'text-neutral-400'
                      }`}
                    >
                      {lbl}
                    </span>
                  );
                })}
              </div>

              <div className="grid grid-cols-7 gap-y-1 text-center">
                {days.map((day) => {
                  const inMonth = isSameMonth(day, monthDate);
                  if (!inMonth) return <span key={day.toISOString()} className="h-5" />;
                  const today = isToday(day);
                  const hasEvent = getEventsForDate(events, calendars, day).length > 0;
                  const dow = day.getDay();

                  return (
                    <div
                      key={day.toISOString()}
                      className="relative h-5 flex flex-col items-center justify-center"
                    >
                      <span
                        className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-medium ${
                          today
                            ? 'text-white font-bold'
                            : dow === 0
                              ? 'text-[#E53935]'
                              : dow === 6
                                ? 'text-[#1E88E5]'
                                : ''
                        }`}
                        style={today ? { backgroundColor: accentColor } : undefined}
                      >
                        {day.getDate()}
                      </span>
                      {hasEvent && !today && (
                        <span
                          className="absolute -bottom-0.5 h-1 w-1 rounded-full"
                          style={{ backgroundColor: accentColor }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
