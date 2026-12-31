import { isMobile, isTauri } from './storage';

export type PlatformKind = 'macos' | 'windows' | 'linux' | 'android' | 'unknown';

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  downloadUrl: string;
  assetName: string | null;
  releaseNotes: string;
  publishedAt: string | null;
}

const REPO_LATEST_RELEASE_API = 'https://api.github.com/repos/Khuxhy/K.day/releases/latest';
const RELEASES_PAGE_URL = 'https://github.com/Khuxhy/K.day/releases/latest';
export const FALLBACK_APP_VERSION = '0.1.1';

export function detectPlatform(): PlatformKind {
  if (isMobile()) {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'android';
    return 'unknown';
  }
  if (typeof navigator === 'undefined') return 'unknown';
  const p = `${navigator.platform} ${navigator.userAgent}`.toLowerCase();
  if (p.includes('win')) return 'windows';
  if (p.includes('mac')) return 'macos';
  if (p.includes('linux')) return 'linux';
  return 'unknown';
}

function parseSemver(v: string): number[] {
  return v
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((n) => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) ? parsed : 0;
    });
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseSemver(latest);
  const b = parseSemver(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

interface GithubAsset {
  name?: string;
  browser_download_url?: string;
}

interface GithubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  body?: string;
  published_at?: string;
  assets?: GithubAsset[];
}

export function pickAssetForPlatform(
  assets: GithubAsset[],
  platform: PlatformKind,
): { url: string; name: string } | null {
  const list = assets.filter((a): a is { name: string; browser_download_url: string } =>
    Boolean(a.name && a.browser_download_url),
  );
  if (list.length === 0) return null;

  const find = (pred: (name: string) => boolean) => {
    const match = list.find((a) => pred(a.name.toLowerCase()));
    return match ? { url: match.browser_download_url, name: match.name } : null;
  };

  if (platform === 'macos') {
    return (
      find((n) => n.endsWith('.dmg') && n.includes('universal')) ??
      find((n) => n.endsWith('.dmg'))
    );
  }
  if (platform === 'windows') {
    return (
      find((n) => n.endsWith('.exe') && n.includes('setup')) ??
      find((n) => n.endsWith('.exe')) ??
      find((n) => n.endsWith('.msi'))
    );
  }
  if (platform === 'android') {
    return find((n) => n.endsWith('.apk'));
  }
  if (platform === 'linux') {
    return (
      find((n) => n.endsWith('.appimage')) ??
      find((n) => n.endsWith('.deb')) ??
      find((n) => n.endsWith('.rpm'))
    );
  }
  return null;
}

export async function getAppVersion(): Promise<string> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const v = await invoke<string>('get_app_version');
      if (v) return v;
    } catch {
      // Fallback below
    }
  }
  return FALLBACK_APP_VERSION;
}

export async function checkForUpdates(signal?: AbortSignal): Promise<{
  currentVersion: string;
  update: UpdateInfo | null;
}> {
  const currentVersion = await getAppVersion();
  const res = await fetch(REPO_LATEST_RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Update check failed (${res.status})`);
  }
  const release = (await res.json()) as GithubReleaseResponse;
  const tag = (release.tag_name ?? '').trim();
  const latestVersion = tag.replace(/^v/i, '');
  if (!latestVersion || !isNewerVersion(latestVersion, currentVersion)) {
    return { currentVersion, update: null };
  }

  const platform = detectPlatform();
  const picked = pickAssetForPlatform(release.assets ?? [], platform);
  const releaseUrl = release.html_url || RELEASES_PAGE_URL;

  return {
    currentVersion,
    update: {
      currentVersion,
      latestVersion,
      releaseUrl,
      downloadUrl: picked?.url ?? releaseUrl,
      assetName: picked?.name ?? null,
      releaseNotes: (release.body ?? '').trim(),
      publishedAt: release.published_at ?? null,
    },
  };
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!/^https?:\/\//i.test(url)) return;
  if (isTauri() && !isMobile()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('open_external_url', { url });
      return;
    } catch {
      // Fall back to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
