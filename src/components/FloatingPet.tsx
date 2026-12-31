import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { AppData, FloatingPetMode, PetStyle } from '../types';

type FloatingPose = 'sit' | 'loaf' | 'sleep' | 'jump' | 'stretch' | 'drink' | 'watch';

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
}

const VALID_POSES = new Set<FloatingPose>([
  'sit',
  'loaf',
  'sleep',
  'jump',
  'stretch',
  'drink',
  'watch',
]);

function normalizePose(raw?: string): FloatingPose {
  return raw && VALID_POSES.has(raw as FloatingPose) ? (raw as FloatingPose) : 'sit';
}

export function FloatingPet() {
  const [style, setStyle] = useState<PetStyle>('chibi');
  const [mode, setMode] = useState<FloatingPetMode>('events');
  const [pose, setPose] = useState<FloatingPose>('sit');
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const modeRef = useRef<FloatingPetMode>('events');
  modeRef.current = mode;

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

  // Load initial settings once
  useEffect(() => {
    invoke<Partial<AppData>>('load_data')
      .then((data) => {
        const s = data.settings;
        if (s?.petStyle === 'pixel' || s?.petStyle === 'chibi') {
          setStyle(s.petStyle);
        }
        if (s?.floatingPetMode === 'events' || s?.floatingPetMode === 'always' || s?.floatingPetMode === 'off') {
          setMode(s.floatingPetMode);
          if (s.petEnabled && s.floatingPetMode === 'always') {
            setVisible(true);
            setPose('sit');
          }
        }
      })
      .catch(() => {
        // Defaults are fine if load fails
      });
  }, []);

  // Listen to backend pet events & setting updates (event-driven, no random switching!)
  useEffect(() => {
    let unlistenEvent: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;

    listen<PetEventPayload>('kday://pet-event', (event) => {
      const p = event.payload ?? {};
      clearTimers();
      if (p.style === 'pixel' || p.style === 'chibi') setStyle(p.style);
      if (p.mode === 'events' || p.mode === 'always' || p.mode === 'off') setMode(p.mode);
      setPose(normalizePose(p.pose));
      setMessage(p.message ? p.message.trim() : null);
      setVisible(true);

      const duration = Math.max(2000, Math.min(15000, p.durationMs ?? 5500));
      bubbleTimerRef.current = window.setTimeout(() => {
        setMessage(null);
        if ((p.mode ?? modeRef.current) === 'always') {
          setPose('sit');
        }
      }, duration);

      if ((p.mode ?? modeRef.current) !== 'always') {
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
          invoke('hide_floating_pet').catch(() => {});
        }, duration + 350);
      }
    }).then((fn) => {
      unlistenEvent = fn;
    });

    listen<PetSettingsPayload>('kday://pet-settings', (event) => {
      const p = event.payload ?? {};
      if (p.style === 'pixel' || p.style === 'chibi') setStyle(p.style);
      if (p.mode === 'events' || p.mode === 'always' || p.mode === 'off') {
        setMode(p.mode);
        if (p.petEnabled && p.mode === 'always') {
          clearTimers();
          setVisible(true);
          setPose('sit');
        } else if (!p.petEnabled || p.mode === 'off') {
          clearTimers();
          setMessage(null);
          setVisible(false);
        }
      }
    }).then((fn) => {
      unlistenSettings = fn;
    });

    return () => {
      clearTimers();
      unlistenEvent?.();
      unlistenSettings?.();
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
          className="relative flex h-14 w-14 shrink-0 cursor-grab items-end justify-center bg-transparent p-0 outline-none active:cursor-grabbing"
        >
          {pose === 'sleep' && !message && (
            <span className="bagira-zzz pointer-events-none absolute -top-0.5 right-0 text-[10px] font-semibold text-muted">
              zZ
            </span>
          )}
          <img
            src={`/bagira/${style}/${
              style === 'pixel' && pose === 'drink'
                ? 'loaf'
                : style === 'pixel' && pose === 'watch'
                  ? 'sit'
                  : pose
            }.png`}
            alt={`Bagira (${pose})`}
            draggable={false}
            className="bagira-breathe h-14 w-14 object-contain object-bottom"
            style={{
              imageRendering: style === 'pixel' ? 'pixelated' : 'auto',
              filter:
                'drop-shadow(0 0 1px rgba(255,255,255,0.22)) drop-shadow(0 3px 6px rgba(0,0,0,0.35))',
            }}
          />
        </button>
      </div>
    </div>
  );
}
