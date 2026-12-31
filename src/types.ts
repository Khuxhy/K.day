export type TaskRecurrence = 'daily' | 'weekdays' | 'weekly';

export interface Task {
  id: string;
  title: string;
  /** YYYY-MM-DD, or null when stored in Someday */
  date: string | null;
  /** Optional HH:mm (24h) reminder time */
  time: string | null;
  /** Optional automatic recurrence rule */
  recurrence?: TaskRecurrence | null;
  completed: boolean;
  completedAt: string | null;
  /** True once this task has contributed +1 to Bagira's treat count */
  treatAwarded?: boolean;
  carryCount: number;
  originalDate: string | null;
  createdAt: string;
}

export interface DayMeta {
  sticker?: string;
}

export type PetStyle = 'pixel' | 'chibi' | 'buffer';
export type FloatingPetMode = 'events' | 'always' | 'off';

export interface PetPosition {
  x: number;
  y: number;
}

export interface Settings {
  themeId: string;
  autoSystemTheme: boolean;
  morningDigestEnabled: boolean;
  morningDigestTime: string;
  eveningSweepEnabled: boolean;
  eveningSweepTime: string;
  soundEnabled: boolean;
  weekStartsOn: 0 | 1; // 0 = Sun, 1 = Mon
  launchAtLogin: boolean;
  globalShortcut: string;
  showTrayProgress: boolean;
  petEnabled: boolean;
  petStyle: PetStyle;
  floatingPetMode?: FloatingPetMode;
  floatingPetPos?: PetPosition | null;
  petMessageDurationSec?: number;
  autoCheckUpdates?: boolean;
  hydrationEnabled?: boolean;
  hydrationIntervalMin?: number;
  eyeCareEnabled?: boolean;
  eyeCareIntervalMin?: number;
}

export interface AppData {
  tasks: Task[];
  dayMeta: Record<string, DayMeta>;
  settings: Settings;
  petTreats: number;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  author?: string;
  colors: {
    bg: string;
    surface: string;
    surface2: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    accentSoft: string;
    accentFg: string;
    done: string;
    carry: string;
    danger: string;
  };
  font?: string;
  radius?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  themeId: 'midnight-ink',
  autoSystemTheme: false,
  morningDigestEnabled: true,
  morningDigestTime: '09:00',
  eveningSweepEnabled: true,
  eveningSweepTime: '20:00',
  soundEnabled: true,
  weekStartsOn: 1,
  launchAtLogin: false,
  globalShortcut: 'CommandOrControl+Shift+T',
  showTrayProgress: true,
  petEnabled: true,
  petStyle: 'chibi',
  floatingPetMode: 'events',
  floatingPetPos: null,
  petMessageDurationSec: 4,
  autoCheckUpdates: true,
  hydrationEnabled: true,
  hydrationIntervalMin: 60,
  eyeCareEnabled: true,
  eyeCareIntervalMin: 20,
};
