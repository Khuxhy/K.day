import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, CalendarPlus, Trash2 } from 'lucide-react';
import type { Task } from '../types';

interface SomedayDrawerProps {
  tasks: Task[];
  selectedDate: string;
  onAddSomeday: (title: string) => void;
  onScheduleToDate: (taskId: string, dateKey: string) => void;
  onDelete: (taskId: string) => void;
}

export function SomedayDrawer({
  tasks,
  selectedDate,
  onAddSomeday,
  onScheduleToDate,
  onDelete,
}: SomedayDrawerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  return (
    <div className="border-t border-border bg-surface/60 px-3 py-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-[11px] font-medium text-muted transition hover:text-text"
      >
        <span className="inline-flex items-center gap-1">
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          Someday
        </span>
        <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">
          {tasks.length}
        </span>
      </button>

      {open && (
        <div className="animate-k-fade-up mt-1.5 space-y-1">
          <div className="max-h-[82px] space-y-1 overflow-y-auto k-scroll pr-0.5">
            {tasks.length === 0 ? (
              <p className="py-1 text-[11px] text-muted">Undated ideas live here. Drag any to a date.</p>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-kday-task', task.id);
                    e.dataTransfer.setData('text/plain', task.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  className="group flex cursor-grab items-center justify-between gap-2 rounded-lg bg-surface px-2 py-1 text-[11.5px] text-text active:cursor-grabbing"
                >
                  <span className="truncate">{task.title}</span>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onScheduleToDate(task.id, selectedDate)}
                      title="Move to selected day"
                      className="rounded p-1 text-accent hover:bg-accent-soft"
                    >
                      <CalendarPlus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(task.id)}
                      title="Delete"
                      className="rounded p-1 text-muted hover:bg-danger/15 hover:text-danger"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              onAddSomeday(draft.trim());
              setDraft('');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-bg px-2 py-1"
          >
            <Plus className="h-3 w-3 text-muted" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add an undated idea..."
              className="w-full bg-transparent text-[11.5px] text-text placeholder:text-muted outline-none"
            />
          </form>
        </div>
      )}
    </div>
  );
}
