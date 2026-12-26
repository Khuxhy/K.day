import type { ThemeDefinition } from '../types';

export const BUILTIN_THEMES: ThemeDefinition[] = [
  {
    id: 'midnight-ink',
    name: 'Midnight Ink',
    mode: 'dark',
    author: 'k.day',
    colors: {
      bg: '#0f1115',
      surface: '#171a21',
      surface2: '#1f232c',
      border: 'rgba(255, 255, 255, 0.08)',
      text: '#f3f4f6',
      muted: '#8a909e',
      accent: '#7c9cff',
      accentSoft: 'rgba(124, 156, 255, 0.16)',
      accentFg: '#0b0d12',
      done: '#4ade80',
      carry: '#fbbf24',
      danger: '#f87171',
    },
    radius: '14px',
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    mode: 'light',
    author: 'k.day',
    colors: {
      bg: '#f7f3eb',
      surface: '#efe9dd',
      surface2: '#e5ddd0',
      border: 'rgba(42, 34, 24, 0.11)',
      text: '#231f1a',
      muted: '#736a5e',
      accent: '#c85a32',
      accentSoft: 'rgba(200, 90, 50, 0.14)',
      accentFg: '#fffaf3',
      done: '#2f855a',
      carry: '#b7791f',
      danger: '#c53030',
    },
    radius: '14px',
  },
  {
    id: 'matcha',
    name: 'Matcha',
    mode: 'light',
    author: 'k.day',
    colors: {
      bg: '#f0f4ec',
      surface: '#e4ecdc',
      surface2: '#d8e3cd',
      border: 'rgba(32, 52, 28, 0.11)',
      text: '#1f2e1d',
      muted: '#5e7059',
      accent: '#4f7c46',
      accentSoft: 'rgba(79, 124, 70, 0.15)',
      accentFg: '#f7faf4',
      done: '#2f855a',
      carry: '#b7791f',
      danger: '#b83b3b',
    },
    radius: '16px',
  },
  {
    id: 'retro-terminal',
    name: 'Terminal',
    mode: 'dark',
    author: 'k.day',
    colors: {
      bg: '#080c08',
      surface: '#0e150e',
      surface2: '#152015',
      border: 'rgba(74, 255, 118, 0.16)',
      text: '#b6ffc8',
      muted: '#5da670',
      accent: '#4aff76',
      accentSoft: 'rgba(74, 255, 118, 0.14)',
      accentFg: '#061006',
      done: '#4aff76',
      carry: '#ffd166',
      danger: '#ff6b6b',
    },
    font: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
    radius: '8px',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    mode: 'dark',
    author: 'k.day',
    colors: {
      bg: '#1c1220',
      surface: '#281a2d',
      surface2: '#35223b',
      border: 'rgba(255, 196, 168, 0.12)',
      text: '#ffece4',
      muted: '#b593a3',
      accent: '#ff8a65',
      accentSoft: 'rgba(255, 138, 101, 0.18)',
      accentFg: '#1f1018',
      done: '#6ee7b7',
      carry: '#fcd34d',
      danger: '#fb7185',
    },
    radius: '16px',
  },
  {
    id: 'pixel',
    name: 'Pixel Pop',
    mode: 'dark',
    author: 'k.day',
    colors: {
      bg: '#1a1c2c',
      surface: '#24273d',
      surface2: '#303452',
      border: 'rgba(148, 176, 194, 0.22)',
      text: '#f4f4f4',
      muted: '#94b0c2',
      accent: '#ffcd75',
      accentSoft: 'rgba(255, 205, 117, 0.18)',
      accentFg: '#1a1c2c',
      done: '#a7f070',
      carry: '#ef7d57',
      danger: '#b13e53',
    },
    font: "'SF Mono', 'Fira Code', Menlo, monospace",
    radius: '4px',
  },
];

export function resolveTheme(
  themes: ThemeDefinition[],
  themeId: string,
  autoSystemTheme: boolean,
): ThemeDefinition {
  if (autoSystemTheme && typeof window !== 'undefined') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const exact = themes.find((t) => t.id === themeId && t.mode === (prefersDark ? 'dark' : 'light'));
    if (exact) return exact;
    const fallbackId = prefersDark ? 'midnight-ink' : 'warm-paper';
    return themes.find((t) => t.id === fallbackId) ?? themes[0];
  }
  return themes.find((t) => t.id === themeId) ?? themes[0];
}

export function applyThemeToDocument(theme: ThemeDefinition) {
  const root = document.documentElement;
  const c = theme.colors;
  root.style.setProperty('--k-bg', c.bg);
  root.style.setProperty('--k-surface', c.surface);
  root.style.setProperty('--k-surface-2', c.surface2);
  root.style.setProperty('--k-border', c.border);
  root.style.setProperty('--k-text', c.text);
  root.style.setProperty('--k-muted', c.muted);
  root.style.setProperty('--k-accent', c.accent);
  root.style.setProperty('--k-accent-soft', c.accentSoft);
  root.style.setProperty('--k-accent-fg', c.accentFg);
  root.style.setProperty('--k-done', c.done);
  root.style.setProperty('--k-carry', c.carry);
  root.style.setProperty('--k-danger', c.danger);
  root.style.setProperty(
    '--k-font',
    theme.font ?? "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Inter, sans-serif",
  );
  root.style.setProperty('--k-radius', theme.radius ?? '14px');
}
