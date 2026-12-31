import { useMemo } from 'react';

export type BagiraAnimPose =
  | 'sit'
  | 'loaf'
  | 'sleep'
  | 'watch'
  | 'coding'
  | 'entertainment'
  | 'meeting'
  | 'charge'
  | 'lowbat'
  | 'celebrate'
  | 'glasses'
  | 'drink'
  | 'snack'
  | 'jump'
  | 'stretch';

// Mirrored ASCII half-grid (inspired directly by Muelle's apps/dock/src/mascot/art.rs + cat.rs!)
// Zero image files — rendered procedurally as crisp pixel rectangles in SVG.
// Palette: k=outline, b=dark fur, s=fur highlight, n=inner ear, p=pink nose/cheek, c=cream paw
const HALF_BODY: string[] = [
  '.....kk.....',
  '....kbnk....',
  '....kbnk.kkk',
  '...kbbnbbbbb',
  '..kbbbbbbbbb',
  '..kbbbsbbbbb',
  '..kbbbbbbbbb',
  '..kbbbbbbbbb',
  '..kbbbbbbbbb',
  '.kkbbbbbbbbb',
  '..kbbbbbbbbb',
  '.kkbbbbbbbbb',
  '..kbbbbbbbbb',
  '..kbbbbsbbbb',
  '..kbbbbbbbbb',
  '...kbbbsbbbb',
  '...kbbkbbbsb',
  '...kkkkbbbkk',
  '......kkkk..',
];

const PALETTE: Record<string, string> = {
  k: '#0e0f14',
  b: '#23262f',
  s: '#343846',
  n: '#6e4e58',
  p: '#f4a4b4',
  e: '#f59e0b', // Bagira's signature amber-orange eyes
  w: '#fff7ed',
};

interface PixelRect {
  x: number;
  y: number;
  fill: string;
}

function buildBodyPixels(): PixelRect[] {
  const rects: PixelRect[] = [];
  const halfW = 12;
  for (let y = 0; y < HALF_BODY.length; y++) {
    const row = HALF_BODY[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const fill = PALETTE[ch];
      if (!fill) continue;
      rects.push({ x, y, fill });
      const mx = halfW * 2 - 1 - x;
      if (mx !== x) rects.push({ x: mx, y, fill });
    }
  }
  return rects;
}

const BODY_PIXELS = buildBodyPixels();

function Eyes({ pose }: { pose: BagiraAnimPose }) {
  // Sleeping / tired eyes
  if (pose === 'sleep') {
    return (
      <g fill="#f59e0b" opacity="0.75">
        <rect x="6" y="9" width="3" height="1" rx="0.3" />
        <rect x="15" y="9" width="3" height="1" rx="0.3" />
      </g>
    );
  }
  if (pose === 'lowbat') {
    return (
      <g fill="#fbbf24" opacity="0.85">
        <rect x="6" y="8" width="3" height="1" />
        <rect x="6" y="9" width="3" height="1" fill="#0e0f14" opacity="0.5" />
        <rect x="15" y="8" width="3" height="1" />
        <rect x="15" y="9" width="3" height="1" fill="#0e0f14" opacity="0.5" />
      </g>
    );
  }
  // Happy ^ ^ or > < eyes
  if (pose === 'celebrate' || pose === 'charge' || pose === 'snack') {
    return (
      <g fill="#fbbf24">
        <rect x="6" y="9" width="1" height="1" />
        <rect x="7" y="8" width="1" height="1" />
        <rect x="8" y="9" width="1" height="1" />
        <rect x="15" y="9" width="1" height="1" />
        <rect x="16" y="8" width="1" height="1" />
        <rect x="17" y="9" width="1" height="1" />
      </g>
    );
  }
  // Default big sparkly amber-orange eyes with blink animation!
  const pupilShiftY = pose === 'watch' || pose === 'coding' ? -0.3 : 0;
  return (
    <g className="bagira-blink" style={{ transformOrigin: '12px 9px' }}>
      {/* Left eye */}
      <rect x="6" y="7" width="3.5" height="3.2" rx="0.8" fill="#f59e0b" />
      <rect x="7" y={7.6 + pupilShiftY} width="1.8" height="2" rx="0.5" fill="#111218" />
      <rect x="7.1" y="7.4" width="0.9" height="0.9" fill="#fff7ed" />
      {/* Right eye */}
      <rect x="14.5" y="7" width="3.5" height="3.2" rx="0.8" fill="#f59e0b" />
      <rect x="15.2" y={7.6 + pupilShiftY} width="1.8" height="2" rx="0.5" fill="#111218" />
      <rect x="15.3" y="7.4" width="0.9" height="0.9" fill="#fff7ed" />
    </g>
  );
}

