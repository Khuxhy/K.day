import { useEffect, useRef, useState } from 'react';
import { BagiraCanvas } from './BagiraCanvas';
import type { FloatingPoseName } from '../lib/petEvents';
import type { PetStyle } from '../types';

export const BAGIRA_STYLES: Array<{ id: PetStyle; label: string; src: string }> = [
  { id: 'buffer', label: 'BGRA 4K', src: '' },
  { id: 'pixel', label: 'Pixel', src: '/bagira/pixel/sit.png' },
  { id: 'chibi', label: 'Chibi', src: '/bagira/chibi/sit.png' },
];

type BagiraPose = 'sit' | 'walk1' | 'walk2' | 'jump' | 'stretch' | 'loaf' | 'sleep' | 'drink' | 'watch';
type BagiraAction = 'sit' | 'jump' | 'stretch' | 'loaf' | 'sleep' | 'munch' | 'drink' | 'watch';

const BASE_POSES: BagiraPose[] = ['sit', 'walk1', 'walk2', 'jump', 'stretch', 'loaf', 'sleep'];
const CHIBI_EXTRA_POSES: BagiraPose[] = ['drink', 'watch'];
const preloadedStyles = new Set<PetStyle>();
const PET_POS_KEY = 'kday-bagira-pos-v1';

interface BagiraPetProps {
  /** Which Bagira artwork style to display (pixel or chibi) */
  style: PetStyle;
  /** Total treats earned from completed tasks */
  treats: number;
  /** Increment when a task is completed */
  checkPulse: number;
  /** Increment when all Today tasks are completed */
  allDonePulse: number;
  /** True when Today has zero tasks */
  isEmptyDay: boolean;
  /** True when there are unfinished carried tasks */
  hasLeftovers: boolean;
  /** True while the user is actively typing in quick-add */
  isTyping?: boolean;
}

interface DialogueLine {
  text: string;
  action: BagiraAction;
  badge: string;
}

const DIALOGUES: DialogueLine[] = [
  { text: 'hi my name is bagira :3', action: 'sit', badge: '🧡' },
  { text: 'prrr... you got this :)', action: 'loaf', badge: '🧡' },
  { text: 'one tiny step at a time :D', action: 'sit', badge: '✦' },
  { text: '*slow blink* ^_^', action: 'loaf', badge: '🧡' },
  { text: 'pet me again? :3', action: 'sit', badge: '🐾' },
  { text: 'big stretch!! ^_^', action: 'stretch', badge: '✦' },
  { text: 'drink some water pls :D', action: 'sit', badge: '💧' },
  { text: 'loaf mode activated :3', action: 'loaf', badge: '🍞' },
  { text: 'did u eat today? o_o', action: 'sit', badge: '🧡' },
  { text: 'nap break later? -_-', action: 'sleep', badge: 'z' },
  { text: 'finish a task = snack pls :P', action: 'sit', badge: '🐟' },
  { text: 'drag me anywhere! :D', action: 'jump', badge: '🐾' },
  { text: 'don’t rush, u’re doing great :)', action: 'loaf', badge: '🧡' },
  { text: 'zero guilt, fresh start :)', action: 'loaf', badge: '🧡' },
  { text: 'head scratches pls ^_^', action: 'stretch', badge: '🧡' },
];

const TREAT_EMOJIS = ['🐟', '🍣', '🍤', '🍗'];

const TREAT_LINES = [
  'nom nom nom!! thanks :D',
  'yum!! fishy treat =^.^=',
  'best human ever!! ^_^',
  'cronch cronch :3',
  'snack time!! +1 purr :)',
  'delicious!! more tasks pls :P',
];

const FEAST_LINES = [
  'all done! tuna time!! :D',
  'today is cleared!! =^.^=',
  '100%!! best day ever ^_^',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function loadSavedPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(PET_POS_KEY);
    if (!raw) return { x: 84, y: 84 };
    const parsed = JSON.parse(raw) as { x?: number; y?: number };
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: clamp(parsed.x, 10, 90), y: clamp(parsed.y, 12, 95) };
    }
  } catch {
    // Ignore storage issues
  }
  return { x: 84, y: 84 };
}

function getBaseAction(isEmptyDay: boolean, hasLeftovers: boolean): BagiraAction {
  if (isEmptyDay) return 'sleep';
  if (hasLeftovers) return 'loaf';
  return 'sit';
}

