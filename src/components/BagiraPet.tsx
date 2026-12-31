import { useEffect, useRef, useState } from 'react';
import type { PetStyle } from '../types';

export const BAGIRA_STYLES: Array<{ id: PetStyle; label: string; src: string }> = [
  { id: 'pixel', label: 'Pixel', src: '/bagira/pixel/sit.png' },
  { id: 'chibi', label: 'Chibi', src: '/bagira/chibi/sit.png' },
];

type BagiraPose = 'sit' | 'walk1' | 'walk2' | 'jump' | 'stretch' | 'loaf' | 'sleep';
type BagiraAction = 'sit' | 'walk' | 'jump' | 'stretch' | 'loaf' | 'sleep' | 'munch';

const ALL_POSES: BagiraPose[] = ['sit', 'walk1', 'walk2', 'jump', 'stretch', 'loaf', 'sleep'];
const preloadedStyles = new Set<PetStyle>();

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
}

interface DialogueLine {
  text: string;
  action: BagiraAction;
  badge: string;
}

const DIALOGUES: DialogueLine[] = [
  { text: 'hi my name is bagira :3', action: 'sit', badge: '🧡' },
  { text: 'hi my name is bagira! :)', action: 'sit', badge: '✨' },
  { text: 'prrr... you got this :)', action: 'loaf', badge: '🧡' },
  { text: 'one tiny step at a time :D', action: 'sit', badge: '✦' },
  { text: '*slow blink* ^_^', action: 'loaf', badge: '🧡' },
  { text: 'pet me again? :3', action: 'sit', badge: '🐾' },
  { text: 'boop! hey there =^.^=', action: 'sit', badge: '✨' },
  { text: 'big stretch!! ^_^', action: 'stretch', badge: '✦' },
  { text: 'drink some water pls :D', action: 'sit', badge: '💧' },
  { text: 'i believe in u! ^_^', action: 'sit', badge: '🧡' },
  { text: 'loaf mode activated :3', action: 'loaf', badge: '🍞' },
  { text: 'did u eat today? o_o', action: 'sit', badge: '🧡' },
  { text: 'nap break later? -_-', action: 'sleep', badge: 'z' },
  { text: 'fluff level: maximum :3', action: 'loaf', badge: '✨' },
  { text: 'finish a task = snack pls :P', action: 'sit', badge: '🐟' },
  { text: 'just vibing here =^.^=', action: 'loaf', badge: '✦' },
  { text: 'don’t rush, u’re doing great :)', action: 'loaf', badge: '🧡' },
  { text: 'tuna? maybe? jk... unless :P', action: 'sit', badge: '🐟' },
  { text: 'orange eyes watching u o_o', action: 'sit', badge: '🧡' },
  { text: 'soft paws, big jumps :D', action: 'stretch', badge: '🐾' },
  { text: 'tick a task for a purr :D', action: 'sit', badge: '🐾' },
  { text: 'u look nice today ;)', action: 'sit', badge: '🧡' },
  { text: 'tiny break = happy brain ^_^', action: 'sleep', badge: '✨' },
  { text: 'parkour cat incoming! :D', action: 'stretch', badge: '✦' },
  { text: 'zero guilt, fresh start :)', action: 'loaf', badge: '🧡' },
  { text: 'purr engine warmed up :D', action: 'loaf', badge: '✨' },
  { text: 'head scratches pls ^_^', action: 'stretch', badge: '🧡' },
  { text: 'cozy floor nap -_-', action: 'sleep', badge: 'z' },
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
  'all done! tuna time!! :D',
  'today is cleared!! =^.^=',
  '100%!! best day ever ^_^',
];

