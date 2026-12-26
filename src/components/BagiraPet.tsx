import { useEffect, useRef, useState } from 'react';

type BagiraMood = 'idle' | 'happy' | 'excited' | 'sleepy' | 'curious';

interface BagiraPetProps {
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

  const trackRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<number[]>([]);
  const tapCountRef = useRef(0);
  const reactionTimerRef = useRef<number | null>(null);
  const roamTimerRef = useRef<number | null>(null);
  const bubbleActiveRef = useRef(false);
  const posXRef = useRef(82);

  posXRef.current = posX;

  const baseMood: BagiraMood = isEmptyDay ? 'sleepy' : hasLeftovers ? 'curious' : 'idle';

  const pickNextDialogue = (): DialogueLine => {
    const count = tapCountRef.current++;
    if (count === 0) {
      return DIALOGUES[0];
    }
    if (deckRef.current.length === 0) {
      // Refill shuffled deck of all dialogue indices (so lines don't repeat!)
      const indices = DIALOGUES.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      deckRef.current = indices;
    }
    const idx = deckRef.current.pop() ?? 0;
    return DIALOGUES[idx];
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

  // Free-roaming loop: Bagira gently strolls around the track and pauses to chill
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
        // Pick a target at least 18% away so the stroll feels natural
        let next = Math.random() * 88 + 2;
        if (Math.abs(next - current) < 18) {
          next = current > 50 ? Math.max(4, current - 36) : Math.min(90, current + 36);
        }
        const dist = Math.abs(next - current);
        const durationSec = Math.max(1.6, Math.min(5.2, dist * 0.065));

        setFacingLeft(next < current);
        setWalkDuration(durationSec);
        setWalking(true);
        setPosX(next);

        roamTimerRef.current = window.setTimeout(() => {
          if (cancelled) return;
          setWalking(false);
          // Pause for 2.2s - 5.5s between strolls
          scheduleNextStep(2200 + Math.random() * 3300);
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

  // Position speech bubble so it stays inside the popover on left or right side
  const bubbleAlignClass =
    posX > 52 ? 'right-full mr-1.5 rounded-br-sm' : 'left-full ml-1.5 rounded-bl-sm';

  return (
    <div
      ref={trackRef}
      className="pointer-events-none relative -mb-2 z-10 h-11 w-full select-none"
    >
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
            className={`animate-k-fade-up pointer-events-none absolute bottom-5 whitespace-nowrap rounded-xl border border-border bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-text shadow-md ${bubbleAlignClass}`}
          >
            {bubble}
          </div>
        )}

        {/* Interactive Bagira button */}
        <button
          type="button"
          onClick={handleTap}
          title="Tap Bagira :3"
          aria-label="Bagira the black Persian cat — tap to interact"
          className="pointer-events-auto relative flex h-11 w-14 cursor-pointer items-end justify-center bg-transparent p-0 outline-none transition-transform hover:scale-105 active:scale-95"
        >
          {/* Floating badge */}
          {badge && (
            <span
              key={`badge-${badgeKey}`}
              className="bagira-float pointer-events-none absolute -top-2 right-1 text-[11px] leading-none"
            >
              {badge}
            </span>
          )}

          {/* Quiet sleep z when resting on an empty day */}
          {!bubble && !walking && mood === 'sleepy' && (
            <span className="pointer-events-none absolute right-0 top-0 text-[9px] font-semibold text-muted/80 animate-pulse">
              z
            </span>
          )}

          <div
            key={`hop-${hopKey}`}
            className={hopKey > 0 ? 'bagira-hop' : ''}
            style={{
              transform: facingLeft ? 'scaleX(1)' : 'scaleX(-1)',
              transition: 'transform 180ms ease-out',
            }}
          >
            <svg
              width="52"
              height="44"
              viewBox="0 0 64 52"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className={walking ? 'bagira-waddle overflow-visible' : 'bagira-breathe overflow-visible'}
            >
              {/* Soft fluffy curled Persian tail */}
              <g className="bagira-tail">
                <path
                  d="M45 38 C54 37, 59 30, 56 23 C54.5 19.5, 49.5 21, 50.5 26 C51.2 29.5, 48.5 32.5, 44.5 33.5"
                  stroke="#18181f"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                />
                <path
                  d="M45 38 C54 37, 59 30, 56 23 C54.5 19.5, 49.5 21, 50.5 26 C51.2 29.5, 48.5 32.5, 44.5 33.5"
                  stroke="#363744"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.6"
                />
              </g>

              {/* Cute chubby fluffy body loaf */}
              <ellipse
                cx="32"
                cy="37"
                rx="16.5"
                ry="11"
                fill="#15151c"
                stroke="#353642"
                strokeWidth="1.2"
              />
              {/* Soft plush chest fur cloud */}
              <path
                d="M22 33 Q27 38 32 35 Q37 38 42 33 C41 40, 23 40, 22 33 Z"
                fill="#22232c"
              />

              {/* Adorable little paws (wiggle when walking!) */}
              <ellipse
                cx="25"
                cy="46"
                rx="4.4"
                ry="2.8"
                fill="#17171f"
                stroke="#393a47"
                strokeWidth="1"
                className={walking ? 'bagira-paw-a' : ''}
              />
              <ellipse
                cx="39"
                cy="46"
                rx="4.4"
                ry="2.8"
                fill="#17171f"
                stroke="#393a47"
                strokeWidth="1"
                className={walking ? 'bagira-paw-b' : ''}
              />

              {/* Round kawaii Persian head */}
              <g transform={mood === 'curious' && !walking ? 'rotate(-5 32 23)' : undefined}>
                {/* Rounded plush ears (softer & cuter!) */}
                <path
                  d="M17 19 C13.5 13, 13 6.5, 18 7.5 C21 8, 24.5 11.5, 26.5 14 Z"
                  fill="#15151c"
                  stroke="#353642"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M18.3 15.8 C16.6 12.2, 16.5 9.5, 18.8 10 C20.4 10.4, 22.3 12, 23.4 13.8 Z"
                  fill="#6e4756"
                  opacity="0.7"
                />

                <path
                  d="M47 19 C50.5 13, 51 6.5, 46 7.5 C43 8, 39.5 11.5, 37.5 14 Z"
                  fill="#15151c"
                  stroke="#353642"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M45.7 15.8 C47.4 12.2, 47.5 9.5, 45.2 10 C43.6 10.4, 41.7 12, 40.6 13.8 Z"
                  fill="#6e4756"
                  opacity="0.7"
                />

                {/* Fluffy cloud-like Persian face */}
                <path
                  d="M12.5 23.5 C12.5 14.2, 21 10, 32 10 C43 10, 51.5 14.2, 51.5 23.5 C53.4 26.8, 51 32.2, 46 33.4 C42.2 35.4, 37.4 36, 32 36 C26.6 36, 21.8 35.4, 18 33.4 C13 32.2, 10.6 26.8, 12.5 23.5 Z"
                  fill="#16161d"
                  stroke="#3a3b48"
                  strokeWidth="1.25"
                />

                {/* Tiny cute cheek blush */}
                <ellipse cx="18.5" cy="27.8" rx="3" ry="1.6" fill="#f97316" opacity="0.22" />
                <ellipse cx="45.5" cy="27.8" rx="3" ry="1.6" fill="#f97316" opacity="0.22" />

                {/* Big adorable glossy orange Persian eyes */}
                {mood === 'happy' || mood === 'excited' ? (
                  <>
                    <path
                      d="M19.5 23.5 Q24 17.8 28.5 23.5"
                      stroke="#fb923c"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M35.5 23.5 Q40 17.8 44.5 23.5"
                      stroke="#fb923c"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </>
                ) : mood === 'sleepy' ? (
                  <>
                    <path
                      d="M19.8 23.5 Q24 26.4 28.2 23.5"
                      stroke="#fb923c"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M35.8 23.5 Q40 26.4 44.2 23.5"
                      stroke="#fb923c"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <g className="bagira-blink">
                    {/* Left big sparkling orange eye */}
                    <circle cx="23.8" cy="22.8" r="5.6" fill="#ea580c" />
                    <circle cx="23.8" cy="22.8" r="4.6" fill="#fb923c" />
                    <circle cx="23.8" cy="23.2" r="2.8" fill="#131116" />
                    <circle cx="25.5" cy="20.8" r="1.65" fill="#fff7ed" />
                    <circle cx="22.1" cy="24.6" r="0.75" fill="#fed7aa" />

                    {/* Right big sparkling orange eye */}
                    <circle cx="40.2" cy="22.8" r="5.6" fill="#ea580c" />
                    <circle cx="40.2" cy="22.8" r="4.6" fill="#fb923c" />
                    <circle cx="40.2" cy="23.2" r="2.8" fill="#131116" />
                    <circle cx="41.9" cy="20.8" r="1.65" fill="#fff7ed" />
                    <circle cx="38.5" cy="24.6" r="0.75" fill="#fed7aa" />
                  </g>
                )}

                {/* Tiny cute pink button nose */}
                <path
                  d="M30.2 27.1 Q32 26.4 33.8 27.1 Q33.2 29.1 32 29.1 Q30.8 29.1 30.2 27.1 Z"
                  fill="#f0a6b8"
                />

                {/* Sweet little :3 cat smile */}
                <path
                  d="M28.6 30.8 Q30.3 32.6 32 30.3 Q33.7 32.6 35.4 30.8"
                  stroke="#b4b4c4"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Soft tiny whiskers */}
                <path d="M16.5 27 L9 25.6" stroke="#565766" strokeWidth="1" strokeLinecap="round" />
                <path d="M16.8 29.3 L9.5 30.2" stroke="#565766" strokeWidth="1" strokeLinecap="round" />
                <path d="M47.5 27 L55 25.6" stroke="#565766" strokeWidth="1" strokeLinecap="round" />
                <path d="M47.2 29.3 L54.5 30.2" stroke="#565766" strokeWidth="1" strokeLinecap="round" />
              </g>
            </svg>
          </div>
        </button>
      </div>
    </div>
  );
}