export function BagiraPet({
  style,
  treats,
  checkPulse,
  allDonePulse,
  isEmptyDay,
  hasLeftovers,
  isTyping = false,
}: BagiraPetProps) {
  const baseAction = getBaseAction(isEmptyDay, hasLeftovers);
  const [eventAction, setEventAction] = useState<BagiraAction | null>(null);
  const [munchFrame, setMunchFrame] = useState<'sit' | 'loaf'>('sit');
  const [bubble, setBubble] = useState<string | null>(null);
  const [badge, setBadge] = useState<string | null>(null);
  const [badgeKey, setBadgeKey] = useState(0);
  const [treatsBurst, setTreatsBurst] = useState<Array<{ id: number; emoji: string; dx: number }>>([]);
  const [pos, setPos] = useState<{ x: number; y: number }>(loadSavedPos);
  const posRef = useRef(pos);
  posRef.current = pos;
  const [dragging, setDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    moved: boolean;
  } | null>(null);

  const deckRef = useRef<number[]>([]);
  const tapCountRef = useRef(0);
  const eventTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const treatTimerRef = useRef<number | null>(null);
  const treatIdRef = useRef(0);
  const mountedRef = useRef(true);
  const prevCheckPulseRef = useRef(checkPulse);
  const prevAllDonePulseRef = useRef(allDonePulse);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (eventTimerRef.current) window.clearTimeout(eventTimerRef.current);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (treatTimerRef.current) window.clearTimeout(treatTimerRef.current);
    };
  }, []);

  // Preload active style sprites once per session
  useEffect(() => {
    if (style === 'buffer' || preloadedStyles.has(style)) return;
    preloadedStyles.add(style);
    const list = style === 'chibi' ? [...BASE_POSES, ...CHIBI_EXTRA_POSES] : BASE_POSES;
    list.forEach((p) => {
      const img = new Image();
      img.src = `/bagira/${style}/${p}.png`;
    });
  }, [style]);

  // Subtle alternating chewing frame only during active munch event
  useEffect(() => {
    if (eventAction !== 'munch') return;
    const id = window.setInterval(() => {
      setMunchFrame((prev) => (prev === 'sit' ? 'loaf' : 'sit'));
    }, 220);
    return () => window.clearInterval(id);
  }, [eventAction]);

  const showBubble = (text: string, nextBadge: string, duration = 2600) => {
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    setBubble(text);
    setBadge(nextBadge);
    setBadgeKey((k) => k + 1);
    bubbleTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setBubble(null);
      setBadge(null);
    }, duration);
  };

  const triggerEventAction = (next: BagiraAction, durationMs: number) => {
    if (eventTimerRef.current) window.clearTimeout(eventTimerRef.current);
    setEventAction(next);
    eventTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setEventAction(null);
    }, durationMs);
  };

  // Drop falling treats whenever a task is completed
  const dropTreats = (count: number, line: string, duration = 2600, nextAction: BagiraAction = 'munch') => {
    const spawned = Array.from({ length: count }, (_, i) => ({
      id: ++treatIdRef.current,
      emoji: TREAT_EMOJIS[(treatIdRef.current + i) % TREAT_EMOJIS.length],
      dx: count === 1 ? 0 : (i - (count - 1) / 2) * 18,
    }));
    setTreatsBurst(spawned);
    triggerEventAction(nextAction, duration);
    showBubble(line, count > 1 ? '✨' : '🧡', duration);

    if (treatTimerRef.current) window.clearTimeout(treatTimerRef.current);
    treatTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setTreatsBurst([]);
    }, 1250);
  };

  useEffect(() => {
    if (checkPulse <= prevCheckPulseRef.current) {
      prevCheckPulseRef.current = checkPulse;
      return;
    }
    prevCheckPulseRef.current = checkPulse;
    const text = TREAT_LINES[Math.floor(Math.random() * TREAT_LINES.length)];
    dropTreats(1, text, 2400, 'munch');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkPulse]);

  useEffect(() => {
    if (allDonePulse <= prevAllDonePulseRef.current) {
      prevAllDonePulseRef.current = allDonePulse;
      return;
    }
    prevAllDonePulseRef.current = allDonePulse;
    const text = FEAST_LINES[Math.floor(Math.random() * FEAST_LINES.length)];
    dropTreats(3, text, 3000, 'jump');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDonePulse]);

  const pickNextDialogue = (): DialogueLine => {
    const count = tapCountRef.current++;
    if (count === 0) return DIALOGUES[0];
    if (deckRef.current.length === 0) {
      const indices = DIALOGUES.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      deckRef.current = indices;
    }
    return DIALOGUES[deckRef.current.pop() ?? 0];
  };

  const handleTap = () => {
    const pick = pickNextDialogue();
    triggerEventAction(pick.action, 2600);
    showBubble(pick.text, pick.badge, 2700);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    const container = containerRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !container) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    setDragging(true);

    const rect = container.getBoundingClientRect();
    const xPct = clamp(((e.clientX - rect.left) / rect.width) * 100, 10, 90);
    const yPct = clamp(((e.clientY - rect.top) / rect.height) * 100, 12, 95);
    setPos({ x: xPct, y: yPct });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }

    if (drag.moved) {
      setDragging(false);
      try {
        localStorage.setItem(PET_POS_KEY, JSON.stringify(posRef.current));
      } catch {
        // Ignore storage issues
      }
    } else {
      handleTap();
    }
  };

  const activeAction: BagiraAction = eventAction ?? (isTyping ? 'watch' : baseAction);
  const rawPose: BagiraPose =
    activeAction === 'jump'
      ? 'jump'
      : activeAction === 'stretch'
        ? 'stretch'
        : activeAction === 'loaf'
          ? 'loaf'
          : activeAction === 'sleep'
            ? 'sleep'
            : activeAction === 'drink'
              ? 'drink'
              : activeAction === 'watch'
                ? 'watch'
                : activeAction === 'munch'
                  ? munchFrame
                  : 'sit';
  const activePose: BagiraPose =
    style === 'pixel'
      ? rawPose === 'drink'
        ? 'loaf'
        : rawPose === 'watch'
          ? 'sit'
          : rawPose
      : rawPose;

  // Keep speech bubble smartly inside all 4 edges of the popover
  const bubbleSide =
    pos.x > 52 ? 'right-full mr-1.5 rounded-br-sm' : 'left-full ml-1.5 rounded-bl-sm';
  const bubbleVert = pos.y < 24 ? 'top-2' : 'bottom-6';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none"
    >
      <div
        className="pointer-events-none absolute"
        style={{
          left: `${pos.x}%`,
          top: `${pos.y}%`,
          transform: 'translate(-50%, -88%)',
        }}
      >
        {/* Falling treats / food! */}
        {treatsBurst.map((treat) => (
          <span
            key={`treat-${treat.id}`}
            className="bagira-treat pointer-events-none absolute -top-4 left-1/2 text-[15px] leading-none"
            style={{ marginLeft: `${treat.dx - 8}px` }}
          >
            {treat.emoji}
          </span>
        ))}

        {/* Speech bubble */}
        {bubble && (
          <div
            key={`bubble-${bubble}-${badgeKey}`}
            className={`animate-k-fade-up pointer-events-none absolute whitespace-nowrap rounded-xl border border-border bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-text shadow-lg ${bubbleSide} ${bubbleVert}`}
          >
            {bubble}
          </div>
        )}

        {/* Interactive draggable Bagira button */}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          title={`Bagira · ${treats} treat${treats === 1 ? '' : 's'} earned (tap or drag me :3)`}
          aria-label="Bagira the black Persian cat — tap or drag to reposition"
          className={`pointer-events-auto relative flex h-12 w-14 touch-none items-end justify-center bg-transparent p-0 outline-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Floating badge */}
          {badge && (
            <span
              key={`badge-${badgeKey}`}
              className="bagira-float pointer-events-none absolute -top-2 right-0 text-[12px] leading-none"
            >
              {badge}
            </span>
          )}

          {/* Watching indicator while user is typing (visible in ALL styles!) */}
          {!bubble && activeAction === 'watch' && (
            <span className="bagira-float-mini pointer-events-none absolute -top-1 right-0 text-[11px] font-bold leading-none text-carry">
              !
            </span>
          )}

          {/* Peaceful floating zZ when curled up asleep */}
          {!bubble && activeAction === 'sleep' && (
            <span className="bagira-zzz pointer-events-none absolute -top-1 right-0 text-[10px] font-semibold text-muted">
              zZ
            </span>
          )}

          {style === 'buffer' ? (
            <BagiraCanvas
              pose={
                (activeAction === 'munch' ? 'snack' : activeAction) as FloatingPoseName
              }
              size={58}
            />
          ) : (
            <img
              src={`/bagira/${style}/${activePose}.png`}
              alt={`Bagira (${style} ${activePose})`}
              draggable={false}
              className={`h-12 w-12 object-contain object-bottom ${
                activeAction === 'watch'
                  ? 'bagira-bounce'
                  : activeAction === 'sit' || activeAction === 'loaf' || activeAction === 'sleep'
                    ? 'bagira-breathe'
                    : ''
              }`}
              style={{
                imageRendering: style === 'pixel' ? 'pixelated' : 'auto',
                filter:
                  'drop-shadow(0 0 1px rgba(255,255,255,0.18)) drop-shadow(0 2px 3px rgba(0,0,0,0.22))',
              }}
            />
          )}
        </button>
      </div>
    </div>
  );
}