// Cozy perch spots across the whole 344x536 popover (jumps soar across the whole screen,
// and landings favor open ledges/margins so calendar days and buttons stay easy to click!)
const PERCH_SPOTS: Array<{ x: number; y: number }> = [
  { x: 16, y: 83 }, // Bottom-left above quick add
  { x: 50, y: 83 }, // Bottom-center above quick add
  { x: 83, y: 83 }, // Bottom-right above quick add
  { x: 12, y: 95 }, // Someday left ledge
  { x: 86, y: 95 }, // Someday right ledge
  { x: 87, y: 69 }, // Task list right margin
  { x: 87, y: 50 }, // Divider right edge
  { x: 13, y: 50 }, // Divider left edge
  { x: 54, y: 50 }, // Center divider ledge
  { x: 88, y: 24 }, // Calendar upper right edge
  { x: 12, y: 24 }, // Calendar upper left edge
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
  const [action, setAction] = useState<BagiraAction>(isEmptyDay ? 'sleep' : 'sit');
  const [walkFrame, setWalkFrame] = useState<'walk1' | 'walk2'>('walk1');
  const [bubble, setBubble] = useState<string | null>(null);
  const [badge, setBadge] = useState<string | null>(null);
  const [badgeKey, setBadgeKey] = useState(0);
  const [dustKey, setDustKey] = useState(0);
  const [treatsBurst, setTreatsBurst] = useState<Array<{ id: number; emoji: string; dx: number }>>([]);

  // Full-screen position (percentage of popover width/height)
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 82, y: 83 });
  // All side-profile sprites natively face RIGHT (facingRight=false mirrors horizontally)
  const [facingRight, setFacingRight] = useState(false);

  const posRef = useRef(pos);
  posRef.current = pos;

  const deckRef = useRef<number[]>([]);
  const tapCountRef = useRef(0);
  const lastAutoActionRef = useRef<BagiraAction>('sit');
  const busyRef = useRef(false);
  const actionTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const treatIdRef = useRef(0);
  const mountedRef = useRef(true);
  const prevCheckPulseRef = useRef(checkPulse);
  const prevAllDonePulseRef = useRef(allDonePulse);

  // Preload active style sprites once per session so toggling Settings doesn't re-allocate Image objects
  useEffect(() => {
    if (preloadedStyles.has(style)) return;
    preloadedStyles.add(style);
    ALL_POSES.forEach((p) => {
      const img = new Image();
      img.src = `/bagira/${style}/${p}.png`;
    });
  }, [style]);

  // Track window/tab visibility to pause loops when hidden (tray / backgrounded on Android)
  const [isPageVisible, setIsPageVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible',
  );
  useEffect(() => {
    const onVisibility = () => {
      setIsPageVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Real alternating leg-stepping walk cycle (walk1 ↔ walk2)
  useEffect(() => {
    if (!isPageVisible || (action !== 'walk' && action !== 'munch')) return;
    const id = window.setInterval(() => {
      setWalkFrame((prev) => (prev === 'walk1' ? 'walk2' : 'walk1'));
    }, action === 'munch' ? 200 : 175);
    return () => window.clearInterval(id);
  }, [action, isPageVisible]);

  const cancelMotion = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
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

  // True stepping walk to a target spot (alternates real walk1/walk2 frames!)
  const startWalk = (tx: number, ty: number, onDone?: () => void) => {
    cancelMotion();
    const start = { ...posRef.current };
    const dx = tx - start.x;
    const dy = ty - start.y;
    const dist = Math.hypot(dx, dy);
    const durationMs = clamp(dist * 38, 1000, 3600);

    setFacingRight(dx >= 0);
    setAction('walk');
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!mountedRef.current) return;
      const t = Math.min(1, (now - t0) / durationMs);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setPos({ x: start.x + dx * ease, y: start.y + dy * ease });
      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setAction('sit');
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  // True parabolic arc leap using the real mid-air jumping cat sprite!
  const startJump = (tx: number, ty: number, onDone?: () => void) => {
    cancelMotion();
    const start = { ...posRef.current };
    const dx = tx - start.x;
    const dy = ty - start.y;
    const dist = Math.hypot(dx, dy);
    const durationMs = clamp(500 + dist * 4.4, 540, 900);
    const arcHeight = clamp(15 + dist * 0.28, 17, 36);

    setFacingRight(dx >= 0);
    setAction('jump');
    const t0 = performance.now();

    const frame = (now: number) => {
      if (!mountedRef.current) return;
      const t = Math.min(1, (now - t0) / durationMs);
      const x = start.x + dx * t;
      const linearY = start.y + dy * t;
      const arc = 4 * arcHeight * t * (1 - t);
      const y = clamp(linearY - arc, 7, 96);
      setPos({ x, y });

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setDustKey((k) => k + 1);
        setAction('sit');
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

  // Autonomous realistic cat behavior cycle (paused when window is hidden/backgrounded)
  useEffect(() => {
    mountedRef.current = true;
    if (!isPageVisible) {
      cancelMotion();
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      return () => {
        mountedRef.current = false;
      };
    }

    const scheduleNext = (delayMs: number) => {
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (busyRef.current) {
          scheduleNext(2200);
          return;
        }

        const pool: BagiraAction[] = isEmptyDay
          ? ['sleep', 'sleep', 'loaf', 'loaf', 'stretch', 'walk', 'jump']
          : hasLeftovers
            ? ['walk', 'jump', 'jump', 'loaf', 'stretch', 'sit', 'sleep']
            : ['walk', 'walk', 'jump', 'jump', 'loaf', 'loaf', 'sleep', 'stretch', 'sit'];

        const filtered = pool.filter((a) => a !== lastAutoActionRef.current);
        const nextAction = filtered[Math.floor(Math.random() * filtered.length)] ?? 'walk';
        lastAutoActionRef.current = nextAction;

        if (nextAction === 'jump') {
          const target = pickPerch(true);
          startJump(target.x, target.y, () => {
            if (Math.random() < 0.35) {
              setAction('loaf');
              scheduleNext(3800 + Math.random() * 2400);
            } else {
              scheduleNext(2000 + Math.random() * 2400);
            }
          });
        } else if (nextAction === 'walk') {
          const target = pickPerch(false);
          startWalk(target.x, target.y, () => {
            scheduleNext(1900 + Math.random() * 2500);
          });
        } else if (nextAction === 'loaf') {
          setAction('loaf');
          scheduleNext(4200 + Math.random() * 2800);
        } else if (nextAction === 'sleep') {
          setAction('sleep');
          scheduleNext(4800 + Math.random() * 3200);
        } else if (nextAction === 'stretch') {
          setFacingRight(Math.random() < 0.5);
          setAction('stretch');
          scheduleNext(2800 + Math.random() * 1400);
        } else {
          setAction('sit');
          scheduleNext(2200 + Math.random() * 1600);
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
  }, [isEmptyDay, hasLeftovers, isPageVisible]);

  // Drop falling treats whenever a task is completed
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
    showBubble(line, count > 1 ? '✨' : '🧡', duration);

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      setTreatsBurst([]);
    }, 1250);

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      busyRef.current = false;
      setAction(Math.random() < 0.5 ? 'loaf' : 'sit');
    }, 1700);
  };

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

  useEffect(() => {
    if (allDonePulse <= prevAllDonePulseRef.current) {
      prevAllDonePulseRef.current = allDonePulse;
      return;
    }
    prevAllDonePulseRef.current = allDonePulse;
    const text = FEAST_LINES[Math.floor(Math.random() * FEAST_LINES.length)];
    dropTreats(1, text, 3000);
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
    showBubble(pick.text, pick.badge, 2700);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      busyRef.current = false;
    }, 2200);
  };

  // Resolve exact real sprite frame for the current action
  const activePose: BagiraPose =
    action === 'walk'
      ? walkFrame
      : action === 'jump'
        ? 'jump'
        : action === 'stretch'
          ? 'stretch'
          : action === 'loaf'
            ? 'loaf'
            : action === 'sleep'
              ? 'sleep'
              : action === 'munch'
                ? walkFrame === 'walk1'
                  ? 'sit'
                  : 'loaf'
                : 'sit';

  // Only mirror directional side-profile poses (keep sit/loaf/sleep facing naturally)
  const shouldMirror =
    (activePose === 'walk1' || activePose === 'walk2' || activePose === 'jump' || activePose === 'stretch') &&
    !facingRight;

  // Keep speech bubble smartly inside all 4 edges of the popover
  const bubbleSide =
    pos.x > 52 ? 'right-full mr-1.5 rounded-br-sm' : 'left-full ml-1.5 rounded-bl-sm';
  const bubbleVert = pos.y < 24 ? 'top-2' : 'bottom-6';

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
            key={`bubble-${bubble}-${badgeKey}`}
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
          className="pointer-events-auto relative flex h-12 w-14 cursor-pointer items-end justify-center bg-transparent p-0 outline-none"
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

          {/* Peaceful floating zZ when curled up asleep */}
          {!bubble && action === 'sleep' && (
            <span className="bagira-zzz pointer-events-none absolute -top-1 right-0 text-[10px] font-semibold text-muted">
              zZ
            </span>
          )}

          <div
            style={{
              transform: `scaleX(${shouldMirror ? -1 : 1})`,
            }}
          >
            <img
              src={`/bagira/${style}/${activePose}.png`}
              alt={`Bagira (${style} ${activePose})`}
              draggable={false}
              className={`h-12 w-12 object-contain object-bottom ${
                action === 'sit' || action === 'loaf' || action === 'sleep'
                  ? 'bagira-breathe'
                  : ''
              }`}
              style={{
                imageRendering: style === 'pixel' ? 'pixelated' : 'auto',
                filter:
                  'drop-shadow(0 0 1px rgba(255,255,255,0.18)) drop-shadow(0 2px 3px rgba(0,0,0,0.22))',
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );
}