function PropsOverlay({ pose }: { pose: BagiraAnimPose }) {
  switch (pose) {
    case 'coding':
      return (
        <g>
          {/* Tiny glowing laptop in front of Bagira */}
          <rect x="5" y="13.5" width="14" height="5.5" rx="0.8" fill="#1e2230" stroke="#475569" strokeWidth="0.6" />
          <rect x="6.2" y="14.5" width="11.6" height="3.5" rx="0.3" fill="#0f172a" />
          {/* Animated scrolling code lines */}
          <g className="bagira-code-pulse">
            <rect x="7.2" y="15.2" width="5" height="0.7" rx="0.2" fill="#4ade80" />
            <rect x="7.2" y="16.4" width="8" height="0.7" rx="0.2" fill="#7c9cff" />
            <rect x="13" y="15.2" width="3.2" height="0.7" rx="0.2" fill="#fbbf24" />
          </g>
          {/* Typing paws */}
          <rect className="bagira-paw-l" x="6" y="17.8" width="2.8" height="1.6" rx="0.6" fill="#2b2f3a" />
          <rect className="bagira-paw-r" x="15.2" y="17.8" width="2.8" height="1.6" rx="0.6" fill="#2b2f3a" />
        </g>
      );

    case 'meeting':
      return (
        <g>
          {/* Headset band over head */}
          <path d="M4.2 8.2 C4.2 0.8, 19.8 0.8, 19.8 8.2" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" />
          {/* Ear cups */}
          <rect x="2.6" y="7" width="2.4" height="4.2" rx="0.8" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="0.4" />
          <rect x="19" y="7" width="2.4" height="4.2" rx="0.8" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="0.4" />
          {/* Boom mic + pulsing live indicator */}
          <path d="M4.5 10.6 Q7 12.6 10.2 12.3" fill="none" stroke="#38bdf8" strokeWidth="0.7" strokeLinecap="round" />
          <circle cx="10.5" cy="12.3" r="0.9" fill="#4ade80" className="bagira-pulse" />
        </g>
      );

    case 'entertainment':
      return (
        <g>
          {/* Striped popcorn cup on the right */}
          <g transform="translate(17.5, 11.5)">
            <rect x="0.2" y="2.2" width="5.6" height="5.2" rx="0.5" fill="#fef3c7" stroke="#b45309" strokeWidth="0.4" />
            <rect x="1.1" y="2.4" width="1.1" height="4.8" fill="#ef4444" />
            <rect x="3.8" y="2.4" width="1.1" height="4.8" fill="#ef4444" />
            {/* Bouncing fluffy popcorn puffs */}
            <g className="bagira-float-mini">
              <circle cx="1.6" cy="1.8" r="1.1" fill="#fef08a" />
              <circle cx="3.1" cy="1.2" r="1.2" fill="#fffbeb" />
              <circle cx="4.5" cy="1.9" r="1" fill="#fde047" />
            </g>
          </g>
          {/* Tiny glowing movie sparkle */}
          <path d="M2 5 L2.6 6.2 L3.8 6.8 L2.6 7.4 L2 8.6 L1.4 7.4 L0.2 6.8 L1.4 6.2 Z" fill="#c084fc" className="bagira-pulse" />
        </g>
      );

    case 'glasses':
      return (
        <g>
          {/* Cute round blue-light glasses */}
          <circle cx="7.7" cy="8.6" r="2.7" fill="rgba(56,189,248,0.16)" stroke="#7dd3fc" strokeWidth="0.7" />
          <circle cx="16.3" cy="8.6" r="2.7" fill="rgba(56,189,248,0.16)" stroke="#7dd3fc" strokeWidth="0.7" />
          <line x1="10.4" y1="8.6" x2="13.6" y2="8.6" stroke="#7dd3fc" strokeWidth="0.7" />
          <line x1="4.5" y1="8.2" x2="5" y2="8.4" stroke="#7dd3fc" strokeWidth="0.6" />
          <line x1="19" y1="8.4" x2="19.5" y2="8.2" stroke="#7dd3fc" strokeWidth="0.6" />
          <line x1="6.4" y1="7.2" x2="7.5" y2="6.7" stroke="#fff" strokeWidth="0.5" opacity="0.8" />
          <line x1="15" y1="7.2" x2="16.1" y2="6.7" stroke="#fff" strokeWidth="0.5" opacity="0.8" />
        </g>
      );

    case 'drink':
      return (
        <g transform="translate(8.8, 12.2)">
          <rect x="0.3" y="1" width="5.8" height="5.8" rx="0.8" fill="rgba(125,211,252,0.35)" stroke="#7dd3fc" strokeWidth="0.6" />
          <rect x="0.8" y="2.8" width="4.8" height="3.6" rx="0.4" fill="#38bdf8" opacity="0.85" />
          <circle cx="2.2" cy="4.4" r="0.5" fill="#e0f2fe" className="bagira-bubble" />
          <circle cx="4.1" cy="3.8" r="0.4" fill="#e0f2fe" className="bagira-bubble-delay" />
        </g>
      );

    case 'charge':
      return (
        <g className="bagira-pulse">
          <path
            d="M19.8 1.5 L16.8 6.4 L19.2 6.4 L17.8 11 L22.2 5.4 L19.6 5.4 Z"
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'lowbat':
      return (
        <g className="bagira-pulse" transform="translate(16.2, 2.2)">
          <rect x="0" y="0" width="6.2" height="3.6" rx="0.7" fill="none" stroke="#f87171" strokeWidth="0.6" />
          <rect x="6.2" y="1" width="0.8" height="1.6" rx="0.2" fill="#f87171" />
          <rect x="0.9" y="0.9" width="1.6" height="1.8" rx="0.3" fill="#ef4444" />
        </g>
      );

    case 'snack':
      return (
        <g className="bagira-float-mini" transform="translate(8.5, 13)">
          {/* Tiny orange fish treat */}
          <ellipse cx="3.2" cy="1.8" rx="2.4" ry="1.3" fill="#fb923c" />
          <path d="M5.2 1.8 L7 0.5 L7 3.1 Z" fill="#f97316" />
          <circle cx="2" cy="1.5" r="0.35" fill="#111218" />
        </g>
      );

    case 'celebrate':
      return (
        <g>
          <path d="M3 2 L3.7 3.5 L5.2 4.2 L3.7 4.9 L3 6.4 L2.3 4.9 L0.8 4.2 L2.3 3.5 Z" fill="#facc15" className="bagira-pulse" />
          <path d="M21 1.5 L21.7 3 L23.2 3.7 L21.7 4.4 L21 5.9 L20.3 4.4 L18.8 3.7 L20.3 3 Z" fill="#4ade80" className="bagira-pulse" />
          <circle cx="12" cy="1.5" r="0.8" fill="#f472b6" className="bagira-float-mini" />
        </g>
      );

    case 'sleep':
      return (
        <g className="bagira-zzz" fill="#94a3b8" fontSize="4.2" fontWeight="700" fontFamily="monospace">
          <text x="17.8" y="6.2">z</text>
          <text x="20.4" y="3.8" fontSize="3.4">Z</text>
        </g>
      );

    default:
      return null;
  }
}

export function BagiraAnimated({
  pose,
  size = 52,
  className = '',
}: {
  pose: BagiraAnimPose;
  size?: number;
  className?: string;
}) {
  const bodyPixels = useMemo(() => BODY_PIXELS, []);
  const bodyClass =
    pose === 'celebrate' || pose === 'jump'
      ? 'bagira-bounce'
      : pose === 'coding' || pose === 'meeting' || pose === 'sit' || pose === 'loaf' || pose === 'sleep'
        ? 'bagira-breathe'
        : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 20"
      role="img"
      aria-label={`Bagira (${pose})`}
      className={`overflow-visible ${bodyClass} ${className}`}
      style={{ shapeRendering: 'crispEdges' }}
    >
      {/* Animated wagging tail behind body */}
      <g className="bagira-wag" style={{ transformOrigin: '19px 15px' }}>
        <rect x="19" y="13" width="2" height="3" rx="0.5" fill="#23262f" />
        <rect x="20" y="10" width="2" height="4" rx="0.5" fill="#23262f" />
        <rect x="19.5" y="9" width="1.8" height="1.5" rx="0.5" fill="#343846" />
      </g>

      {/* Body pixels (mirrored like Muelle's cat.rs) */}
      <g>
        {bodyPixels.map((p, idx) => (
          <rect key={idx} x={p.x} y={p.y} width={1.04} height={1.04} fill={p.fill} />
        ))}
      </g>

      {/* Tiny pink nose + rosy cheeks + ω mouth */}
      <rect x="11.3" y="10.4" width="1.4" height="1" rx="0.3" fill="#f4a4b4" />
      <rect x="5.4" y="10.6" width="1.4" height="0.8" rx="0.3" fill="#f4a4b4" opacity="0.45" />
      <rect x="17.2" y="10.6" width="1.4" height="0.8" rx="0.3" fill="#f4a4b4" opacity="0.45" />
      <path d="M10.4 11.7 Q11.2 12.5 12 11.7 Q12.8 12.5 13.6 11.7" fill="none" stroke="#94a3b8" strokeWidth="0.45" strokeLinecap="round" />

      {/* Eyes */}
      <Eyes pose={pose} />

      {/* Event-driven animated props */}
      <PropsOverlay pose={pose} />
    </svg>
  );
}
