import { DEFAULT_SETTINGS, type AppData, type ThemeDefinition } from '../types';
import { addDays, getTodayKey } from './dateParser';

const STORAGE_KEY = 'k-day-data-v1';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function isDesktopApp(): boolean {
  return isTauri() && !isMobile();
}

function createSeedData(): AppData {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  return {
    tasks: [
      {
        id: 'seed-1',
        title: 'Pick your favorite theme in settings',
        date: today,
        time: null,
        completed: false,
        completedAt: null,
        carryCount: 0,
        originalDate: today,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seed-2',
        title: 'Try adding "coffee tomorrow 10am"',
        date: today,
        time: null,
        completed: false,
        completedAt: null,
        carryCount: 0,
        originalDate: today,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seed-3',
        title: 'Water the plants',
        date: yesterday,
        time: null,
        completed: false,
        completedAt: null,
        carryCount: 1,
        originalDate: addDays(today, -2),
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seed-4',
        title: 'Plan the weekend',
        date: tomorrow,
        time: '10:00',
        completed: false,
        completedAt: null,
        carryCount: 0,
        originalDate: tomorrow,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seed-5',
        title: 'Read a new sci-fi book',
        date: null,
        time: null,
        completed: false,
        completedAt: null,
        carryCount: 0,
        originalDate: null,
        createdAt: new Date().toISOString(),
      },
    ],
    dayMeta: {
      [addDays(today, -2)]: { sticker: '✨' },
    },
    settings: { ...DEFAULT_SETTINGS },
    petTreats: 0,
  };
}

function normalizeData(raw: Partial<AppData> | null | undefined): AppData {
  if (!raw || !Array.isArray(raw.tasks)) {
    return createSeedData();
  }
  const mergedSettings = { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) };
  if (
    mergedSettings.petStyle !== 'pixel' &&
    mergedSettings.petStyle !== 'chibi' &&
    mergedSettings.petStyle !== 'buffer'
  ) {
    mergedSettings.petStyle = 'buffer';
  }
  return {
    tasks: raw.tasks,
    dayMeta: raw.dayMeta ?? {},
    settings: mergedSettings,
    petTreats: typeof raw.petTreats === 'number' ? raw.petTreats : 0,
  };
}

export async function loadAppData(): Promise<AppData> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const data = await invoke<Partial<AppData>>('load_data');
      return normalizeData(data);
    } catch (err) {
      console.error('Failed to load from Tauri store:', err);
      return createSeedData();
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    return normalizeData(JSON.parse(raw) as Partial<AppData>);
  } catch {
    return createSeedData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('save_data', { data });
      return;
    } catch (err) {
      console.error('Failed to save to Tauri store:', err);
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in preview mode
  }
}

export async function loadCustomThemes(): Promise<ThemeDefinition[]> {
  if (!isTauri()) return [];
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<ThemeDefinition[]>('load_custom_themes');
  } catch {
    return [];
  }
}

export async function openDataFolder(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('open_data_folder');
}

export async function openThemesFolder(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('open_themes_folder');
}

export async function updateTrayProgress(done: number, total: number, showProgress: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('update_tray_progress', { done, total, showProgress });
  } catch {
    // Non-fatal
  }
}

export async function hideWindow(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().hide();
  } catch {
    // Ignore in browser
  }
}

export async function syncAutostart(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    const { enable, disable } = await import('@tauri-apps/plugin-autostart');
    if (enabled) await enable();
    else await disable();
  } catch (err) {
    console.warn('Autostart toggle unavailable:', err);
  }
}

export async function requestNotifyPermission(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    const { isPermissionGranted, requestPermission } = await import('@tauri-apps/plugin-notification');
    let granted = await isPermissionGranted();
    if (!granted) {
      const res = await requestPermission();
      granted = res === 'granted';
    }
    return granted;
  } catch {
    return false;
  }
}

export async function triggerFloatingPet(
  message: string,
  pose:
    | 'sit'
    | 'loaf'
    | 'sleep'
    | 'jump'
    | 'stretch'
    | 'drink'
    | 'watch'
    | 'coding'
    | 'entertainment'
    | 'meeting'
    | 'charge'
    | 'lowbat'
    | 'celebrate'
    | 'glasses'
    | 'snack' = 'sit',
  durationMs = 5500,
): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('trigger_floating_pet', { message, pose, durationMs });
  } catch {
    // Non-fatal
  }
}

export async function syncFloatingPet(
  mode: 'events' | 'always' | 'off',
  petEnabled: boolean,
  petStyle: 'pixel' | 'chibi' | 'buffer',
  durationSec = 4,
): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('sync_floating_pet', { mode, petEnabled, petStyle, durationSec });
  } catch {
    // Non-fatal
  }
}
