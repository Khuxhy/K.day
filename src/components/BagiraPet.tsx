import { useEffect, useRef, useState } from 'react';
import type { PetStyle } from '../types';

export const BAGIRA_STYLES: Array<{ id: PetStyle; label: string; src: string }> = [
  { id: 'pixel', label: 'Pixel', src: '/bagira/pixel.png' },
  { id: 'chibi', label: 'Chibi', src: '/bagira/chibi.png' },
  { id: 'watercolor', label: 'Story', src: '/bagira/watercolor.png' },
  { id: 'plush', label: '3D', src: '/bagira/plush.png' },
];

type BagiraMood = 'idle' | 'happy' | 'excited' | 'sleepy' | 'curious';

interface BagiraPetProps {
  /** Which Bagira artwork style to display */
  style: PetStyle;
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
  mood: BagiraMood;
  badge: string;
}

const DIALOGUES: DialogueLine[] = [
  { text: 'hi my name is bagira :3', mood: 'happy', badge: '🧡' },
  { text: 'hi my name is bagira! :)', mood: 'excited', badge: '✨' },
  { text: 'prrr... you got this :)', mood: 'happy', badge: '🧡' },
  { text: 'one tiny step at a time :D', mood: 'excited', badge: '✦' },
  { text: '*slow blink* ^_^', mood: 'sleepy', badge: '🧡' },
  { text: 'pet me again? :3', mood: 'curious', badge: '🐾' },
  { text: 'boop! hey there =^.^=', mood: 'happy', badge: '✨' },
  { text: 'stretch your shoulders :)', mood: 'happy', badge: '✦' },
  { text: 'drink some water pls :D', mood: 'curious', badge: '💧' },
  { text: 'i believe in u! ^_^', mood: 'excited', badge: '🧡' },
  { text: 'meow meow... keep going :)', mood: 'happy', badge: '🐾' },
  { text: 'did u eat today? o_o', mood: 'curious', badge: '🧡' },
  { text: 'nap break later? -_-', mood: 'sleepy', badge: 'z' },
  { text: 'fluff level: maximum :3', mood: 'excited', badge: '✨' },
  { text: 'my tail says hi! :)', mood: 'happy', badge: '🐾' },
  { text: 'just vibing here =^.^=', mood: 'idle', badge: '✦' },
  { text: 'don’t rush, u’re doing great :)', mood: 'happy', badge: '🧡' },
  { text: 'tuna? maybe? jk... unless :P', mood: 'curious', badge: '✨' },
  { text: 'orange eyes watching u o_o', mood: 'curious', badge: '🧡' },
  { text: 'soft paws, big thoughts :3', mood: 'idle', badge: '✦' },
  { text: 'tick a task for a purr :D', mood: 'excited', badge: '🐾' },
  { text: 'u look nice today ;)', mood: 'happy', badge: '🧡' },
  { text: 'tiny break = happy brain ^_^', mood: 'happy', badge: '✨' },
  { text: 'walking my tiny patrol :3', mood: 'idle', badge: '🐾' },
  { text: 'zero guilt, fresh start :)', mood: 'happy', badge: '🧡' },
  { text: 'purr engine warmed up :D', mood: 'excited', badge: '✨' },
  { text: 'head scratches pls ^_^', mood: 'happy', badge: '🧡' },
  { text: 'cozy mode: ON -_-', mood: 'sleepy', badge: 'z' },
];

const CHECK_LINES = [
  'nice check! prrr :)',
  'boom! proud of u :D',
  'another one down =^.^=',
  'yay!! *happy wiggle* ^_^',
  'so smooth! :3',
];

const ALL_DONE_LINES = [
  'all done! tuna time? :D',
  'u cleared today!! =^.^=',
  '100%!! party time ^_^',
];

