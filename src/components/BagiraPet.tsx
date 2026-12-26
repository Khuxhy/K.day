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

const TAP_REACTIONS: Array<{ text: string; mood: BagiraMood; badge: string }> = [
  { text: 'hi my name is bagira', mood: 'happy', badge: '🧡' },
  { text: 'prrr... good job!', mood: 'happy', badge: '✨' },
  { text: '*slow blink*', mood: 'sleepy', badge: '🧡' },
  { text: 'pet me again?', mood: 'curious', badge: '🐾' },
  { text: 'one task at a time', mood: 'happy', badge: '✦' },
  { text: '*tiny meow*', mood: 'excited', badge: '🧡' },
  { text: 'stretch time!', mood: 'happy', badge: '✨' },
  { text: 'you got this', mood: 'excited', badge: '🧡' },
  { text: 'nap time soon...', mood: 'sleepy', badge: 'z' },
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
  const tapCountRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const baseMood: BagiraMood = isEmptyDay ? 'sleepy' : hasLeftovers ? 'curious' : 'idle';

  const triggerReaction = (text: string, nextMood: BagiraMood, nextBadge: string, duration = 2600) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setMood(nextMood);
    setBubble(text);
    setBadge(nextBadge);
    setBadgeKey((k) => k + 1);
    setHopKey((k) => k + 1);
    timerRef.current = window.setTimeout(() => {
      setBubble(null);
      setBadge(null);
      setMood(baseMood);
    }, duration);
  };

  // Sync resting mood when day state changes and no active bubble is showing
  useEffect(() => {
    if (!bubble) setMood(baseMood);
  }, [baseMood, bubble]);

  // React to checking off a task
  useEffect(() => {
    if (checkPulse === 0) return;
    triggerReaction('prrr... nice!', 'happy', '🧡', 2000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkPulse]);

  // React to clearing all Today tasks
  useEffect(() => {
    if (allDonePulse === 0) return;
    triggerReaction('all done! tuna time?', 'excited', '✨', 3200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDonePulse]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleTap = () => {
    const count = tapCountRef.current++;
    // Always greet on first tap, and keep "hi my name is bagira" frequent in rotation
    if (count === 0 || Math.random() < 0.32) {
      triggerReaction('hi my name is bagira', 'happy', '🧡', 2800);
      return;
    }
    const pool = TAP_REACTIONS.slice(1);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    triggerReaction(pick.text, pick.mood, pick.badge, 2400);
  };

  const headTransform = mood === 'curious' ? 'rotate(-5 32 22)' : undefined;

  return (
    <div className="pointer-events-none flex items-end justify-end pr-2 -mb-2 relative z-10 h-9">
      {/* Speech bubble */}
      {bubble && (
        <div
          key={`${bubble}-${hopKey}`}
          className="animate-k-fade-up pointer-events-none mr-1.5 mb-2 max-w-[185px] rounded-xl rounded-br-sm border border-border bg-surface-2 px-2.5 py-1 text-[10.5px] font-medium text-text shadow-sm"
        >
          {bubble}
        </div>
      )}

      {/* Interactive Bagira button */}
      <button
        type="button"
        onClick={handleTap}
        title="Tap Bagira"
        aria-label="Bagira the black Persian cat — tap to interact"
        className="pointer-events-auto relative flex h-11 w-14 cursor-pointer items-end justify-center bg-transparent p-0 outline-none transition-transform hover:scale-105 active:scale-95"
      >
        {/* Floating reaction badge */}
        {badge && (
          <span
            key={`badge-${badgeKey}`}
            className="bagira-float pointer-events-none absolute -top-1 right-1 text-[11px] leading-none"
          >
            {badge}
          </span>
        )}

        {/* Quiet sleep z when idle on an empty day */}
        {!bubble && mood === 'sleepy' && (
          <span className="pointer-events-none absolute right-0 top-1 text-[9px] font-semibold text-muted/80 animate-pulse">
            z
          </span>
        )}

        <div key={`hop-${hopKey}`} className={hopKey > 0 ? 'bagira-hop' : ''}>
          <svg
            width="54"
            height="42"
            viewBox="0 0 64 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="bagira-breathe overflow-visible"
          >
            {/* Plush fluffy Persian tail */}
            <g className="bagira-tail">
              <path
                d="M46 34 C54 33, 58 26, 55 20 C53 16, 48 18, 49 23 C50 27, 47 30, 44 31"
                stroke="#141418"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <path
                d="M46 34 C54 33, 58 26, 55 20 C53 16, 48 18, 49 23 C50 27, 47 30, 44 31"
                stroke="#2e2f38"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.55"
              />
            </g>

            {/* Fluffy round Persian body */}
            <ellipse
              cx="32"
              cy="34"
              rx="17"
              ry="10.5"
              fill="#111115"
              stroke="#32333d"
              strokeWidth="1.2"
            />
            {/* Soft chest ruff */}
            <ellipse cx="32" cy="31.5" rx="9" ry="5" fill="#1b1c22" />

            {/* Cute little front paws perched on the bar */}
            <ellipse cx="25.5" cy="42.5" rx="4" ry="2.6" fill="#141418" stroke="#32333d" strokeWidth="1" />
            <ellipse cx="38.5" cy="42.5" rx="4" ry="2.6" fill="#141418" stroke="#32333d" strokeWidth="1" />

            {/* Head group */}
            <g transform={headTransform}>
              {/* Fluffy tufted ears */}
              <path
                d="M17 18 L14 6.5 L25.5 12.5 Z"
                fill="#111115"
                stroke="#32333d"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path d="M18.2 15.5 L16.7 9.8 L22.5 13 Z" fill="#2a2427" />

              <path
                d="M47 18 L50 6.5 L38.5 12.5 Z"
                fill="#111115"
                stroke="#32333d"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path d="M45.8 15.5 L47.3 9.8 L41.5 13 Z" fill="#2a2427" />

              {/* Round plush Persian head with fluffy cheek tufts */}
              <path
                d="M14 23 C14 14.5, 22 10.5, 32 10.5 C42 10.5, 50 14.5, 50 23 C51.2 26, 49.5 30.5, 45 31.8 C41.5 33.6, 37 34, 32 34 C27 34, 22.5 33.6, 19 31.8 C14.5 30.5, 12.8 26, 14 23 Z"
                fill="#121217"
                stroke="#353640"
                strokeWidth="1.2"
              />

              {/* Tiny cheek fluff highlight */}
              <path
                d="M17.5 27.5 Q15.5 25.5 17 23.5"
                stroke="#3a3b47"
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d="M46.5 27.5 Q48.5 25.5 47 23.5"
                stroke="#3a3b47"
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.65"
              />

              {/* Expressive orange Persian eyes */}
              {mood === 'happy' || mood === 'excited' ? (
                <>
                  <path
                    d="M21 22.5 Q24.5 18.2 28 22.5"
                    stroke="#f97316"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M36 22.5 Q39.5 18.2 43 22.5"
                    stroke="#f97316"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </>
              ) : mood === 'sleepy' ? (
                <g>
                  <path
                    d="M21 22.8 Q24.5 25.2 28 22.8"
                    stroke="#fb923c"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M36 22.8 Q39.5 25.2 43 22.8"
                    stroke="#fb923c"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <g className="bagira-blink">
                  {/* Left glowing orange eye */}
                  <circle cx="24.5" cy="22" r="4.3" fill="#f97316" />
                  <circle cx="24.5" cy="22" r="3.2" fill="#fb923c" />
                  <ellipse cx="24.5" cy="22" rx="1.6" ry="2.6" fill="#0d0d11" />
                  <circle cx="25.9" cy="20.4" r="1.05" fill="#fff7ed" />

                  {/* Right glowing orange eye */}
                  <circle cx="39.5" cy="22" r="4.3" fill="#f97316" />
                  <circle cx="39.5" cy="22" r="3.2" fill="#fb923c" />
                  <ellipse cx="39.5" cy="22" rx="1.6" ry="2.6" fill="#0d0d11" />
                  <circle cx="40.9" cy="20.4" r="1.05" fill="#fff7ed" />
                </g>
              )}

              {/* Cute snub Persian nose & tiny mouth */}
              <path d="M30.4 26 L33.6 26 L32 27.9 Z" fill="#524148" />
              <path
                d="M29.4 29.2 Q30.7 30.2 32 28.9 Q33.3 30.2 34.6 29.2"
                stroke="#6b6875"
                strokeWidth="1.05"
                strokeLinecap="round"
              />

              {/* Subtle fine whiskers */}
              <path d="M18.5 26.2 L10.5 25" stroke="#525360" strokeWidth="0.9" strokeLinecap="round" />
              <path d="M18.5 28.1 L11 28.7" stroke="#525360" strokeWidth="0.9" strokeLinecap="round" />
              <path d="M45.5 26.2 L53.5 25" stroke="#525360" strokeWidth="0.9" strokeLinecap="round" />
              <path d="M45.5 28.1 L53 28.7" stroke="#525360" strokeWidth="0.9" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      </button>
    </div>
  );
}
