import { useState } from 'react';
import { Check, Clock, MoreHorizontal, Trash2, CalendarPlus, ArrowRight, Pencil, Repeat } from 'lucide-react';
import type { Task } from '../types';

interface TaskListProps {
  tasks: Task[];
  todayKey: string;
  onToggle: (taskId: string) => void;
  onEditTitle: (taskId: string, title: string) => void;
  onSnooze: (taskId: string, mode: 'tomorrow' | 'next-monday' | 'someday') => void;
  onCarryToToday: (taskId: string) => void;
  onDelete: (taskId: string) => void;
  onReorder: (fromId: string, toId: string) => void;
  isPastDay: boolean;
}

export function TaskList({
  tasks,
  onToggle,
  onEditTitle,
  onSnooze,
  onCarryToToday,
  onDelete,
  onReorder,
  isPastDay,
}: TaskListProps) {
  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [poppedId, setPoppedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-center text-[12px] text-muted">
        <span className="text-lg">🌿</span>
        <span className="mt-1">Clear skies. Add a task below!</span>
      </div>
    );
  }

  return (
    <ul className="space-y-1">
      {tasks.map((task) => {
        const isEditing = editingId === task.id;
        const stale = !task.completed && task.carryCount >= 3;

        return (
          <li
            key={task.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-kday-task', task.id);
              e.dataTransfer.setData('text/plain', task.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverId !== task.id) setDragOverId(task.id);
            }}
            onDragLeave={() => {
              if (dragOverId === task.id) setDragOverId(null);
            }}
            onDrop={(e) => {
              const fromId = e.dataTransfer.getData('application/x-kday-task');
              setDragOverId(null);
              if (!fromId) return;
              e.preventDefault();
              e.stopPropagation();
              if (fromId !== task.id) {
                onReorder(fromId, task.id);
              }
            }}
            onDragEnd={() => setDragOverId(null)}
            className={`group relative flex items-start gap-2 rounded-lg px-1.5 py-1.5 transition hover:bg-surface-2/80 ${
              dragOverId === task.id ? 'ring-1 ring-accent bg-accent-soft/40' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setPoppedId(task.id);
                setTimeout(() => setPoppedId(null), 260);
                onToggle(task.id);
              }}
              aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition ${
                task.completed
                  ? 'border-done bg-done text-accent-fg'
                  : 'border-muted/60 hover:border-accent'
              } ${poppedId === task.id ? 'animate-k-pop' : ''}`}
            >
              {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
            </button>

            <div className="min-w-0 flex-1">
              {isEditing ? (
                <input
                  autoFocus
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (editDraft.trim()) onEditTitle(task.id, editDraft.trim());
                      setEditingId(null);
                    } else if (e.key === 'Escape') {
                      setEditingId(null);
                    }
                  }}
                  onBlur={() => {
                    if (editDraft.trim()) onEditTitle(task.id, editDraft.trim());
                    setEditingId(null);
                  }}
                  className="w-full rounded bg-surface px-1.5 py-0.5 text-[12.5px] text-text outline-none ring-1 ring-accent"
                />
              ) : (
                <div
                  onDoubleClick={() => {
                    setEditDraft(task.title);
                    setEditingId(task.id);
                  }}
                  className={`break-words text-[12.5px] leading-snug ${
                    task.completed ? 'text-muted line-through' : 'text-text'
                  }`}
                >
                  {task.title}
                </div>
              )}

              {(task.time || task.recurrence || task.carryCount > 0 || stale) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                  {task.time && (
                    <span className="inline-flex items-center gap-0.5 text-muted">
                      <Clock className="h-2.5 w-2.5" />
                      {task.time}
                    </span>
                  )}
                  {task.recurrence && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-accent-soft px-1 py-px text-accent">
                      <Repeat className="h-2.5 w-2.5" />
                      {task.recurrence}
                    </span>
                  )}
                  {task.carryCount > 0 && (
                    <span className="rounded bg-carry/15 px-1 py-px font-medium text-carry">
                      ↪ {task.carryCount}d
                    </span>
                  )}
                  {stale && (
                    <span className="text-carry/90">Still doing this?</span>
                  )}
                </div>
              )}
            </div>

            {/* Hover actions */}
            <div className="relative flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
              {isPastDay && !task.completed && (
                <button
                  type="button"
                  onClick={() => onCarryToToday(task.id)}
                  title="Carry to today"
                  className="rounded p-1 text-carry transition hover:bg-carry/20"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  if (menuState?.id === task.id) {
                    setMenuState(null);
                    return;
                  }
                  const btnRect = e.currentTarget.getBoundingClientRect();
                  const cardEl = e.currentTarget.closest('.shadow-popover');
                  const cardBottom = cardEl
                    ? cardEl.getBoundingClientRect().bottom
                    : window.innerHeight;
                  const MENU_W = 144;
                  const MENU_H = 178;
                  const openUp = cardBottom - btnRect.bottom < MENU_H && btnRect.top > MENU_H;
                  setMenuState({
                    id: task.id,
                    top: openUp ? btnRect.top - 6 : btnRect.bottom + 4,
                    left: Math.max(8, btnRect.right - MENU_W),
                    openUp,
                  });
                }}
                className="rounded p-1 text-muted transition hover:bg-surface hover:text-text"
                aria-label="Task actions"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>

              {menuState?.id === task.id && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuState(null)}
                  />
                  <div
                    className="animate-k-fade-up fixed z-50 w-36 rounded-xl border border-border bg-surface p-1 text-[11px] shadow-popover"
                    style={{
                      left: menuState.left,
                      top: menuState.openUp ? undefined : menuState.top,
                      bottom: menuState.openUp ? window.innerHeight - menuState.top : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditDraft(task.title);
                        setEditingId(task.id);
                        setMenuState(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-text hover:bg-surface-2"
                    >
                      <Pencil className="h-3 w-3 text-muted" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSnooze(task.id, 'tomorrow');
                        setMenuState(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-text hover:bg-surface-2"
                    >
                      <CalendarPlus className="h-3 w-3 text-muted" /> Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSnooze(task.id, 'next-monday');
                        setMenuState(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-text hover:bg-surface-2"
                    >
                      <CalendarPlus className="h-3 w-3 text-muted" /> Next Mon
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSnooze(task.id, 'someday');
                        setMenuState(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-text hover:bg-surface-2"
                    >
                      <CalendarPlus className="h-3 w-3 text-muted" /> Someday
                    </button>
                    <div className="my-1 h-px bg-border" />
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(task.id);
                        setMenuState(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
