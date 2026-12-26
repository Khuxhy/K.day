import { ArrowRight, Trash2, CalendarPlus } from 'lucide-react';
import type { Task } from '../types';

interface CarryForwardCardProps {
  leftovers: Task[];
  expanded: boolean;
  onToggleExpand: () => void;
  onMoveToToday: (taskId: string) => void;
  onPushToTomorrow: (taskId: string) => void;
  onDropTask: (taskId: string) => void;
  onCarryAllToToday: () => void;
}

export function CarryForwardCard({
  leftovers,
  expanded,
  onToggleExpand,
  onMoveToToday,
  onPushToTomorrow,
  onDropTask,
  onCarryAllToToday,
}: CarryForwardCardProps) {
  if (leftovers.length === 0) return null;

  return (
    <div className="mx-3 mb-2 rounded-xl border border-carry/30 bg-carry/10 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex items-center gap-1.5 text-left text-[11px] font-medium text-carry"
        >
          <span>↪ {leftovers.length} left from before</span>
        </button>
        <div className="flex items-center gap-1.5">
          {!expanded && (
            <button
              type="button"
              onClick={onCarryAllToToday}
              className="rounded-md bg-carry/20 px-1.5 py-0.5 text-[10px] font-medium text-carry transition hover:bg-carry/30"
            >
              Carry all
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            className="text-[10px] text-muted transition hover:text-text"
          >
            {expanded ? 'Hide' : 'Sweep'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="animate-k-fade-up mt-2 space-y-1.5">
          {leftovers.map((task) => {
            const stale = task.carryCount >= 3;
            return (
              <div
                key={task.id}
                className="rounded-lg border border-border/70 bg-surface px-2 py-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] leading-snug text-text">{task.title}</span>
                  {task.carryCount > 0 && (
                    <span className="shrink-0 rounded bg-carry/15 px-1 py-0.5 text-[9px] font-medium text-carry">
                      ↪ {task.carryCount}d
                    </span>
                  )}
                </div>
                {stale && (
                  <p className="mt-0.5 text-[10px] text-carry">
                    Still doing this, or let it go guilt-free?
                  </p>
                )}
                <div className="mt-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMoveToToday(task.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent transition hover:bg-accent hover:text-accent-fg"
                  >
                    <ArrowRight className="h-2.5 w-2.5" /> Today
                  </button>
                  <button
                    type="button"
                    onClick={() => onPushToTomorrow(task.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] text-text transition hover:bg-border"
                  >
                    <CalendarPlus className="h-2.5 w-2.5" /> Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => onDropTask(task.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-muted transition hover:bg-danger/15 hover:text-danger"
                    title="Drop task"
                  >
                    <Trash2 className="h-2.5 w-2.5" /> Drop
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
