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

export const ALL_BAGIRA_ANIM_POSES: Array<{ pose: BagiraAnimPose; label: string }> = [
  { pose: 'sit', label: 'Sit' },
  { pose: 'loaf', label: 'Loaf' },
  { pose: 'sleep', label: 'Sleep' },
  { pose: 'watch', label: 'Typing' },
  { pose: 'coding', label: 'Coding' },
  { pose: 'entertainment', label: 'Browser' },
  { pose: 'meeting', label: 'Teams' },
  { pose: 'charge', label: 'Plugged' },
  { pose: 'lowbat', label: 'Low Bat' },
  { pose: 'celebrate', label: 'All Done' },
  { pose: 'glasses', label: 'Eye Care' },
  { pose: 'drink', label: 'Hydrate' },
  { pose: 'snack', label: 'Snack' },
  { pose: 'jump', label: 'Jump' },
  { pose: 'stretch', label: 'Stretch' },
];

type FaceKind = 'neutral' | 'happy' | 'love' | 'sad' | 'sleep' | 'watch';
type Mark = [row: number, col: number, ch: string];
type Patch = [row: number, col: number, rows: string[]];

// Mirrored 26-column pixel grid (exact technique from Muelle's apps/dock/src/mascot/art.rs & cat.rs!)
// Left half (12 cols) mirrors symmetrically onto right half; tail & highlights are patched on top.
const CAT_HALF: string[] = [
  '.....kk.....',
  '....kBnk....',
  '....kBnnkkkk',
  '...kBBnBSSSS',
  '..kBBBBBSBSS',
  '..kBBBBBBBBB',
  '..kBBBcccccc',
  '..kBBccccccc',
  '..kBcccccccc',
  'kkkBcccccccc',
  '..kBcccccccc',
  'kkkBcccccccc',
  '..kBcccccccc',
  '..kBBccccccc',
  '..kBBccccccc',
  '...kBBcccccc',
  '...kBBkccckc',
  '...kkkkccckk',
  '......kkkk..',
];

const CAT_TAIL_PATCH: Patch = [
  12,
  21,
  ['..kk.', '.kBsk', '.ksBk', '.kBBk', 'BBBk.', 'kkk..'],
];

const CAT_FOREHEAD_HIGHLIGHT: Patch = [4, 4, ['hh', 'h.']];

// Step / paw lift patch for jump/celebrate
const CAT_STEP_PATCH: Patch = [17, 6, ['kkkk', '    ']];

// Bagira's cohesive warm charcoal-black Persian palette (crisp on BOTH dark and light themes!)
const PALETTE: Record<string, string> = {
  // Body & fur shading (rich slate-charcoal so Bagira pops on dark backgrounds!)
  k: '#111116', // Deep ink outline
  B: '#2d313d', // Primary dark Persian fur
  S: '#3d4354', // Subtle fur tuft stripe
  c: '#4b5266', // Soft fluffy chest/face fur (lighter so orange eyes & rosy cheeks glow!)
  s: '#5c647b', // Tail highlight band
  h: '#8b95ad', // Forehead specular shine (plump glossy look!)
  n: '#e899a8', // Soft pink inner ears & nose

  // Face features
  e: '#f59e0b', // Bagira's signature glowing amber-orange eyes
  E: '#fde68a', // Eye sparkle highlight
  p: '#f48ea4', // Rosy cheeks
  m: '#e85d6c', // Happy open mouth inside
  d: '#18181f', // Crisp mouth outline

  // Props (cohesive Muelle-inspired vibrant pixel colors)
  w: '#ffffff',
  z: '#e2e8f0',
  b: '#38bdf8', // Sky blue (water, laptop screen, headset)
  L: '#0284c7', // Deeper blue (headset cup, water)
  a: '#bae6fd', // Pale cyan (glasses tint, bubbles)
  g: '#4ade80', // Live green (code line, mic dot)
  r: '#ef4444', // Popcorn stripe / low battery
  R: '#fca5a5', // Soft red glow
  y: '#facc15', // Lightning / stars / butter popcorn
  Y: '#fef08a', // Popcorn top / sparkle highlight
  o: '#fb923c', // Orange fish treat
  O: '#f97316', // Fish tail shade
  q: '#1e293b', // Dark bezel / frame
  t: '#c084fc', // Purple sparkle
};

