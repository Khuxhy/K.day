import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { BagiraCanvas } from './BagiraCanvas';
import type { AppData, FloatingPetMode, PetStyle } from '../types';
import type { FloatingPoseName } from '../lib/petEvents';

type ActiveCategory = 'coding' | 'meeting' | 'entertainment' | 'idle';

interface PetEventPayload {
  message?: string;
  pose?: string;
  durationMs?: number;
  style?: PetStyle;
  mode?: FloatingPetMode;
}

interface PetSettingsPayload {
  mode?: FloatingPetMode;
  petEnabled?: boolean;
  style?: PetStyle;
  durationSec?: number;
}

interface ActiveAppPayload {
  app?: string;
  category?: ActiveCategory;
}

const VALID_POSES = new Set<FloatingPoseName>([
  'sit',
  'loaf',
  'sleep',
  'jump',
  'stretch',
  'drink',
  'watch',
  'coding',
  'entertainment',
  'meeting',
  'charge',
  'lowbat',
  'celebrate',
  'glasses',
  'snack',
]);

const PIXEL_POSES = new Set<string>([
  'sit',
  'loaf',
  'sleep',
  'walk1',
  'walk2',
  'jump',
  'stretch',
  'coding',
  'meeting',
  'entertainment',
  'charge',
  'lowbat',
  'glasses',
]);

const CHIBI_POSES = new Set<string>([
  'sit',
  'loaf',
  'sleep',
  'walk1',
  'walk2',
  'jump',
  'stretch',
  'drink',
  'watch',
]);

export function resolveSpriteSrc(pose: FloatingPoseName, style: PetStyle): string {
  // Always use the exact matching crisp sprite when available in the chosen style,
  // then fall back to the matching pose in the other style, then closest base pose.
  if (style === 'pixel') {
    if (PIXEL_POSES.has(pose)) return `/bagira/pixel/${pose}.png`;
    if (pose === 'drink' || pose === 'watch') return `/bagira/chibi/${pose}.png`;
    if (pose === 'celebrate') return '/bagira/pixel/jump.png';
    if (pose === 'snack') return '/bagira/pixel/sit.png';
    return '/bagira/pixel/sit.png';
  }
  if (CHIBI_POSES.has(pose)) return `/bagira/chibi/${pose}.png`;
  if (PIXEL_POSES.has(pose)) return `/bagira/pixel/${pose}.png`;
  if (pose === 'celebrate') return '/bagira/chibi/jump.png';
  if (pose === 'snack') return '/bagira/chibi/sit.png';
  return '/bagira/chibi/sit.png';
}

function normalizePose(raw?: string): FloatingPoseName {
  return raw && VALID_POSES.has(raw as FloatingPoseName) ? (raw as FloatingPoseName) : 'sit';
}

function categoryToPose(cat: ActiveCategory): FloatingPoseName {
  if (cat === 'coding') return 'coding';
  if (cat === 'meeting') return 'meeting';
  if (cat === 'entertainment') return 'entertainment';
  return 'sit';
}

function poseAccentBadge(pose: FloatingPoseName): string | null {
  if (pose === 'celebrate') return '✨';
  if (pose === 'snack') return '🐟';
  if (pose === 'drink') return '💧';
  if (pose === 'charge') return '⚡';
  if (pose === 'sleep') return 'zZ';
  return null;
}

