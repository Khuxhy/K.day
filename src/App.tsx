import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpCircle, ChevronLeft, ChevronRight, Plus, Settings as SettingsIcon, SmilePlus, X } from 'lucide-react';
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
  isDesktopApp,
  isMobile,
  isTauri,
  loadAppData,
  loadCustomThemes,
  saveAppData,
  updateTrayProgress,
} from './lib/storage';
import { BUILTIN_THEMES, applyThemeToDocument, resolveTheme } from './lib/themes';
import { FALLBACK_APP_VERSION, checkForUpdates, getAppVersion, openExternalUrl, type UpdateInfo } from './lib/updater';
import { DEFAULT_SETTINGS, type AppData, type Settings, type Task, type ThemeDefinition } from './types';

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function filePathToTaskTitle(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] ?? path.trim();
}

function isExternalDrag(e: React.DragEvent): boolean {
  const types = Array.from(e.dataTransfer?.types ?? []);
  if (types.includes('application/x-kday-task')) return false;
  return (
    types.includes('Files') ||
    types.includes('text/uri-list') ||
    types.includes('text/plain')
  );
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
  const [confirmFutureTask, setConfirmFutureTask] = useState<Task | null>(null);
  const [appVersion, setAppVersion] = useState(FALLBACK_APP_VERSION);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [externalDragActive, setExternalDragActive] = useState(false);
  const dragDepthRef = useRef(0);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const skipFirstSaveRef = useRef(true);
  const latestDataRef = useRef(data);
  latestDataRef.current = data;
  const pendingSaveRef = useRef<number | null>(null);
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
    Promise.all([loadAppData(), loadCustomThemes(), getAppVersion()]).then(
      ([loadedData, extras, version]) => {
        if (!active) return;
        setData(loadedData);
        setCustomThemes(extras);
        setAppVersion(version);
        setLoaded(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // Background check for updates (macOS, Windows, Android)
  useEffect(() => {
    if (!loaded || !(data.settings.autoCheckUpdates ?? true)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      checkForUpdates(controller.signal)
        .then(({ update }) => {
          if (update) setAvailableUpdate(update);
        })
        .catch(() => {
          // Silently ignore offline / rate-limit errors on background check
        });
    }, 4000);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loaded, data.settings.autoCheckUpdates]);

  // Keep todayKey fresh if app stays open across midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getTodayKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Clean up undo toast timer on unmount
  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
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

  // Persist changes (skip unchanged initial load, debounce rapid writes, flush on hide/unload)
  useEffect(() => {
    if (!loaded) return;
    if (skipFirstSaveRef.current) {
      skipFirstSaveRef.current = false;
      return;
    }
    if (pendingSaveRef.current !== null) {
      window.clearTimeout(pendingSaveRef.current);
    }
    pendingSaveRef.current = window.setTimeout(() => {
      pendingSaveRef.current = null;
      saveAppData(data);
    }, 250);
    return () => {
      if (pendingSaveRef.current !== null) {
        window.clearTimeout(pendingSaveRef.current);
        pendingSaveRef.current = null;
      }
    };
  }, [data, loaded]);

  useEffect(() => {
    const flushPendingSave = () => {
      if (pendingSaveRef.current !== null) {
        window.clearTimeout(pendingSaveRef.current);
        pendingSaveRef.current = null;
        saveAppData(latestDataRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    };
    window.addEventListener('beforeunload', flushPendingSave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Escape closes modal, sticker picker, popover, or returns from settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmFutureTask) {
        setConfirmFutureTask(null);
      } else if (stickerOpen) {
        setStickerOpen(false);
      } else if (view === 'settings') {
        setView('main');
      } else {
        hideWindow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, stickerOpen, confirmFutureTask]);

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

  // Native OS file drag-and-drop capture (macOS Finder / Windows Explorer)
  useEffect(() => {
    if (!isDesktopApp()) return;
    let unlisten: (() => void) | undefined;
    import('@tauri-apps/api/window').then(({ getCurrentWindow }) => {
      getCurrentWindow()
        .onDragDropEvent((event) => {
          const payload = event.payload;
          if (payload.type === 'enter' || payload.type === 'over') {
            setExternalDragActive(true);
          } else if (payload.type === 'drop') {
            setExternalDragActive(false);
            const paths = payload.paths ?? [];
            if (paths.length === 0) return;
            const targetDate = selectedDateRef.current;
            const created: Task[] = paths
              .map((p) => filePathToTaskTitle(p))
              .filter(Boolean)
              .map((title) => ({
                id: makeId(),
                title,
                date: targetDate,
                time: null,
                completed: false,
                completedAt: null,
                carryCount: 0,
                originalDate: targetDate,
                createdAt: new Date().toISOString(),
              }));
            if (created.length > 0) {
              setData((prev) => ({ ...prev, tasks: [...prev.tasks, ...created] }));
              setView('main');
            }
          } else {
            setExternalDragActive(false);
          }
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {
          // Non-fatal if drag-drop listener is unavailable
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

  const selectedDone = useMemo(
    () => selectedTasks.filter((t) => t.completed).length,
    [selectedTasks],
  );
  const selectedCarried = useMemo(
    () => selectedTasks.filter((t) => !t.completed && t.carryCount > 0).length,
    [selectedTasks],
  );
  const parsedPreview = useMemo(
    () => (draft.trim() ? parseTaskInput(draft, selectedDate) : null),
    [draft, selectedDate],
  );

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

  const performToggleTask = (taskId: string) => {
    const target = data.tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextCompleted = !target.completed;
    const earnedNewTreat = nextCompleted && !target.treatAwarded;

    const nextTasks = data.tasks.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : null,
        treatAwarded: t.treatAwarded || nextCompleted,
      };
    });

    let finalTasks = nextTasks;
    let nextTreats = data.petTreats ?? 0;

    if (nextCompleted) {
      if (earnedNewTreat) {
        nextTreats += 1;
      }

      // Auto-schedule next occurrence for recurring tasks (avoid duplicates)
      if (target.recurrence && target.date) {
        const nextDate = getNextOccurrence(target.date, target.recurrence);
        const alreadyExists = nextTasks.some(
          (t) =>
            !t.completed &&
            t.date === nextDate &&
            t.title === target.title &&
            t.recurrence === target.recurrence,
        );
        if (!alreadyExists) {
          finalTasks = [
            ...nextTasks,
            {
              id: makeId(),
              title: target.title,
              date: nextDate,
              time: target.time,
              recurrence: target.recurrence,
              completed: false,
              completedAt: null,
              carryCount: 0,
              originalDate: nextDate,
              createdAt: new Date().toISOString(),
            },
          ];
        }
      }
    }

    setData((prev) => ({ ...prev, tasks: finalTasks, petTreats: nextTreats }));

    // Trigger celebration/sound outside state updater so StrictMode never double-fires
    if (nextCompleted) {
      const dayList = finalTasks.filter((t) => t.date === target.date);
      const allCleared = dayList.length > 0 && dayList.every((t) => t.completed);
      if (allCleared && target.date === todayKey) {
        setConfettiKey((k) => k + 1);
        if (data.settings.soundEnabled) playAllDoneSound();
      } else {
        setCheckPulse((k) => k + 1);
        if (data.settings.soundEnabled) playCheckSound();
      }
    }
  };

  const toggleTask = (taskId: string) => {
    const target = data.tasks.find((t) => t.id === taskId);
    if (!target) return;
    // Ask for confirmation before completing a task scheduled in the future
    if (!target.completed && target.date && target.date > todayKey) {
      setConfirmFutureTask(target);
      return;
    }
    performToggleTask(taskId);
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

  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth],
  );

  const reloadCustomThemes = async () => {
    const extras = await loadCustomThemes();
    setCustomThemes(extras);
  };

  const mobile = isMobile();

  const handleExternalDragEnter = (e: React.DragEvent) => {
    if (!isExternalDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setExternalDragActive(true);
  };

  const handleExternalDragOver = (e: React.DragEvent) => {
    if (!isExternalDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleExternalDragLeave = (e: React.DragEvent) => {
    if (!isExternalDrag(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setExternalDragActive(false);
    }
  };

  const handleExternalDrop = (e: React.DragEvent) => {
    if (!isExternalDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setExternalDragActive(false);

    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      const targetDate = selectedDate;
      const created: Task[] = files
        .map((f) => f.name.trim())
        .filter(Boolean)
        .map((title) => ({
          id: makeId(),
          title,
          date: targetDate,
          time: null,
          completed: false,
          completedAt: null,
          carryCount: 0,
          originalDate: targetDate,
          createdAt: new Date().toISOString(),
        }));
      if (created.length > 0) {
        setData((prev) => ({ ...prev, tasks: [...prev.tasks, ...created] }));
        setView('main');
      }
      return;
    }

    const rawText =
      e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    const firstLine = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (firstLine) {
      addTask(firstLine.slice(0, 200));
      setView('main');
    }
  };

  return (
    <div
      onDragEnter={handleExternalDragEnter}
      onDragOver={handleExternalDragOver}
      onDragLeave={handleExternalDragLeave}
      onDrop={handleExternalDrop}
      className={`relative flex h-full w-full flex-col overflow-hidden bg-bg text-text ${
        mobile ? 'k-safe-area rounded-none border-0' : 'rounded-card border border-border shadow-popover'
      }`}
    >
      {/* External file/text drop overlay */}
      {externalDragActive && (
        <div className="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center rounded-card border-2 border-dashed border-accent bg-bg/85 p-4 text-center backdrop-blur-[2px]">
          <Plus className="h-6 w-6 text-accent" />
          <div className="mt-1.5 text-[13px] font-semibold text-text">Drop to add task</div>
          <div className="mt-0.5 text-[11px] text-muted">
            Files, links, or text → {formatDayHeading(selectedDate, todayKey)}
          </div>
        </div>
      )}

      <ConfettiBurst triggerKey={confettiKey} />

      {/* Confirm completing a future-scheduled task */}
      {confirmFutureTask && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setConfirmFutureTask(null)}
        >
          <div
            className="animate-k-fade-up w-full max-w-[270px] rounded-2xl border border-border bg-surface p-4 text-center shadow-popover"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[13px] font-semibold text-text">Scheduled for later</div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              This task is scheduled on{' '}
              <span className="font-medium text-text">
                {confirmFutureTask.date
                  ? parseDateKey(confirmFutureTask.date).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'a future date'}
              </span>
              . Do you still want to check it off?
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmFutureTask(null)}
                className="flex-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-[11.5px] font-medium text-text transition hover:bg-border"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmFutureTask.id;
                  setConfirmFutureTask(null);
                  performToggleTask(id);
                }}
                className="flex-1 rounded-lg bg-accent px-2.5 py-1.5 text-[11.5px] font-medium text-accent-fg transition hover:opacity-90"
              >
                Yes, complete
              </button>
            </div>
          </div>
        </div>
      )}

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
          appVersion={appVersion}
          availableUpdate={availableUpdate}
          onUpdateFound={(info) => {
            setAvailableUpdate(info);
            if (info) setUpdateBannerDismissed(false);
          }}
          onChange={updateSettings}
          onImportData={importData}
          onReloadThemes={reloadCustomThemes}
          onBack={() => setView('main')}
        />
      ) : (
        <>
          {/* Update available banner */}
          {availableUpdate && !updateBannerDismissed && (
            <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-[11px]">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-accent">
                <ArrowUpCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">v{availableUpdate.latestVersion} available</span>
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openExternalUrl(availableUpdate.downloadUrl)}
                  className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-fg transition hover:opacity-90"
                >
                  Update
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateBannerDismissed(true)}
                  aria-label="Dismiss update notification"
                  className="rounded p-0.5 text-muted transition hover:text-text"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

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
