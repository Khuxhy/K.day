import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkForUpdates,
  isNewerVersion,
  openExternalUrl,
  pickAssetForPlatform,
} from './updater';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isNewerVersion', () => {
  it('detects newer major, minor, and patch versions', () => {
    expect(isNewerVersion('0.1.2', '0.1.1')).toBe(true);
    expect(isNewerVersion('0.2.0', '0.1.9')).toBe(true);
    expect(isNewerVersion('1.0.0', '0.99.99')).toBe(true);
  });

  it('handles leading v prefix and pre-release suffixes', () => {
    expect(isNewerVersion('v0.2.0', '0.1.1')).toBe(true);
    expect(isNewerVersion('v0.2.0-beta.1', 'v0.1.1')).toBe(true);
    expect(isNewerVersion('v0.1.1', '0.1.1')).toBe(false);
  });

  it('returns false for equal or older versions', () => {
    expect(isNewerVersion('0.1.1', '0.1.1')).toBe(false);
    expect(isNewerVersion('0.1.0', '0.1.1')).toBe(false);
    expect(isNewerVersion('0.0.9', '0.1.0')).toBe(false);
  });

  it('handles missing patch segments and non-numeric values safely', () => {
    expect(isNewerVersion('0.2', '0.1.5')).toBe(true);
    expect(isNewerVersion('0.1', '0.1.0')).toBe(false);
    expect(isNewerVersion('invalid', '0.1.1')).toBe(false);
  });
});

describe('pickAssetForPlatform', () => {
  const sampleAssets = [
    { name: 'k.day_0.2.0_aarch64.dmg', browser_download_url: 'https://example.com/arm.dmg' },
    { name: 'k.day_0.2.0_universal.dmg', browser_download_url: 'https://example.com/univ.dmg' },
    { name: 'k.day_0.2.0_x64_en-US.msi', browser_download_url: 'https://example.com/app.msi' },
    { name: 'k.day_0.2.0_x64-setup.exe', browser_download_url: 'https://example.com/setup.exe' },
    { name: 'k.day_0.2.0_amd64.deb', browser_download_url: 'https://example.com/app.deb' },
    { name: 'k.day_0.2.0_amd64.AppImage', browser_download_url: 'https://example.com/app.AppImage' },
    { name: 'k.day_android_arm64.apk', browser_download_url: 'https://example.com/app.apk' },
  ];

  it('prefers universal dmg on macOS', () => {
    expect(pickAssetForPlatform(sampleAssets, 'macos')).toEqual({
      name: 'k.day_0.2.0_universal.dmg',
      url: 'https://example.com/univ.dmg',
    });
  });

  it('prefers setup exe on Windows and falls back to msi', () => {
    expect(pickAssetForPlatform(sampleAssets, 'windows')?.name).toBe('k.day_0.2.0_x64-setup.exe');
    const msiOnly = sampleAssets.filter((a) => a.name.endsWith('.msi'));
    expect(pickAssetForPlatform(msiOnly, 'windows')?.name).toBe('k.day_0.2.0_x64_en-US.msi');
  });

  it('picks apk on Android and AppImage on Linux', () => {
    expect(pickAssetForPlatform(sampleAssets, 'android')?.name).toBe('k.day_android_arm64.apk');
    expect(pickAssetForPlatform(sampleAssets, 'linux')?.name).toBe('k.day_0.2.0_amd64.AppImage');
  });

  it('returns null for empty, incomplete, or unknown platforms', () => {
    expect(pickAssetForPlatform([], 'windows')).toBeNull();
    expect(pickAssetForPlatform([{ name: 'x.exe' }], 'windows')).toBeNull();
    expect(pickAssetForPlatform(sampleAssets, 'unknown')).toBeNull();
  });
});

describe('checkForUpdates', () => {
  it('returns update info when GitHub latest release is newer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          tag_name: 'v0.2.0',
          html_url: 'https://github.com/Khuxhy/K.day/releases/tag/v0.2.0',
          body: 'Release notes',
          published_at: '2026-12-31T00:00:00Z',
          assets: [],
        }),
      }),
    );

    const res = await checkForUpdates();
    expect(res.update?.latestVersion).toBe('0.2.0');
    expect(res.update?.downloadUrl).toBe('https://github.com/Khuxhy/K.day/releases/tag/v0.2.0');
  });

  it('returns null when already up to date or tag_name is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ tag_name: 'v0.1.1', assets: [] }),
      }),
    );
    expect((await checkForUpdates()).update).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ assets: [] }),
      }),
    );
    expect((await checkForUpdates()).update).toBeNull();
  });

  it('throws on HTTP error responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(checkForUpdates()).rejects.toThrow('Update check failed (403)');
  });
});

describe('openExternalUrl', () => {
  it('rejects non-http(s) URLs without opening a window', async () => {
    const openSpy = vi.fn();
    vi.stubGlobal('window', { open: openSpy });

    await openExternalUrl('javascript:alert(1)');
    await openExternalUrl('file:///etc/passwd');
    await openExternalUrl('');
    expect(openSpy).not.toHaveBeenCalled();

    await openExternalUrl('https://github.com/Khuxhy/K.day/releases/latest');
    expect(openSpy).toHaveBeenCalledOnce();
  });
});