export function FloatingPet() {
  const [style, setStyle] = useState<PetStyle>('pixel');
  const [mode, setMode] = useState<FloatingPetMode>('events');
  const [basePose, setBasePose] = useState<FloatingPoseName>('sit');
  const [eventPose, setEventPose] = useState<FloatingPoseName | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const modeRef = useRef<FloatingPetMode>('events');
  modeRef.current = mode;
  const durationSecRef = useRef<number>(4);

  const hideTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);

  const clearTimers = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  };

  useEffect(() => {
    invoke<Partial<AppData>>('load_data')
      .then((data) => {
        const s = data.settings;
        if (s?.petStyle === 'pixel' || s?.petStyle === 'chibi' || s?.petStyle === 'buffer') {
          setStyle(s.petStyle);
        }
        if (typeof s?.petMessageDurationSec === 'number') {
          durationSecRef.current = Math.max(1, Math.min(15, s.petMessageDurationSec));
        }
        if (
          s?.floatingPetMode === 'events' ||
          s?.floatingPetMode === 'always' ||
          s?.floatingPetMode === 'off'
        ) {
          setMode(s.floatingPetMode);
          if (s.petEnabled && s.floatingPetMode === 'always') {
            setVisible(true);
          }
        }
      })
      .catch(() => {
        // Defaults are fine
      });
  }, []);

  useEffect(() => {
    let disposed = false;
    let unlistenEvent: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
    let unlistenApp: (() => void) | undefined;

    listen<PetEventPayload>('kday://pet-event', (event) => {
      if (disposed) return;
      const p = event.payload ?? {};
      clearTimers();
      if (p.style === 'pixel' || p.style === 'chibi' || p.style === 'buffer') setStyle(p.style);
      if (p.mode === 'events' || p.mode === 'always' || p.mode === 'off') setMode(p.mode);
      setEventPose(normalizePose(p.pose));
      setMessage(p.message ? p.message.trim() : null);
      setVisible(true);

      const userMs = Math.max(1, Math.min(15, durationSecRef.current)) * 1000;
      const duration = p.durationMs ? Math.max(1000, Math.min(15000, p.durationMs)) : userMs;
      bubbleTimerRef.current = window.setTimeout(() => {
        setMessage(null);
        setEventPose(null);
      }, duration);

      if ((p.mode ?? modeRef.current) !== 'always') {
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
          invoke('hide_floating_pet').catch(() => {});
        }, duration + 250);
      }
    }).then((fn) => {
      if (disposed) fn();
      else unlistenEvent = fn;
    });

    listen<PetSettingsPayload>('kday://pet-settings', (event) => {
      if (disposed) return;
      const p = event.payload ?? {};
      if (typeof p.durationSec === 'number') {
        durationSecRef.current = Math.max(1, Math.min(15, p.durationSec));
      }
      if (p.style === 'pixel' || p.style === 'chibi' || p.style === 'buffer') setStyle(p.style);
      if (p.mode === 'events' || p.mode === 'always' || p.mode === 'off') {
        setMode(p.mode);
        if (p.petEnabled && p.mode === 'always') {
          clearTimers();
          setVisible(true);
        } else if (!p.petEnabled || p.mode === 'off') {
          clearTimers();
          setMessage(null);
          setEventPose(null);
          setVisible(false);
        }
      }
    }).then((fn) => {
      if (disposed) fn();
      else unlistenSettings = fn;
    });

    listen<ActiveAppPayload>('kday://active-app', (event) => {
      if (disposed) return;
      const cat = event.payload?.category ?? 'idle';
      setBasePose(categoryToPose(cat));
    }).then((fn) => {
      if (disposed) fn();
      else unlistenApp = fn;
    });

    return () => {
      disposed = true;
      clearTimers();
      unlistenEvent?.();
      unlistenSettings?.();
      unlistenApp?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    dragStartRef.current = { x: e.screenX, y: e.screenY };
    draggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start || draggedRef.current) return;
    if (Math.hypot(e.screenX - start.x, e.screenY - start.y) >= 5) {
      draggedRef.current = true;
      dragStartRef.current = null;
      getCurrentWindow()
        .startDragging()
        .then(async () => {
          const pos = await getCurrentWindow().outerPosition();
          const scale = await getCurrentWindow().scaleFactor();
          await invoke('save_floating_pet_position', {
            x: pos.x / scale,
            y: pos.y / scale,
          });
        })
        .catch(() => {
          // Non-fatal
        });
    }
  };

  const handlePointerUp = () => {
    const wasDrag = draggedRef.current;
    dragStartRef.current = null;
    draggedRef.current = false;
    if (!wasDrag) {
      invoke('open_main_from_pet').catch(() => {});
    }
  };

  const activePose = eventPose ?? basePose;
  const spriteSrc = resolveSpriteSrc(activePose, style);
  const isPixelArt = spriteSrc.includes('/pixel/');
  const accent = poseAccentBadge(activePose);
  const animClass =
    activePose === 'coding'
      ? 'bagira-anim-coding'
      : activePose === 'meeting'
        ? 'bagira-anim-meeting'
        : activePose === 'entertainment'
          ? 'bagira-anim-movie'
          : activePose === 'charge'
            ? 'bagira-anim-charge'
            : activePose === 'lowbat'
              ? 'bagira-anim-drowsy'
              : activePose === 'celebrate' || activePose === 'jump'
                ? 'bagira-bounce'
                : 'bagira-breathe';

  return (
    <div className="flex h-full w-full items-end justify-end bg-transparent p-2 select-none">
      <div
        className={`flex items-end gap-1.5 transition-all duration-300 ${
          visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
        }`}
      >
        {message && (
          <div className="max-w-[156px] rounded-xl rounded-br-sm border border-border bg-surface-2 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-text shadow-lg">
            {message}
          </div>
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          aria-label="Bagira — click to open k.day or drag to move"
          title="Click to open k.day · Drag to move"
          className="relative flex h-16 w-16 shrink-0 cursor-grab items-end justify-center bg-transparent p-0 outline-none active:cursor-grabbing"
        >
          {/* Live context overlay indicators (pure CSS, zero extra image files) */}
          {activePose === 'meeting' && (
            <span className="bagira-pulse pointer-events-none absolute right-0.5 top-1 h-2 w-2 rounded-full bg-done shadow-[0_0_6px_rgba(74,222,128,0.9)]" />
          )}
          {activePose === 'lowbat' && (
            <span className="bagira-pulse pointer-events-none absolute right-0.5 top-1 h-2 w-2 rounded-full bg-danger shadow-[0_0_6px_rgba(248,113,113,0.9)]" />
          )}
          {accent && (
            <span
              className={`pointer-events-none absolute -top-0.5 right-0 text-[11px] font-semibold leading-none ${
                accent === 'zZ' ? 'bagira-zzz text-muted' : 'bagira-float-mini'
              }`}
            >
              {accent}
            </span>
          )}
          {style === 'buffer' ? (
            <BagiraCanvas pose={activePose} size={72} />
          ) : (
            <img
              src={spriteSrc}
              alt={`Bagira (${activePose})`}
              draggable={false}
              className={`${animClass} h-16 w-16 object-contain object-bottom`}
              style={{
                imageRendering: isPixelArt ? 'pixelated' : 'auto',
                filter:
                  activePose === 'charge' || activePose === 'entertainment'
                    ? undefined
                    : 'drop-shadow(0 0 1px rgba(255,255,255,0.2)) drop-shadow(0 3px 6px rgba(0,0,0,0.38))',
              }}
            />
          )}
        </button>
      </div>
    </div>
  );
}
