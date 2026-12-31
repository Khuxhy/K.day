export type FloatingPoseName =
  | 'sit'
  | 'loaf'
  | 'sleep'
  | 'jump'
  | 'stretch'
  | 'drink'
  | 'watch'
  | 'coding'
  | 'entertainment'
  | 'meeting'
  | 'charge'
  | 'lowbat'
  | 'celebrate'
  | 'glasses'
  | 'snack';

export interface PetReaction {
  kind: 'battery-full' | 'plugged-in' | 'plugged-out' | 'power-saving' | 'ai-threshold';
  message: string;
  pose: FloatingPoseName;
  durationMs: number;
}

export const AI_THRESHOLDS = [50, 90, 100] as const;
export type AiThreshold = (typeof AI_THRESHOLDS)[number];

/**
 * Determine if a battery/charger transition should trigger a Bagira reaction.
 * - Full battery (99-100% while charging) triggers once on transition to full.
 * - Plugged in (charging false -> true) triggers `charge`.
 * - Power saving (<= 20% while discharging) triggers `lowbat`.
 * - Plugged out (charging true -> false) triggers `lowbat` alternative.
 */
export function evaluateBatteryEvent(
  prevLevel: number | null,
  prevCharging: boolean | null,
  level: number,
  charging: boolean,
): PetReaction | null {
  if (!Number.isFinite(level) || level < 0 || level > 1) return null;

  const isFullNow = level >= 0.99 && charging;
  const wasFull = prevLevel !== null && prevLevel >= 0.99 && prevCharging === true;
  if (isFullNow && !wasFull) {
    return {
      kind: 'battery-full',
      message: 'battery full! zoomies ready :D',
      pose: 'celebrate',
      durationMs: 6000,
    };
  }

  const isLowNow = level <= 0.2 && !charging;
  const wasLow = prevLevel !== null && prevLevel <= 0.2 && prevCharging === false;
  if (isLowNow && !wasLow) {
    return {
      kind: 'power-saving',
      message: 'power saving mode — plug in pls -_-',
      pose: 'lowbat',
      durationMs: 6500,
    };
  }

  if (prevCharging === false && charging) {
    return {
      kind: 'plugged-in',
      message: 'plugged in! charging up :D',
      pose: 'charge',
      durationMs: 4500,
    };
  }

  if (prevCharging === true && !charging) {
    return {
      kind: 'plugged-out',
      message: 'unplugged — running on battery :3',
      pose: 'lowbat',
      durationMs: 4500,
    };
  }

  return null;
}

/**
 * Return the highest newly crossed AI usage threshold (50, 90, or 100%)
 * for a provider, ignoring thresholds already notified.
 */
export function evaluateAiUsageThreshold(
  toolName: string,
  percentUsed: number,
  alreadyNotified: ReadonlySet<AiThreshold>,
): { threshold: AiThreshold; reaction: PetReaction } | null {
  if (!Number.isFinite(percentUsed) || percentUsed < 50) return null;
  const clamped = Math.min(100, Math.round(percentUsed));

  let highestNew: AiThreshold | null = null;
  for (const t of AI_THRESHOLDS) {
    if (clamped >= t && !alreadyNotified.has(t)) {
      highestNew = t;
    }
  }
  if (!highestNew) return null;

  if (highestNew === 100) {
    return {
      threshold: 100,
      reaction: {
        kind: 'ai-threshold',
        message: `${toolName} hit 100%! take a breather :3`,
        pose: 'sleep',
        durationMs: 7000,
      },
    };
  }
  if (highestNew === 90) {
    return {
      threshold: 90,
      reaction: {
        kind: 'ai-threshold',
        message: `${toolName} is at ${clamped}% — almost out! o_o`,
        pose: 'lowbat',
        durationMs: 4000,
      },
    };
  }
  return {
    threshold: 50,
    reaction: {
      kind: 'ai-threshold',
      message: `${toolName} crossed 50% usage!`,
      pose: 'watch',
      durationMs: 4000,
    },
  };
}
