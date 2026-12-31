import { useState } from 'react';
import { ArrowLeft, ArrowUpCircle, Cat, CheckCircle2, Download, FolderOpen, Palette, RefreshCw, Upload } from 'lucide-react';
import { BAGIRA_STYLES } from './BagiraPet';
import { BagiraCanvas } from './BagiraCanvas';
import { resolveSpriteSrc } from './FloatingPet';
import type { FloatingPoseName } from '../lib/petEvents';
import { isDesktopApp, openDataFolder, openThemesFolder, requestNotifyPermission, syncAutostart, triggerFloatingPet } from '../lib/storage';
import { FALLBACK_APP_VERSION, checkForUpdates, openExternalUrl, type UpdateInfo } from '../lib/updater';
import type { AppData, FloatingPetMode, Settings, ThemeDefinition } from '../types';

interface SettingsViewProps {
  settings: Settings;
  themes: ThemeDefinition[];
  treats: number;
  data: AppData;
  appVersion: string;
  availableUpdate: UpdateInfo | null;
  onUpdateFound: (info: UpdateInfo | null) => void;
  onChange: (patch: Partial<Settings>) => void;
  onImportData: (imported: AppData) => void;
  onReloadThemes: () => void;
  onBack: () => void;
}

export function SettingsView({
  settings,
  themes,
  treats,
  data,
  appVersion,
  availableUpdate,
  onUpdateFound,
  onChange,
  onImportData,
  onReloadThemes,
  onBack,
}: SettingsViewProps) {
  const desktop = isDesktopApp();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'up-to-date' | 'error'>('idle');
  const [showPoseGallery, setShowPoseGallery] = useState(false);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('idle');
    try {
      const { update } = await checkForUpdates();
      onUpdateFound(update);
      if (!update) setUpdateStatus('up-to-date');
    } catch {
      setUpdateStatus('error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `k-day-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && Array.isArray(parsed.tasks)) {
          onImportData(parsed);
        }
      } catch {
        // Ignore malformed JSON silently
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="animate-k-fade-up flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="text-[13px] font-semibold text-text">Settings</span>
      </div>

      <div className="k-scroll flex-1 space-y-4 overflow-y-auto px-3 py-3 text-[12px]">
        {/* Bagira Companion (front and center with 4-style picker!) */}
        <section className="space-y-2 rounded-xl border border-border bg-surface px-2.5 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Cat className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <div className="text-[12px] font-medium text-text">Bagira cat companion</div>
                <div className="text-[10px] text-muted">
                  {settings.petEnabled
                    ? `🐟 ${treats} treat${treats === 1 ? '' : 's'} fed · pick style :3`
                    : 'Off — turn on to hang out with Bagira'}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.petEnabled}
              aria-label="Bagira cat companion"
              onChange={(e) => onChange({ petEnabled: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-[var(--k-accent)]"
            />
          </div>

          {settings.petEnabled && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {BAGIRA_STYLES.map((opt) => {
                  const selected = settings.petStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ petStyle: opt.id })}
                      aria-label={`Choose ${opt.label} Bagira style`}
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-1.5 transition ${
                        selected
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-border bg-bg text-muted hover:bg-surface-2 hover:text-text'
                      }`}
                    >
                      {opt.id === 'buffer' ? (
                        <BagiraCanvas pose="sit" size={38} />
                      ) : (
                        <img
                          src={opt.src}
                          alt={opt.label}
                          draggable={false}
                          className="h-7 w-7 object-contain"
                          style={{
                            imageRendering: opt.id === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                      )}
                      <span className="text-[10px] font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowPoseGallery((v) => !v)}
                className="w-full rounded-lg border border-border bg-bg px-2 py-1 text-[10.5px] font-medium text-muted transition hover:bg-surface-2 hover:text-text"
              >
                {showPoseGallery ? 'Hide pose gallery' : 'Preview all 15 Bagira poses'}
              </button>

              {showPoseGallery && (
                <div className="grid grid-cols-5 gap-1 rounded-lg border border-border bg-bg p-1.5">
                  {(
                    [
                      ['sit', 'Sit'],
                      ['loaf', 'Loaf'],
                      ['sleep', 'Sleep'],
                      ['watch', 'Watch'],
                      ['coding', 'Coding'],
                      ['meeting', 'Teams'],
                      ['entertainment', 'Browser'],
                      ['charge', 'Charge'],
                      ['lowbat', 'Low Bat'],
                      ['glasses', 'Glasses'],
                      ['drink', 'Drink'],
                      ['snack', 'Snack'],
                      ['celebrate', 'Party'],
                      ['jump', 'Jump'],
                      ['stretch', 'Stretch'],
                    ] as Array<[FloatingPoseName, string]>
                  ).map(([pose, label]) => {
                    const src = resolveSpriteSrc(pose, settings.petStyle === 'chibi' ? 'chibi' : 'pixel');
                    return (
                      <button
                        key={pose}
                        type="button"
                        onClick={() =>
                          triggerFloatingPet(
                            label,
                            pose,
                            (settings.petMessageDurationSec ?? 4) * 1000,
                          )
                        }
                        title={`Preview ${label}`}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-md p-1 transition hover:bg-surface-2"
                      >
                        {settings.petStyle === 'buffer' ? (
                          <BagiraCanvas pose={pose} size={36} />
                        ) : (
                          <img
                            src={src}
                            alt={label}
                            draggable={false}
                            className="h-9 w-9 object-contain"
                            style={{
                              imageRendering: src.includes('/pixel/') ? 'pixelated' : 'auto',
                            }}
                          />
                        )}
                        <span className="text-[8.5px] text-muted">{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {desktop && (
                <>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10.5px] text-muted">Floating overlay</span>
                    <div className="flex items-center gap-1">
                      <div className="flex rounded-lg border border-border bg-bg p-0.5 text-[10px]">
                        {(['events', 'always', 'off'] as FloatingPetMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => onChange({ floatingPetMode: m })}
                            className={`rounded-md px-1.5 py-0.5 capitalize transition ${
                              (settings.floatingPetMode ?? 'events') === m
                                ? 'bg-accent font-medium text-accent-fg'
                                : 'text-muted hover:text-text'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                      {(settings.floatingPetMode ?? 'events') !== 'off' && (
                        <button
                          type="button"
                          onClick={() =>
                            triggerFloatingPet(
                              'hi my name is bagira :3',
                              'sit',
                              (settings.petMessageDurationSec ?? 4) * 1000,
                            )
                          }
                          className="rounded-md border border-border bg-bg px-1.5 py-0.5 text-[10px] text-text transition hover:bg-surface-2"
                          title="Preview floating Bagira"
                        >
                          Peek
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] text-muted">Message duration</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={1}
                        max={15}
                        value={settings.petMessageDurationSec ?? 4}
                        onChange={(e) =>
                          onChange({
                            petMessageDurationSec: Math.max(
                              1,
                              Math.min(15, Number(e.target.value) || 4),
                            ),
                          })
                        }
                        className="w-20 accent-[var(--k-accent)]"
                      />
                      <span className="w-6 text-right tabular-nums text-[10.5px] text-text">
                        {settings.petMessageDurationSec ?? 4}s
                      </span>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </section>

        {/* Themes */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
              <Palette className="h-3 w-3" /> Themes
            </span>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
              <input
                type="checkbox"
                checked={settings.autoSystemTheme}
                onChange={(e) => onChange({ autoSystemTheme: e.target.checked })}
                className="accent-[var(--k-accent)]"
              />
              Auto
            </label>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {themes.map((t) => {
              const active = settings.themeId === t.id && !settings.autoSystemTheme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChange({ themeId: t.id, autoSystemTheme: false })}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                    active
                      ? 'border-accent bg-accent-soft text-text'
                      : 'border-border bg-surface text-text hover:bg-surface-2'
                  }`}
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/15"
                    style={{ background: t.colors.bg }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: t.colors.accent }}
                    />
                  </span>
                  <span className="truncate text-[11.5px] font-medium">{t.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Wellness Reminders (desktop floating Bagira + notifications) */}
        {desktop && (
          <section className="space-y-2 border-t border-border pt-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Wellness
            </span>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12px] text-text">Hydration reminder</div>
                <div className="text-[10px] text-muted">Every {settings.hydrationIntervalMin ?? 60} min</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    triggerFloatingPet(
                      'sip some water pls :3',
                      'drink',
                      (settings.petMessageDurationSec ?? 4) * 1000,
                    )
                  }
                  className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] text-text transition hover:bg-surface-2"
                >
                  Test
                </button>
                <input
                  type="number"
                  min={5}
                  max={360}
                  value={settings.hydrationIntervalMin ?? 60}
                  disabled={!(settings.hydrationEnabled ?? true)}
                  onChange={(e) => {
                    const v = Math.max(5, Math.min(360, Number(e.target.value) || 60));
                    onChange({ hydrationIntervalMin: v });
                  }}
                  className="w-12 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-[11px] text-text outline-none disabled:opacity-40"
                />
                <input
                  type="checkbox"
                  checked={settings.hydrationEnabled ?? true}
                  onChange={(e) => onChange({ hydrationEnabled: e.target.checked })}
                  className="accent-[var(--k-accent)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12px] text-text">Eye care (20-20-20)</div>
                <div className="text-[10px] text-muted">Every {settings.eyeCareIntervalMin ?? 20} min</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    triggerFloatingPet(
                      'look away 20s — rest ur eyes ^_^',
                      'glasses',
                      (settings.petMessageDurationSec ?? 4) * 1000,
                    )
                  }
                  className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] text-text transition hover:bg-surface-2"
                >
                  Test
                </button>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={settings.eyeCareIntervalMin ?? 20}
                  disabled={!(settings.eyeCareEnabled ?? true)}
                  onChange={(e) => {
                    const v = Math.max(5, Math.min(240, Number(e.target.value) || 20));
                    onChange({ eyeCareIntervalMin: v });
                  }}
                  className="w-12 rounded border border-border bg-surface px-1.5 py-0.5 text-center text-[11px] text-text outline-none disabled:opacity-40"
                />
                <input
                  type="checkbox"
                  checked={settings.eyeCareEnabled ?? true}
                  onChange={(e) => onChange({ eyeCareEnabled: e.target.checked })}
                  className="accent-[var(--k-accent)]"
                />
              </div>
            </div>
          </section>
        )}

        {/* Notifications */}
        <section className="space-y-2 border-t border-border pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Notifications
          </span>

          <div className="flex items-center justify-between">
            <span>Morning digest</span>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={settings.morningDigestTime}
                disabled={!settings.morningDigestEnabled}
                onChange={(e) => onChange({ morningDigestTime: e.target.value })}
                className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] text-text outline-none disabled:opacity-40"
              />
              <input
                type="checkbox"
                checked={settings.morningDigestEnabled}
                onChange={async (e) => {
                  const next = e.target.checked;
                  if (next) await requestNotifyPermission();
                  onChange({ morningDigestEnabled: next });
                }}
                className="accent-[var(--k-accent)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span>Evening sweep nudge</span>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={settings.eveningSweepTime}
                disabled={!settings.eveningSweepEnabled}
                onChange={(e) => onChange({ eveningSweepTime: e.target.value })}
                className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] text-text outline-none disabled:opacity-40"
              />
              <input
                type="checkbox"
                checked={settings.eveningSweepEnabled}
                onChange={async (e) => {
                  const next = e.target.checked;
                  if (next) await requestNotifyPermission();
                  onChange({ eveningSweepEnabled: next });
                }}
                className="accent-[var(--k-accent)]"
              />
            </div>
          </div>
        </section>

        {/* Preferences */}
        <section className="space-y-2 border-t border-border pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Preferences
          </span>

          <div className="flex items-center justify-between">
            <span>Week starts on</span>
            <div className="flex rounded-lg border border-border bg-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onChange({ weekStartsOn: 1 })}
                className={`rounded-md px-2 py-0.5 transition ${
                  settings.weekStartsOn === 1 ? 'bg-accent text-accent-fg font-medium' : 'text-muted'
                }`}
              >
                Mon
              </button>
              <button
                type="button"
                onClick={() => onChange({ weekStartsOn: 0 })}
                className={`rounded-md px-2 py-0.5 transition ${
                  settings.weekStartsOn === 0 ? 'bg-accent text-accent-fg font-medium' : 'text-muted'
                }`}
              >
                Sun
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between">
            <span>Subtle check sounds</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onChange({ soundEnabled: e.target.checked })}
              className="accent-[var(--k-accent)]"
            />
          </label>

          {desktop && (
            <>
              <label className="flex cursor-pointer items-center justify-between">
                <span>Show progress in tray icon</span>
                <input
                  type="checkbox"
                  checked={settings.showTrayProgress}
                  onChange={(e) => onChange({ showTrayProgress: e.target.checked })}
                  className="accent-[var(--k-accent)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between">
                <span>Launch at login</span>
                <input
                  type="checkbox"
                  checked={settings.launchAtLogin}
                  onChange={async (e) => {
                    const next = e.target.checked;
                    onChange({ launchAtLogin: next });
                    await syncAutostart(next);
                  }}
                  className="accent-[var(--k-accent)]"
                />
              </label>

              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>Quick-add shortcut</span>
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-text">
                  {settings.globalShortcut.replace('CommandOrControl', '⌘/Ctrl')}
                </kbd>
              </div>
            </>
          )}
        </section>

        {/* Updates (macOS, Windows & Android) */}
        <section className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Updates
            </span>
            <span className="text-[10.5px] text-muted">
              v{appVersion || FALLBACK_APP_VERSION}
            </span>
          </div>

          <label className="flex cursor-pointer items-center justify-between">
            <span>Check for updates automatically</span>
            <input
              type="checkbox"
              checked={settings.autoCheckUpdates ?? true}
              onChange={(e) => onChange({ autoCheckUpdates: e.target.checked })}
              className="accent-[var(--k-accent)]"
            />
          </label>

          {availableUpdate ? (
            <div className="rounded-lg border border-accent/40 bg-accent-soft p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-accent">
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  v{availableUpdate.latestVersion} available
                </span>
                <button
                  type="button"
                  onClick={() => openExternalUrl(availableUpdate.downloadUrl)}
                  className="rounded-md bg-accent px-2 py-0.5 text-[10.5px] font-medium text-accent-fg transition hover:opacity-90"
                >
                  Download
                </button>
              </div>
              {availableUpdate.assetName && (
                <div className="mt-1 truncate text-[10px] text-muted">
                  {availableUpdate.assetName}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCheckUpdate}
                disabled={checkingUpdate}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 text-muted ${checkingUpdate ? 'animate-spin' : ''}`} />
                {checkingUpdate ? 'Checking...' : 'Check for updates'}
              </button>
              {updateStatus === 'up-to-date' && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] text-done">
                  <CheckCircle2 className="h-3 w-3" /> Up to date
                </span>
              )}
              {updateStatus === 'error' && (
                <span className="shrink-0 text-[10.5px] text-danger">Offline / failed</span>
              )}
            </div>
          )}
        </section>

        {/* Backup (works everywhere — desktop & browser!) */}
        <section className="space-y-1.5 border-t border-border pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Backup
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2"
            >
              <Download className="h-3.5 w-3.5 text-muted" /> Export JSON
            </button>
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2">
              <Upload className="h-3.5 w-3.5 text-muted" /> Import JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  handleImport(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </section>

        {/* Local Files (desktop only — no disabled clutter in browser preview) */}
        {desktop && (
          <section className="space-y-1.5 border-t border-border pt-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Local-first files
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => openDataFolder()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2"
              >
                <FolderOpen className="h-3.5 w-3.5 text-muted" /> Data folder
              </button>
              <button
                type="button"
                onClick={() => openThemesFolder()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2"
              >
                <Palette className="h-3.5 w-3.5 text-muted" /> Themes folder
              </button>
            </div>
            <button
              type="button"
              onClick={onReloadThemes}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[11px] text-text transition hover:bg-surface-2"
            >
              <RefreshCw className="h-3 w-3 text-muted" /> Reload custom themes
            </button>
          </section>
        )}
      </div>

      <div className="border-t border-border px-3 py-2 text-center text-[10.5px] font-medium text-muted">
        k.day by khuxhy
      </div>
    </div>
  );
}