export function BagiraPet({
  style,
  checkPulse,
  allDonePulse,
  isEmptyDay,
  hasLeftovers,
}: BagiraPetProps) {
  const [mood, setMood] = useState<BagiraMood>(isEmptyDay ? 'sleepy' : 'idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const [badge, setBadge] = useState<string | null>(null);
  const [badgeKey, setBadgeKey] = useState(0);
  const [hopKey, setHopKey] = useState(0);

  // Free-roam horizontal position as percentage (0 = far left, 100 = far right)
  const [posX, setPosX] = useState(82);
  const [facingLeft, setFacingLeft] = useState(true);
  const [walking, setWalking] = useState(false);
  const [walkDuration, setWalkDuration] = useState(2.8);

  const deckRef = useRef<number[]>([]);
  const tapCountRef = useRef(0);
  const reactionTimerRef = useRef<number | null>(null);
  const roamTimerRef = useRef<number | null>(null);
  const bubbleActiveRef = useRef(false);
  const posXRef = useRef(82);

  posXRef.current = posX;

  const baseMood: BagiraMood = isEmptyDay ? 'sleepy' : hasLeftovers ? 'curious' : 'idle';
  const activeSprite = BAGIRA_STYLES.find((s) => s.id === style) ?? BAGIRA_STYLES[1];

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

  const triggerReaction = (text: string, nextMood: BagiraMood, nextBadge: string, duration = 2600) => {
    if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
    bubbleActiveRef.current = true;
    setWalking(false);
    setMood(nextMood);
    setBubble(text);
    setBadge(nextBadge);
    setBadgeKey((k) => k + 1);
    setHopKey((k) => k + 1);
    reactionTimerRef.current = window.setTimeout(() => {
      bubbleActiveRef.current = false;
      setBubble(null);
      setBadge(null);
      setMood(baseMood);
    }, duration);
  };

  // Free-roam stroll across the width above the Quick Add input
  useEffect(() => {
    let cancelled = false;

    const scheduleNextStep = (delayMs: number) => {
      if (roamTimerRef.current) window.clearTimeout(roamTimerRef.current);
      roamTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        if (bubbleActiveRef.current || (isEmptyDay && Math.random() < 0.65)) {
          setWalking(false);
          scheduleNextStep(2600 + Math.random() * 2000);
          return;
        }

        const current = posXRef.current;
        let next = Math.random() * 82 + 9;
        if (Math.abs(next - current) < 18) {
          next = current > 50 ? Math.max(9, current - 36) : Math.min(89, current + 36);
        }
        const dist = Math.abs(next - current);
        const durationSec = Math.max(1.8, Math.min(5.2, dist * 0.068));

        setFacingLeft(next < current);
        setWalkDuration(durationSec);
        setWalking(true);
        setPosX(next);

        roamTimerRef.current = window.setTimeout(() => {
          if (cancelled) return;
          setWalking(false);
          scheduleNextStep(2200 + Math.random() * 3200);
        }, durationSec * 1000);
      }, delayMs);
    };

    scheduleNextStep(1400);

    return () => {
      cancelled = true;
      if (roamTimerRef.current) window.clearTimeout(roamTimerRef.current);
    };
  }, [isEmptyDay]);

  useEffect(() => {
    if (!bubble) setMood(baseMood);
  }, [baseMood, bubble]);

  useEffect(() => {
    if (checkPulse === 0) return;
    const text = CHECK_LINES[Math.floor(Math.random() * CHECK_LINES.length)];
    triggerReaction(text, 'happy', '🧡', 2200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkPulse]);

  useEffect(() => {
    if (allDonePulse === 0) return;
    const text = ALL_DONE_LINES[Math.floor(Math.random() * ALL_DONE_LINES.length)];
    triggerReaction(text, 'excited', '✨', 3200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDonePulse]);

  useEffect(() => {
    return () => {
      if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
    };
  }, []);

  const handleTap = () => {
    const pick = pickNextDialogue();
    triggerReaction(pick.text, pick.mood, pick.badge, 2700);
  };

  // Flip speech bubble inward so it never clips outside the popover
  const bubbleAlignClass =
    posX > 52 ? 'right-full mr-1.5 rounded-br-sm' : 'left-full ml-1.5 rounded-bl-sm';

  const tiltDeg = mood === 'curious' && !walking ? -4 : 0;

  return (
    <div className="pointer-events-none relative -mb-2 z-10 h-12 w-full select-none">
      <div
        className="absolute bottom-0 flex items-end"
        style={{
          left: `calc(${posX}% - 26px)`,
          transition: walking ? `left ${walkDuration}s linear` : 'none',
        }}
      >
        {/* Speech bubble */}
        {bubble && (
          <div
            key={`bubble-${bubble}-${hopKey}`}
            className={`animate-k-fade-up pointer-events-none absolute bottom-6 whitespace-nowrap rounded-xl border border-border bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-text shadow-md ${bubbleAlignClass}`}
          >
            {bubble}
          </div>
        )}

        {/* Interactive Bagira sprite button */}
        <button
          type="button"
          onClick={handleTap}
          title="Tap Bagira :3"
          aria-label="Bagira the black Persian cat — tap to interact"
          className="pointer-events-auto relative flex h-14 w-14 cursor-pointer items-end justify-center bg-transparent p-0 outline-none transition-transform hover:scale-105 active:scale-95"
        >
          {/* Floating badge */}
          {badge && (
            <span
              key={`badge-${badgeKey}`}
              className="bagira-float pointer-events-none absolute -top-1 right-0.5 text-[12px] leading-none"
            >
              {badge}
            </span>
          )}

          {/* Sleepy z when resting on an empty day */}
          {!bubble && !walking && mood === 'sleepy' && (
            <span className="pointer-events-none absolute right-0 top-1 text-[9.5px] font-semibold text-muted animate-pulse">
              z
            </span>
          )}

          <div
            key={`hop-${hopKey}`}
            className={hopKey > 0 ? 'bagira-hop' : ''}
            style={{
              transform: `scaleX(${facingLeft ? 1 : -1}) rotate(${tiltDeg}deg)`,
              transition: 'transform 200ms ease-out',
            }}
          >
            <img
              src={activeSprite.src}
              alt={`Bagira (${activeSprite.label})`}
              draggable={false}
              className={`h-12 w-12 object-contain object-bottom ${
                walking ? 'bagira-waddle' : 'bagira-breathe'
              }`}
              style={{
                imageRendering: style === 'pixel' ? 'pixelated' : 'auto',
                filter: 'drop-shadow(0 0 1px rgba(255,255,255,0.22)) drop-shadow(0 2px 3px rgba(0,0,0,0.22))',
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );
}