const CAT_CHEEK: Mark[] = [
  [11, 5, 'p'],
  [11, 6, 'p'],
];

const CAT_OMEGA: Mark[] = [
  [11, 9, 'd'],
  [11, 11, 'd'],
  [11, 12, 'd'],
  [11, 14, 'd'],
  [12, 10, 'd'],
  [12, 13, 'd'],
  [10, 11, 'n'],
  [10, 12, 'n'],
];

const CAT_OPEN: Mark[] = [
  [10, 11, 'n'],
  [10, 12, 'n'],
  [11, 10, 'd'],
  [11, 11, 'd'],
  [11, 12, 'd'],
  [11, 13, 'd'],
  [12, 10, 'd'],
  [12, 11, 'm'],
  [12, 12, 'm'],
  [12, 13, 'd'],
  [13, 11, 'd'],
  [13, 12, 'd'],
];

function faceMarks(face: FaceKind): { mirror: Mark[]; raw: Mark[] } {
  switch (face) {
    case 'neutral':
      return {
        mirror: [
          [7, 7, 'e'],
          [8, 7, 'e'],
          [9, 7, 'e'],
          [8, 8, 'e'],
          [9, 8, 'e'],
          [7, 8, 'E'],
          ...CAT_CHEEK,
        ],
        raw: CAT_OMEGA,
      };
    case 'watch':
      return {
        mirror: [
          [6, 7, 'e'],
          [7, 7, 'e'],
          [8, 7, 'e'],
          [9, 7, 'e'],
          [6, 8, 'E'],
          [7, 8, 'e'],
          [8, 8, 'e'],
          [9, 8, 'e'],
          ...CAT_CHEEK,
        ],
        raw: [
          [10, 11, 'n'],
          [10, 12, 'n'],
          [11, 11, 'd'],
          [11, 12, 'd'],
          [12, 11, 'm'],
          [12, 12, 'm'],
        ],
      };
    case 'happy':
      return {
        mirror: [
          [9, 5, 'e'],
          [8, 6, 'e'],
          [8, 7, 'e'],
          [9, 8, 'e'],
          ...CAT_CHEEK,
        ],
        raw: CAT_OPEN,
      };
    case 'love':
      return {
        mirror: [
          [8, 6, 'e'],
          [8, 7, 'e'],
          [9, 8, 'e'],
          [10, 6, 'e'],
          [10, 7, 'e'],
          ...CAT_CHEEK,
        ],
        raw: CAT_OPEN,
      };
    case 'sad':
      return {
        mirror: [
          [9, 5, 'e'],
          [10, 6, 'e'],
          [10, 7, 'e'],
          [9, 8, 'e'],
          ...CAT_CHEEK,
        ],
        raw: [
          [10, 11, 'n'],
          [10, 12, 'n'],
          [12, 10, 'd'],
          [11, 11, 'd'],
          [11, 12, 'd'],
          [12, 13, 'd'],
          [11, 15, 'b'],
          [12, 15, 'b'],
        ],
      };
    case 'sleep':
      return {
        mirror: [
          [9, 6, 'e'],
          [9, 7, 'e'],
          [9, 8, 'e'],
          ...CAT_CHEEK,
        ],
        raw: [
          [11, 11, 'd'],
          [11, 12, 'd'],
          [12, 10, 'd'],
          [12, 11, 'p'],
          [12, 12, 'p'],
          [12, 13, 'd'],
          [13, 11, 'd'],
          [13, 12, 'd'],
        ],
      };
  }
}

const PET_W = 26;
const PET_H = 19;
const PET_MIRROR = 23;

