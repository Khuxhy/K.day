import { useEffect, useRef, useState } from 'react';
import type { PetStyle } from '../types';

export const BAGIRA_STYLES: Array<{ id: PetStyle; label: string; src: string }> = [
  { id: 'pixel', label: 'Pixel', src: '/bagira/pixel.png' },
  { id: 'chibi', label: 'Chibi', src: '/bagira/chibi.png' },
  { id: 'watercolor', label: 'Story', src: '/bagira/watercolor.png' },
  { id: 'plush', label: '3D', src: '/bagira/plush.png' },
];

type BagiraAction =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'loaf'
  | 'laying'
  | 'stretch'
  | 'munch'
  | 'happy'
  | 'curious';

interface BagiraPetProps {
  /** Which Bagira artwork style to display */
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
}

interface DialogueLine {
  text: string;
  action: BagiraAction;
  badge: string;
}

const DIALOGUES: DialogueLine[] = [
  { text: 'hi my name is bagira :3', action: 'happy', badge: '🧡' },
  { text: 'hi my name is bagira! :)', action: 'happy', badge: '✨' },
  { text: 'prrr... you got this :)', action: 'loaf', badge: '🧡' },
  { text: 'one tiny step at a time :D', action: 'happy', badge: '✦' },
  { text: '*slow blink* ^_^', action: 'laying', badge: '🧡' },
  { text: 'pet me again? :3', action: 'curious', badge: '🐾' },
  { text: 'boop! hey there =^.^=', action: 'happy', badge: '✨' },
  { text: 'big stretch!! ^_^', action: 'stretch', badge: '✦' },
  { text: 'drink some water pls :D', action: 'curious', badge: '💧' },
  { text: 'i believe in u! ^_^', action: 'happy', badge: '🧡' },
  { text: 'loaf mode activated :3', action: 'loaf', badge: '🍞' },
  { text: 'did u eat today? o_o', action: 'curious', badge: '🧡' },
  { text: 'nap break later? -_-', action: 'laying', badge: 'z' },
  { text: 'fluff level: maximum :3', action: 'happy', badge: '✨' },
  { text: 'finish a task = snack pls :P', action: 'curious', badge: '🐟' },
  { text: 'just vibing here =^.^=', action: 'loaf', badge: '✦' },
  { text: 'don’t rush, u’re doing great :)', action: 'happy', badge: '🧡' },
  { text: 'tuna? maybe? jk... unless :P', action: 'curious', badge: '🐟' },
  { text: 'orange eyes watching u o_o', action: 'curious', badge: '🧡' },
  { text: 'soft paws, big jumps :D', action: 'happy', badge: '🐾' },
  { text: 'tick a task for a purr :D', action: 'happy', badge: '🐾' },
  { text: 'u look nice today ;)', action: 'happy', badge: '🧡' },
  { text: 'tiny break = happy brain ^_^', action: 'laying', badge: '✨' },
  { text: 'parkour cat incoming! :D', action: 'stretch', badge: '✦' },
  { text: 'zero guilt, fresh start :)', action: 'happy', badge: '🧡' },
  { text: 'purr engine warmed up :D', action: 'loaf', badge: '✨' },
  { text: 'head scratches pls ^_^', action: 'happy', badge: '🧡' },
  { text: 'cozy floor nap -_-', action: 'laying', badge: 'z' },
  { text: 'i own this screen now :3', action: 'loaf', badge: '👑' },
  { text: 'doin a lil loaf ^_^', action: 'loaf', badge: '🍞' },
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
  'all done! FEAST TIME!! :D',
  'triple treat party!! =^.^=',
  '100%!! best day ever ^_^',
];

