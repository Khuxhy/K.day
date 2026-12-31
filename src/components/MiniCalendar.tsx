import { memo, useMemo, useState } from 'react';
import { parseDateKey, toDateKey } from '../lib/dateParser';
import type { DayMeta, Task } from '../types';

interface MiniCalendarProps {
  viewYear: number;
  viewMonth: number; // 0-indexed
  selectedDate: string;
  todayKey: string;
  weekStartsOn: 0 | 1;
  tasks: Task[];
  dayMeta: Record<string, DayMeta>;
  onSelectDate: (dateKey: string) => void;
  onDropTaskToDate: (taskId: string, dateKey: string) => void;
}

const WEEKDAY_LABELS_MON = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const WEEKDAY_LABELS_SUN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const MiniCalendar = memo(function MiniCalendar({
  viewYear,
  viewMonth,
  selectedDate,
  todayKey,
  weekStartsOn,
  tasks,
  dayMeta,
  onSelectDate,
  onDropTaskToDate,
}: MiniCalendarProps) {
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const dayStats = useMemo(() => {
    const map = new Map<string, { total: number; done: number; carried: number; titles: string[] }>();
    for (const t of tasks) {
      if (!t.date) continue;
      const entry = map.get(t.date) ?? { total: 0, done: 0, carried: 0, titles: [] };
      entry.total += 1;
      if (t.completed) entry.done += 1;
      if (!t.completed && t.carryCount > 0) entry.carried += 1;
      if (entry.titles.length < 3) entry.titles.push(t.title);
      map.set(t.date, entry);
    }
    return map;
  }, [tasks]);

  const cells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() - weekStartsOn + 7) % 7;
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + idx);
      return {
        dateKey: toDateKey(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
      };
    });
  }, [viewYear, viewMonth, weekStartsOn]);

  // Trim trailing week if entirely next month for a tighter look
  const visibleCells = useMemo(() => {
    const lastRow = cells.slice(35);
    if (lastRow.every((c) => !c.inMonth)) return cells.slice(0, 35);
    return cells;
  }, [cells]);

  const labels = weekStartsOn === 1 ? WEEKDAY_LABELS_MON : WEEKDAY_LABELS_SUN;
  const hoveredStats = hoveredDate ? dayStats.get(hoveredDate) : undefined;

  return (
    <div className="relative px-3 pb-2 pt-1">
      <div className="mb-1 grid grid-cols-7 text-center">
        {labels.map((label) => (
          <span key={label} className="text-[10px] font-medium text-muted">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {visibleCells.map((cell) => {
          const stats = dayStats.get(cell.dateKey);
          const sticker = dayMeta[cell.dateKey]?.sticker;
          const isSelected = cell.dateKey === selectedDate;
          const isToday = cell.dateKey === todayKey;
          const isDragOver = dragOverDate === cell.dateKey;
          const allDone = stats && stats.total > 0 && stats.done === stats.total;
          const hasCarried = stats && stats.carried > 0;
          const hasOpen = stats && stats.total > stats.done;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey)}
              onMouseEnter={() => setHoveredDate(cell.dateKey)}
              onMouseLeave={() => setHoveredDate(null)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDate(cell.dateKey);
              }}
              onDragLeave={() => setDragOverDate(null)}
              onDrop={(e) => {
                const taskId = e.dataTransfer.getData('application/x-kday-task');
                if (!taskId) return;
                e.preventDefault();
                e.stopPropagation();
                onDropTaskToDate(taskId, cell.dateKey);
                setDragOverDate(null);
              }}
              className={`group relative flex h-8 flex-col items-center justify-center rounded-lg text-[12px] transition ${
                isSelected
                  ? 'bg-accent font-semibold text-accent-fg'
                  : isToday
                    ? 'bg-accent-soft font-semibold text-accent'
                    : cell.inMonth
                      ? 'text-text hover:bg-surface-2'
                      : 'text-muted/45 hover:bg-surface-2/60'
              } ${isDragOver ? 'ring-2 ring-accent' : ''}`}
            >
              {sticker && (
                <span className="pointer-events-none absolute right-0.5 top-0 text-[8px] leading-none">
                  {sticker}
                </span>
              )}
              <span className="leading-none">{cell.dayNum}</span>
              <span className="mt-0.5 flex h-1.5 items-center justify-center gap-0.5">
                {allDone ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-accent-fg' : 'bg-done'
                    }`}
                  />
                ) : (
                  <>
                    {hasOpen && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isSelected
                            ? 'bg-accent-fg/90'
                            : hasCarried
                              ? 'bg-carry'
                              : 'bg-accent'
                        }`}
                      />
                    )}
                    {stats && stats.done > 0 && !allDone && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isSelected ? 'bg-accent-fg/60' : 'bg-done/80'
                        }`}
                      />
                    )}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tiny hover peek tooltip for non-selected days with tasks */}
      {hoveredDate && hoveredDate !== selectedDate && hoveredStats && hoveredStats.total > 0 && (
        <div className="pointer-events-none absolute left-3 right-3 -bottom-1 z-20 translate-y-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] shadow-popover">
          <div className="flex items-center justify-between text-[10px] text-muted">
            <span>
              {parseDateKey(hoveredDate).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
            <span>
              {hoveredStats.done}/{hoveredStats.total} done
            </span>
          </div>
          <ul className="mt-0.5 space-y-0.5 text-text">
            {hoveredStats.titles.map((title, idx) => (
              <li key={idx} className="truncate">
                • {title}
              </li>
            ))}
            {hoveredStats.total > 3 && (
              <li className="text-[10px] text-muted">+{hoveredStats.total - 3} more</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
});