function buildCatGrid(face: FaceKind, step: boolean): string[][] {
  const grid: string[][] = CAT_HALF.map((half) => {
    const row = Array.from({ length: PET_W }, () => '.');
    for (let x = 0; x < half.length; x++) {
      const ch = half[x];
      row[x] = ch;
      const mx = PET_MIRROR - x;
      if (mx < PET_W) row[mx] = ch;
    }
    return row;
  });

  const applyPatch = ([r, c, rows]: Patch) => {
    for (let dy = 0; dy < rows.length; dy++) {
      const line = rows[dy];
      for (let dx = 0; dx < line.length; dx++) {
        const ch = line[dx];
        if (ch === '.') continue;
        const yy = r + dy;
        const xx = c + dx;
        if (yy >= 0 && yy < grid.length && xx >= 0 && xx < PET_W) {
          grid[yy][xx] = ch === ' ' ? '.' : ch;
        }
      }
    }
  };

  applyPatch(CAT_FOREHEAD_HIGHLIGHT);
  applyPatch(CAT_TAIL_PATCH);
  if (step) applyPatch(CAT_STEP_PATCH);

  const { mirror, raw } = faceMarks(face);
  for (const [r, c, ch] of mirror) {
    if (r < grid.length) {
      if (c < PET_W) grid[r][c] = ch;
      const mx = PET_MIRROR - c;
      if (mx < PET_W) grid[r][mx] = ch;
    }
  }
  for (const [r, c, ch] of raw) {
    if (r < grid.length && c < PET_W) grid[r][c] = ch;
  }

  return grid;
}

// Pure pixel-grid props (exact Muelle held_image style!)
interface PixelProp {
  row: number;
  col: number;
  rows: string[];
  className?: string;
}

const LAPTOP_PROP: PixelProp = {
  row: 14,
  col: 5,
  rows: [
    '.kkkkkkkkkkkkk.',
    '.kzzzzbzbzzzzk.',
    '.kzzzzbbbzzzzk.',
    'kkkkkkkkkkkkkkk',
  ],
};

const POPCORN_PROP: PixelProp = {
  row: 11,
  col: 18,
  rows: [
    '..YYwY.',
    '.yYwYy.',
    '.kkkkk.',
    '.krwrw.',
    '.krwrw.',
    '.krwrw.',
    '.kkkkk.',
  ],
  className: 'bagira-float-mini',
};

const HEADSET_PROP: PixelProp = {
  row: 0,
  col: 2,
  rows: [
    '.....bbbbbbbbbb.....',
    '...bb..........bb...',
    '..b..............b..',
    '.b................b.',
    '.b................b.',
    '.b................b.',
    'LLb..............bLL',
    'LLb..............bLL',
    'LLb..............bLL',
    '.LLb................',
    '..bbbb..............',
    '......gg............',
  ],
};

const GLASSES_PROP: PixelProp = {
  row: 6,
  col: 4,
  rows: [
    '.kkkkk....kkkkk.',
    'kwaaakkkkkwaaak.',
    'kaaaak...kaaaak.',
    'kaaaak...kaaaak.',
    '.kkkk.....kkkk..',
  ],
};

const WATER_PROP: PixelProp = {
  row: 12,
  col: 9,
  rows: [
    'kkkkkkk',
    'kaaaaak',
    'kbbbbbk',
    'kbabbbk',
    'kLLbLLk',
    '.kkkkk.',
  ],
  className: 'bagira-float-mini',
};

const FISH_PROP: PixelProp = {
  row: 13,
  col: 9,
  rows: [
    '..ooo..O',
    '.oowooOO',
    '.oooooOO',
    '..ooo..O',
  ],
  className: 'bagira-float-mini',
};

const CHARGE_BOLT_PROP: PixelProp = {
  row: 0,
  col: 18,
  rows: [
    '...kyy',
    '..kyy.',
    '.kyyyk',
    'kyyyyk',
    '..kyy.',
    '.kyy..',
    'kyk...',
  ],
  className: 'bagira-pulse',
};

const LOWBAT_PROP: PixelProp = {
  row: 0,
  col: 17,
  rows: [
    'ssssssss.',
    'srr...sss',
    'srr...sss',
    'ssssssss.',
  ],
  className: 'bagira-pulse',
};

const STARS_LEFT: PixelProp = {
  row: 0,
  col: 0,
  rows: [
    '.y.',
    'ywy',
    '.y.',
  ],
  className: 'bagira-pulse',
};

const STARS_RIGHT: PixelProp = {
  row: 1,
  col: 21,
  rows: [
    '.g.',
    'gwg',
    '.g.',
  ],
  className: 'bagira-pulse',
};

const HEART_TOP: PixelProp = {
  row: -2,
  col: 9,
  rows: [
    '.p.p.',
    'ppppp',
    '.ppp.',
    '..p..',
  ],
  className: 'bagira-float-mini',
};