// Cozy perch spots across the whole 344x536 popover (jumps soar across the whole card,
// and landings favor open ledges/margins so controls stay clickable!)
const PERCH_SPOTS: Array<{ x: number; y: number }> = [
  { x: 16, y: 83 }, // Bottom-left above quick add
  { x: 50, y: 83 }, // Bottom-center above quick add
  { x: 83, y: 83 }, // Bottom-right above quick add
  { x: 12, y: 95 }, // Someday left ledge
  { x: 86, y: 95 }, // Someday right ledge
  { x: 88, y: 69 }, // Task list right margin
  { x: 88, y: 50 }, // Divider right edge
  { x: 12, y: 50 }, // Divider left edge
  { x: 54, y: 50 }, // Center divider ledge
  { x: 88, y: 24 }, // Calendar upper right edge
  { x: 11, y: 24 }, // Calendar upper left edge
  { x: 64, y: 11 }, // Top header open spot
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function BagiraPet({
  style,
  treats,
  checkPulse,
  allDonePulse,
  isEmptyDay,
  hasLeftovers,
}: BagiraPetProps) {
  const [action, setAction] = useState<BagiraAction>(isEmptyDay ? 'laying' : 'idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const [badge, setBadge] = useState<string | null>(null);
  const [badgeKey, setBadgeKey] = useState(0);
  const [hopKey, setHopKey] = useState(0);
  const [dustKey, setDustKey] = useState(0);
  const [treatsBurst, setTreatsBurst] = useState<Array<{ id: number; emoji: string; dx: number }>>([]);
  const [tiltAir, setTiltAir] = useState(0);

  // Full-screen free-roam position (percentage of popover width/height)
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 82, y: 84 });
  const [facingLeft, setFacingLeft] = useState(true);

  const posRef = useRef(pos);
  posRef.current = pos;

  const deckRef = useRef<number[]>([]);
  const tapCountRef = useRef(0);
  const lastAutoActionRef = useRef<BagiraAction>('idle');
  const busyRef = useRef(false);
  const actionTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const treatIdRef = useRef(0);
  const mountedRef = useRef(true);
  const prevCheckPulseRef = useRef(checkPulse);
  const prevAllDonePulseRef = useRef(allDonePulse);

  const activeSprite = BAGIRA_STYLES.find((s) => s.id === style) ?? BAGIRA_STYLES[1];

  const cancelMotion = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setTiltAir(0);
  };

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

  // Smooth linear walk from current spot to (tx, ty)
  const startWalk = (tx: number, ty: number, onDone?: () => void) => {
    cancelMotion();
    const start = { ...posRef.current };
    const dx = tx - start.x;
    const dy = ty - start.y;
    const dist = Math.hypot(dx, dy);
    const durationMs = clamp(dist * 34, 900, 3400);

    setFacingLeft(dx < 0);
    setAction('walk');
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!mountedRef.current) return;
      const t = Math.min(1, (now - t0) / durationMs);
      // Gentle ease-in-out
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setPos({ x: start.x + dx * ease, y: start.y + dy * ease });
      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setAction('idle');
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  // True parabolic arc jump across the whole popover!
  const startJump = (tx: number, ty: number, onDone?: () => void) => {
    cancelMotion();
    const start = { ...posRef.current };
    const dx = tx - start.x;
    const dy = ty - start.y;
    const dist = Math.hypot(dx, dy);
    const durationMs = clamp(500 + dist * 4.2, 520, 880);
    const arcHeight = clamp(14 + dist * 0.28, 16, 36);

    setFacingLeft(dx < 0);
    setAction('jump');
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!mountedRef.current) return;
      const t = Math.min(1, (now - t0) / durationMs);
      // Smooth cubic ease across horizontal/vertical delta
      const x = start.x + dx * t;
      const linearY = start.y + dy * t;
      // Parabolic lift upward
      const arc = 4 * arcHeight * t * (1 - t);
      const y = clamp(linearY - arc, 7, 96);

      // Gentle mid-air nose tilt
      const slope = (0.5 - t) * 26;
      setTiltAir(dx < 0 ? slope : -slope);
      setPos({ x, y });

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setTiltAir(0);
        setDustKey((k) => k + 1);
        setHopKey((k) => k + 1);
        setAction('idle');
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  const pickPerch = (preferFar = false) => {
    const cur = posRef.current;
    const candidates = PERCH_SPOTS.filter((p) => {
      const d = Math.hypot(p.x - cur.x, p.y - cur.y);
      return preferFar ? d > 28 : d > 10;
    });
    const pool = candidates.length > 0 ? candidates : PERCH_SPOTS;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // Autonomous free-roam & random actions loop
  useEffect(() => {
    mountedRef.current = true;

    const scheduleNext = (delayMs: number) => {
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (busyRef.current) {
          scheduleNext(2200);
          return;
        }

        // Weighted random behavior palette (more naps on empty days!)
        const pool: BagiraAction[] = isEmptyDay
          ? ['laying', 'laying', 'loaf', 'loaf', 'stretch', 'walk', 'jump']
          : hasLeftovers
            ? ['jump', 'jump', 'walk', 'loaf', 'stretch', 'curious', 'laying']
            : ['jump', 'jump', 'walk', 'walk', 'loaf', 'loaf', 'laying', 'stretch', 'curious'];

        // Avoid repeating the exact same action twice in a row
        const filtered = pool.filter((a) => a !== lastAutoActionRef.current);
        const nextAction =
          filtered[Math.floor(Math.random() * filtered.length)] ?? 'jump';
        lastAutoActionRef.current = nextAction;

        if (nextAction === 'jump') {
          const target = pickPerch(true);
          startJump(target.x, target.y, () => {
            // Occasionally land right into a cute loaf!
            if (Math.random() < 0.35) {
              setAction('loaf');
              scheduleNext(3600 + Math.random() * 2400);
            } else {
              scheduleNext(1900 + Math.random() * 2400);
            }
          });
        } else if (nextAction === 'walk') {
          const target = pickPerch(false);
          startWalk(target.x, target.y, () => {
            scheduleNext(1800 + Math.random() * 2400);
          });
        } else if (nextAction === 'loaf') {
          setAction('loaf');
          scheduleNext(4200 + Math.random() * 2800);
        } else if (nextAction === 'laying') {
          setAction('laying');
          scheduleNext(4800 + Math.random() * 3200);
        } else if (nextAction === 'stretch') {
          setAction('stretch');
          scheduleNext(2200 + Math.random() * 1400);
        } else {
          setAction('curious');
          scheduleNext(2400 + Math.random() * 1600);
        }
      }, delayMs);
    };

    scheduleNext(1500);

    return () => {
      mountedRef.current = false;
      cancelMotion();
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEmptyDay, hasLeftovers]);

  // Helper to spawn falling treats toward Bagira!
  const dropTreats = (count: number, line: string, duration = 2600) => {
    cancelMotion();
    busyRef.current = true;
    const spawned = Array.from({ length: count }, (_, i) => ({
      id: ++treatIdRef.current,
      emoji: TREAT_EMOJIS[(treatIdRef.current + i) % TREAT_EMOJIS.length],
      dx: count === 1 ? 0 : (i - (count - 1) / 2) * 18,
    }));
    setTreatsBurst(spawned);
    setAction('munch');
    setHopKey((k) => k + 1);
    showBubble(line, count > 1 ? '✨' : '🧡', duration);

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      setTreatsBurst([]);
    }, 1250);

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      busyRef.current = false;
      setAction(Math.random() < 0.5 ? 'loaf' : 'idle');
    }, 1600);
  };

  // Every completed task feeds Bagira a treat! (Only trigger on real increments, never on remount)
  useEffect(() => {
    if (checkPulse <= prevCheckPulseRef.current) {
      prevCheckPulseRef.current = checkPulse;
      return;
    }
    prevCheckPulseRef.current = checkPulse;
    const text = TREAT_LINES[Math.floor(Math.random() * TREAT_LINES.length)];
    dropTreats(1, text, 2400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkPulse]);

  // All Today tasks cleared = triple treat feast + celebratory jump!
  useEffect(() => {
    if (allDonePulse <= prevAllDonePulseRef.current) {
      prevAllDonePulseRef.current = allDonePulse;
      return;
    }
    prevAllDonePulseRef.current = allDonePulse;
    const text = FEAST_LINES[Math.floor(Math.random() * FEAST_LINES.length)];
    dropTreats(3, text, 3200);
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
    cancelMotion();
    busyRef.current = true;
    const pick = pickNextDialogue();
    setAction(pick.action);
    setHopKey((k) => k + 1);
    showBubble(pick.text, pick.badge, 2700);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      busyRef.current = false;
      if (pick.action === 'happy' || pick.action === 'stretch') {
        setAction('idle');
      }
    }, 2200);
  };

  // Keep speech bubble smartly inside all 4 borders of the popover
  const bubbleSide =
    pos.x > 52 ? 'right-full mr-1.5 rounded-br-sm' : 'left-full ml-1.5 rounded-bl-sm';
  const bubbleVert = pos.y < 24 ? 'top-2' : 'bottom-6';

  const spriteAnimClass =
    action === 'walk'
      ? 'bagira-waddle'
      : action === 'loaf'
        ? 'bagira-loaf'
        : action === 'laying'
          ? 'bagira-lay'
          : action === 'stretch'
            ? 'bagira-stretch'
            : action === 'munch'
              ? 'bagira-munch'
              : action === 'jump'
                ? 'bagira-airborne'
                : 'bagira-breathe';

  const restTilt = action === 'curious' ? -6 : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none">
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
            key={`bubble-${bubble}-${hopKey}`}
            className={`animate-k-fade-up pointer-events-none absolute whitespace-nowrap rounded-xl border border-border bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-text shadow-lg ${bubbleSide} ${bubbleVert}`}
          >
            {bubble}
          </div>
        )}

        {/* Landing dust puff */}
        {dustKey > 0 && (
          <span
            key={`dust-${dustKey}`}
            className="bagira-dust pointer-events-none absolute bottom-0.5 left-1/2 -translate-x-1/2 h-2 w-8 rounded-full bg-muted/35 blur-[2px]"
          />
        )}

        {/* Interactive Bagira sprite button */}
        <button
          type="button"
          onClick={handleTap}
          title={`Bagira · ${treats} treat${treats === 1 ? '' : 's'} earned (tap me :3)`}
          aria-label="Bagira the black Persian cat — tap to interact"
          className="pointer-events-auto relative flex h-12 w-12 cursor-pointer items-end justify-center bg-transparent p-0 outline-none transition-transform hover:scale-105 active:scale-95"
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

          {/* Sleepy zzz when laying down or napping */}
          {!bubble && action === 'laying' && (
            <span className="pointer-events-none absolute -top-1 right-0 text-[10px] font-semibold text-muted animate-pulse">
              zZ
            </span>
          )}

          {/* Subtle loaf indicator when loafing */}
          {!bubble && action === 'loaf' && (
            <span className="pointer-events-none absolute -top-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8.5px] font-medium text-muted/75">
              loaf :3
            </span>
          )}

          <div
            key={`hop-${hopKey}`}
            className={hopKey > 0 && action !== 'jump' && action !== 'munch' ? 'bagira-hop' : ''}
            style={{
              transform: `scaleX(${facingLeft ? 1 : -1}) rotate(${action === 'jump' ? tiltAir : restTilt}deg)`,
              transition: action === 'jump' ? 'none' : 'transform 220ms ease-out',
            }}
          >
            <img
              src={activeSprite.src}
              alt={`Bagira (${activeSprite.label})`}
              draggable={false}
              className={`h-12 w-12 object-contain object-bottom ${spriteAnimClass}`}
              style={{
                imageRendering: style === 'pixel' ? 'pixelated' : 'auto',
                filter:
                  'drop-shadow(0 0 1px rgba(255,255,255,0.22)) drop-shadow(0 3px 4px rgba(0,0,0,0.28))',
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );
}
