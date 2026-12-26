import { useEffect, useMemo, useRef, useState } from 'react';
import { Cat, ChevronLeft, ChevronRight, Plus, Settings as SettingsIcon, SmilePlus } from 'lucide-react';
import { BagiraPet } from './components/BagiraPet';
import { CarryForwardCard } from './components/CarryForwardCard';
import { ConfettiBurst } from './components/ConfettiBurst';
import { MiniCalendar } from './components/MiniCalendar';
import { SettingsView } from './components/SettingsView';
import { SomedayDrawer } from './components/SomedayDrawer';
import { StickerPicker } from './components/StickerPicker';
import { TaskList } from './components/TaskList';
import {
  addDays,
  formatDayHeading,
  getNextMonday,
  getNextOccurrence,
  getTodayKey,
  parseDateKey,
  parseTaskInput,
} from './lib/dateParser';
import { playAllDoneSound, playCheckSound } from './lib/sound';
import {
  hideWindow,
  isTauri,
  loadAppData,
  loadCustomThemes,
  saveAppData,
  updateTrayProgress,
} from './lib/storage';
import { BUILTIN_THEMES, applyThemeToDocument, resolveTheme } from './lib/themes';
import { DEFAULT_SETTINGS, type AppData, type Settings, type Task, type ThemeDefinition } from './types';

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [data, setData] = useState<AppData>({
    tasks: [],
    dayMeta: {},
    settings: DEFAULT_SETTINGS,
    petTreats: 0,
  });
  const [loaded, setLoaded] = useState(false);
  const [customThemes, setCustomThemes] = useState<ThemeDefinition[]>([]);
  const [todayKey, setTodayKey] = useState(() => getTodayKey());
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [view, setView] = useState<'main' | 'settings'>('main');
  const [draft, setDraft] = useState('');
  const [sweepExpanded, setSweepExpanded] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [checkPulse, setCheckPulse] = useState(0);
  const [undoState, setUndoState] = useState<{ task: Task; index: number } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const allThemes = useMemo(() => [...BUILTIN_THEMES, ...customThemes], [customThemes]);

  // Mark browser preview styling when not running in Tauri
  useEffect(() => {
    if (!isTauri()) {
      document.body.classList.add('browser-preview');
    }
  }, []);

  // Load persisted data & custom themes
  useEffect(() => {
    let active = true;
    Promise.all([loadAppData(), loadCustomThemes()]).then(([loadedData, extras]) => {
      if (!active) return;
      setData(loadedData);
      setCustomThemes(extras);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep todayKey fresh if app stays open across midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getTodayKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Apply active theme + react to OS dark/light changes
  useEffect(() => {
    const apply = () => {
      const theme = resolveTheme(allThemes, data.settings.themeId, data.settings.autoSystemTheme);
      applyThemeToDocument(theme);
    };
    apply();
    if (!data.settings.autoSystemTheme) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [allThemes, data.settings.themeId, data.settings.autoSystemTheme]);

  // Persist changes
  useEffect(() => {
    if (!loaded) return;
    saveAppData(data);
  }, [data, loaded]);

  // Escape closes popover or returns from settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (stickerOpen) {
        setStickerOpen(false);
      } else if (view === 'settings') {
        setView('main');
      } else {
        hideWindow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, stickerOpen]);

  // Focus quick-add input when triggered via Tauri global shortcut
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    import('@tauri-apps/api/event').then(({ listen }) => {
      listen('kday://focus-input', () => {
        setView('main');
        setTimeout(() => inputRef.current?.focus(), 40);
      }).then((fn) => {
        unlisten = fn;
      });
    });
    return () => {
      unlisten?.();
    };
  }, []);

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.date === todayKey),
    [data.tasks, todayKey],
  );
  const todayDone = useMemo(() => todayTasks.filter((t) => t.completed).length, [todayTasks]);

  // Keep native menu bar progress icon synced
  useEffect(() => {
    if (!loaded) return;
    updateTrayProgress(todayDone, todayTasks.length, data.settings.showTrayProgress);
  }, [loaded, todayDone, todayTasks.length, data.settings.showTrayProgress]);

  const selectedTasks = useMemo(
    () => data.tasks.filter((t) => t.date === selectedDate),
    [data.tasks, selectedDate],
  );
  const somedayTasks = useMemo(() => data.tasks.filter((t) => t.date === null), [data.tasks]);
  const leftovers = useMemo(
    () => data.tasks.filter((t) => !t.completed && t.date !== null && t.date < todayKey),
    [data.tasks, todayKey],
  );

  const selectedDone = selectedTasks.filter((t) => t.completed).length;
  const selectedCarried = selectedTasks.filter((t) => !t.completed && t.carryCount > 0).length;
  const parsedPreview = draft.trim() ? parseTaskInput(draft, selectedDate) : null;

  const updateSettings = (patch: Partial<Settings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const addTask = (rawText: string) => {
    const parsed = parseTaskInput(rawText, selectedDate);
    if (!parsed.title) return;
    const newTask: Task = {
      id: makeId(),
      title: parsed.title,
      date: parsed.date,
      time: parsed.time,
      recurrence: parsed.recurrence,
      completed: false,
      completedAt: null,
      carryCount: 0,
      originalDate: parsed.date,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
    if (parsed.date && parsed.date !== selectedDate) {
      const d = parseDateKey(parsed.date);
      setSelectedDate(parsed.date);
      setViewMonth(d.getMonth());
      setViewYear(d.getFullYear());
    }
    setDraft('');
  };

  const toggleTask = (taskId: string) => {
    setData((prev) => {
      const nextTasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : null,
        };
      });

      const toggled = nextTasks.find((t) => t.id === taskId);
      let nextTreats = prev.petTreats ?? 0;
      let finalTasks = nextTasks;

      if (toggled?.completed) {
        nextTreats += 1;

        // Auto-schedule next occurrence for recurring tasks (avoid duplicates)
        if (toggled.recurrence && toggled.date) {
          const nextDate = getNextOccurrence(toggled.date, toggled.recurrence);
          const alreadyExists = nextTasks.some(
            (t) =>
              !t.completed &&
              t.date === nextDate &&
              t.title === toggled.title &&
              t.recurrence === toggled.recurrence,
          );
          if (!alreadyExists) {
            finalTasks = [
              ...nextTasks,
              {
                id: makeId(),
                title: toggled.title,
                date: nextDate,
                time: toggled.time,
                recurrence: toggled.recurrence,
                completed: false,
                completedAt: null,
                carryCount: 0,
                originalDate: nextDate,
                createdAt: new Date().toISOString(),
              },
            ];
          }
        }

        const dayList = finalTasks.filter((t) => t.date === toggled.date);
        const allCleared = dayList.length > 0 && dayList.every((t) => t.completed);
        if (allCleared && toggled.date === todayKey) {
          setConfettiKey((k) => k + 1);
          if (prev.settings.soundEnabled) playAllDoneSound();
        } else {
          setCheckPulse((k) => k + 1);
          if (prev.settings.soundEnabled) playCheckSound();
        }
      }

      return { ...prev, tasks: finalTasks, petTreats: nextTreats };
    });
  };

  const editTaskTitle = (taskId: string, title: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, title } : t)),
    }));
  };

  const moveTaskToDate = (taskId: string, targetDate: string | null, incrementCarry = false) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          date: targetDate,
          carryCount: incrementCarry ? t.carryCount + 1 : t.carryCount,
          originalDate: t.originalDate ?? t.date,
        };
      }),
    }));
  };

  const snoozeTask = (taskId: string, mode: 'tomorrow' | 'next-monday' | 'someday') => {
    if (mode === 'tomorrow') {
      moveTaskToDate(taskId, addDays(todayKey, 1), true);
    } else if (mode === 'next-monday') {
      moveTaskToDate(taskId, getNextMonday(todayKey), true);
    } else {
      moveTaskToDate(taskId, null, false);
    }
  };

  const carryAllToToday = () => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (!t.completed && t.date !== null && t.date < todayKey) {
          return {
            ...t,
            date: todayKey,
            carryCount: t.carryCount + 1,
            originalDate: t.originalDate ?? t.date,
          };
        }
        return t;
      }),
    }));
    setSweepExpanded(false);
  };

  const deleteTask = (taskId: string) => {
    setData((prev) => {
      const idx = prev.tasks.findIndex((t) => t.id === taskId);
      if (idx === -1) return prev;
      const removed = prev.tasks[idx];
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoState({ task: removed, index: idx });
      undoTimerRef.current = window.setTimeout(() => setUndoState(null), 4500);
      return { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) };
    });
  };

  const undoDelete = () => {
    if (!undoState) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    const { task, index } = undoState;
    setData((prev) => {
      if (prev.tasks.some((t) => t.id === task.id)) return prev;
      const next = [...prev.tasks];
      next.splice(Math.min(index, next.length), 0, task);
      return { ...prev, tasks: next };
    });
    setUndoState(null);
  };

  const reorderTask = (fromId: string, toId: string) => {
    setData((prev) => {
      const fromIdx = prev.tasks.findIndex((t) => t.id === fromId);
      const toIdx = prev.tasks.findIndex((t) => t.id === toId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      const next = [...prev.tasks];
      const [moved] = next.splice(fromIdx, 1);
      // If dragging from Someday or another day onto a task in selectedDate, move its date cleanly
      moved.date = prev.tasks[toIdx].date;
      next.splice(toIdx, 0, moved);
      return { ...prev, tasks: next };
    });
  };

  const importData = (imported: AppData) => {
    const mergedSettings = { ...DEFAULT_SETTINGS, ...(imported.settings ?? {}) };
    if (mergedSettings.petStyle !== 'pixel' && mergedSettings.petStyle !== 'chibi') {
      mergedSettings.petStyle = 'chibi';
    }
    setData({
      tasks: imported.tasks,
      dayMeta: imported.dayMeta ?? {},
      settings: mergedSettings,
      petTreats: typeof imported.petTreats === 'number' ? imported.petTreats : 0,
    });
  };

  const setSticker = (dateKey: string, sticker: string | undefined) => {
    setData((prev) => {
      const nextMeta = { ...prev.dayMeta };
      if (sticker) nextMeta[dateKey] = { ...nextMeta[dateKey], sticker };
      else {
        const entry = { ...(nextMeta[dateKey] ?? {}) };
        delete entry.sticker;
        if (Object.keys(entry).length === 0) delete nextMeta[dateKey];
        else nextMeta[dateKey] = entry;
      }
      return { ...prev, dayMeta: nextMeta };
    });
  };

  const goMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const d = parseDateKey(todayKey);
    setSelectedDate(todayKey);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const cycleThemeQuick = () => {
    const idx = allThemes.findIndex((t) => t.id === data.settings.themeId);
    const next = allThemes[(idx + 1) % allThemes.length];
    updateSettings({ themeId: next.id, autoSystemTheme: false });
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-card border border-border bg-bg text-text shadow-popover">
      <ConfettiBurst triggerKey={confettiKey} />

      {/* Free-roaming full-screen Bagira overlay (optional) */}
      {view === 'main' && data.settings.petEnabled && (
        <BagiraPet
          style={data.settings.petStyle}
          treats={data.petTreats ?? 0}
          checkPulse={checkPulse}
          allDonePulse={confettiKey}
          isEmptyDay={selectedTasks.length === 0}
          hasLeftovers={selectedDate === todayKey && leftovers.length > 0}
        />
      )}

      {view === 'settings' ? (
        <SettingsView
          settings={data.settings}
          themes={allThemes}
          treats={data.petTreats ?? 0}
          data={data}
          onChange={updateSettings}
          onImportData={importData}
          onBack={() => setView('main')}
        />
      ) : (
        <>
          {/* Header */}
          <header className="flex items-center justify-between px-3 pb-1.5 pt-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => goMonth(-1)}
                className="rounded-md p-1 text-muted transition hover:bg-surface-2 hover:text-text"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[116px] text-center text-[13px] font-semibold tracking-tight text-text">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => goMonth(1)}
                className="rounded-md p-1 text-muted transition hover:bg-surface-2 hover:text-text"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="rounded-md bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent transition hover:bg-accent hover:text-accent-fg"
                >
                  Today
                </button>
              )}
              <button
                type="button"
                onClick={() => updateSettings({ petEnabled: !data.settings.petEnabled })}
                title={data.settings.petEnabled ? 'Hide Bagira' : 'Show Bagira'}
                aria-label={data.settings.petEnabled ? 'Hide Bagira cat' : 'Show Bagira cat'}
                className={`rounded-md p-1 transition ${
                  data.settings.petEnabled
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-text'
                }`}
              >
                <Cat className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={cycleThemeQuick}
                title="Switch theme"
                className="flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-surface-2"
              >
                <span className="h-3 w-3 rounded-full bg-accent ring-2 ring-accent/25" />
              </button>
              <button
                type="button"
                onClick={() => setView('settings')}
                title="Settings"
                className="rounded-md p-1 text-muted transition hover:bg-surface-2 hover:text-text"
                aria-label="Settings"
              >
                <SettingsIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          {/* Mini Calendar */}
          <MiniCalendar
            viewYear={viewYear}
            viewMonth={viewMonth}
            selectedDate={selectedDate}
            todayKey={todayKey}
            weekStartsOn={data.settings.weekStartsOn}
            tasks={data.tasks}
            dayMeta={data.dayMeta}
            onSelectDate={(key) => {
              setSelectedDate(key);
              const d = parseDateKey(key);
              setViewYear(d.getFullYear());
              setViewMonth(d.getMonth());
            }}
            onDropTaskToDate={(taskId, targetDate) => moveTaskToDate(taskId, targetDate, false)}
          />

          <div className="mx-3 mb-2 h-px bg-border" />

          {/* Carry-Forward Banner */}
          {selectedDate === todayKey && (
            <CarryForwardCard
              leftovers={leftovers}
              expanded={sweepExpanded}
              onToggleExpand={() => setSweepExpanded((v) => !v)}
              onMoveToToday={(id) => moveTaskToDate(id, todayKey, true)}
              onPushToTomorrow={(id) => moveTaskToDate(id, addDays(todayKey, 1), true)}
              onDropTask={deleteTask}
              onCarryAllToToday={carryAllToToday}
            />
          )}

          {/* Selected Day Panel */}
          <div className="flex min-h-0 flex-1 flex-col px-3">
            <div className="relative mb-1.5 flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="text-[13px] font-semibold text-text">
                  {formatDayHeading(selectedDate, todayKey)}
                </h2>
                <span className="text-[10.5px] text-muted">
                  {selectedTasks.length === 0
                    ? 'nothing planned'
                    : `${selectedDone}/${selectedTasks.length} done${
                        selectedCarried > 0 ? ` · ${selectedCarried} carried` : ''
                      }`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setStickerOpen((v) => !v)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-surface-2 hover:text-text"
                title="Pick a day sticker"
              >
                {data.dayMeta[selectedDate]?.sticker ? (
                  <span className="text-sm">{data.dayMeta[selectedDate]?.sticker}</span>
                ) : (
                  <SmilePlus className="h-3.5 w-3.5" />
                )}
              </button>

              {stickerOpen && (
                <StickerPicker
                  current={data.dayMeta[selectedDate]?.sticker}
                  onSelect={(sticker) => setSticker(selectedDate, sticker)}
                  onClose={() => setStickerOpen(false)}
                />
              )}
            </div>

            {/* Task List */}
            <div className="k-scroll flex-1 overflow-y-auto pr-0.5">
              <TaskList
                tasks={selectedTasks}
                todayKey={todayKey}
                onToggle={toggleTask}
                onEditTitle={editTaskTitle}
                onSnooze={snoozeTask}
                onCarryToToday={(id) => moveTaskToDate(id, todayKey, true)}
                onDelete={deleteTask}
                onReorder={reorderTask}
                isPastDay={selectedDate < todayKey}
              />
            </div>

            {/* Undo delete toast */}
            {undoState && (
              <div className="animate-k-fade-up mb-1.5 flex items-center justify-between rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-text shadow-sm">
                <span className="truncate pr-2 text-muted">
                  Removed &ldquo;{undoState.task.title}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={undoDelete}
                  className="shrink-0 font-semibold text-accent hover:underline"
                >
                  Undo
                </button>
              </div>
            )}

            {/* Quick Add */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addTask(draft);
              }}
              className="my-2"
            >
              <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 py-1.5 focus-within:border-accent/70">
                <Plus className="h-3.5 w-3.5 shrink-0 text-muted" />
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder='Add task... ("gym fri 7pm")'
                  className="w-full bg-transparent text-[12px] text-text placeholder:text-muted outline-none"
                />
              </div>
              {parsedPreview &&
                (parsedPreview.date !== selectedDate ||
                  parsedPreview.time ||
                  parsedPreview.recurrence) && (
                  <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-accent">
                    <span>
                      →{' '}
                      {parsedPreview.date === null
                        ? 'Someday'
                        : formatDayHeading(parsedPreview.date, todayKey)}
                      {parsedPreview.time ? ` at ${parsedPreview.time}` : ''}
                      {parsedPreview.recurrence ? ` · ↻ ${parsedPreview.recurrence}` : ''}
                    </span>
                  </div>
                )}
            </form>
          </div>

          {/* Someday Drawer */}
          <SomedayDrawer
            tasks={somedayTasks}
            selectedDate={selectedDate}
            onAddSomeday={(title) => {
              const newTask: Task = {
                id: makeId(),
                title,
                date: null,
                time: null,
                completed: false,
                completedAt: null,
                carryCount: 0,
                originalDate: null,
                createdAt: new Date().toISOString(),
              };
              setData((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
            }}
            onScheduleToDate={(id, dateKey) => moveTaskToDate(id, dateKey, false)}
            onDelete={deleteTask}
          />
        </>
      )}
    </div>
  );
}