const ZZZ_PROP: PixelProp = {
  row: -1,
  col: 19,
  rows: [
    '..zzz',
    '...z.',
    '..z..',
    '.zzzz',
    '..z..',
    '.zzz.',
  ],
  className: 'bagira-zzz',
};

const SPARKLE_MOVIE: PixelProp = {
  row: 2,
  col: 0,
  rows: [
    '.t.',
    'twt',
    '.t.',
  ],
  className: 'bagira-pulse',
};

function poseConfig(pose: BagiraAnimPose): { face: FaceKind; step: boolean; props: PixelProp[] } {
  switch (pose) {
    case 'sit':
      return { face: 'neutral', step: false, props: [] };
    case 'loaf':
      return { face: 'sleep', step: false, props: [] };
    case 'sleep':
      return { face: 'sleep', step: false, props: [ZZZ_PROP] };
    case 'watch':
      return { face: 'watch', step: false, props: [] };
    case 'coding':
      return { face: 'neutral', step: false, props: [LAPTOP_PROP] };
    case 'entertainment':
      return { face: 'happy', step: false, props: [POPCORN_PROP, SPARKLE_MOVIE] };
    case 'meeting':
      return { face: 'neutral', step: false, props: [HEADSET_PROP] };
    case 'charge':
      return { face: 'happy', step: false, props: [CHARGE_BOLT_PROP] };
    case 'lowbat':
      return { face: 'sad', step: false, props: [LOWBAT_PROP] };
    case 'celebrate':
      return { face: 'love', step: true, props: [STARS_LEFT, STARS_RIGHT, HEART_TOP] };
    case 'glasses':
      return { face: 'neutral', step: false, props: [GLASSES_PROP] };
    case 'drink':
      return { face: 'happy', step: false, props: [WATER_PROP] };
    case 'snack':
      return { face: 'love', step: false, props: [FISH_PROP] };
    case 'jump':
      return { face: 'happy', step: true, props: [STARS_RIGHT] };
    case 'stretch':
      return { face: 'happy', step: true, props: [STARS_LEFT] };
  }
}

function renderGrid(grid: string[][]) {
  const rects: Array<{ x: number; y: number; fill: string }> = [];
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const fill = PALETTE[row[x]];
      if (fill) rects.push({ x, y, fill });
    }
  }
  return rects;
}

function renderProp(prop: PixelProp, keyPrefix: string) {
  const rects: Array<{ x: number; y: number; fill: string }> = [];
  for (let dy = 0; dy < prop.rows.length; dy++) {
    const line = prop.rows[dy];
    for (let dx = 0; dx < line.length; dx++) {
      const fill = PALETTE[line[dx]];
      if (fill) rects.push({ x: prop.col + dx, y: prop.row + dy, fill });
    }
  }
  return (
    <g key={keyPrefix} className={prop.className}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={1} height={1} fill={r.fill} />
      ))}
    </g>
  );
}

export function BagiraAnimated({
  pose,
  size = 56,
  className = '',
}: {
  pose: BagiraAnimPose;
  size?: number;
  className?: string;
}) {
  const { face, step, props } = useMemo(() => poseConfig(pose), [pose]);
  const bodyRects = useMemo(() => renderGrid(buildCatGrid(face, step)), [face, step]);

  const animClass =
    pose === 'celebrate' || pose === 'jump'
      ? 'bagira-bounce'
      : pose === 'coding' || pose === 'sit' || pose === 'loaf' || pose === 'sleep' || pose === 'meeting'
        ? 'bagira-breathe'
        : '';

  return (
    <svg
      width={size}
      height={Math.round((size * (PET_H + 3)) / PET_W)}
      viewBox={`0 -3 ${PET_W} ${PET_H + 3}`}
      role="img"
      aria-label={`Bagira (${pose})`}
      className={`overflow-visible ${animClass} ${className}`}
      style={{
        shapeRendering: 'crispEdges',
        filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.32))',
      }}
    >
      {/* Pure crisp pixel-grid body & face (no mixed vectors!) */}
      <g>
        {bodyRects.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={1} height={1} fill={r.fill} />
        ))}
      </g>

      {/* Pure crisp pixel-grid props */}
      {props.map((p, idx) => renderProp(p, `${pose}-prop-${idx}`))}
    </svg>
  );
}
