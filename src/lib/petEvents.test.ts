import { describe, expect, it } from 'vitest';
import {
  evaluateAiUsageThreshold,
  evaluateBatteryEvent,
  type AiThreshold,
} from './petEvents';

describe('evaluateBatteryEvent', () => {
  it('fires battery-full with celebrate pose when transitioning to 100% charging', () => {
    const res = evaluateBatteryEvent(0.95, true, 1.0, true);
    expect(res?.kind).toBe('battery-full');
    expect(res?.pose).toBe('celebrate');
  });

  it('does not repeat battery-full if already full', () => {
    expect(evaluateBatteryEvent(1.0, true, 1.0, true)).toBeNull();
  });

  it('fires plugged-in and plugged-out transitions', () => {
    expect(evaluateBatteryEvent(0.55, false, 0.55, true)).toMatchObject({
      kind: 'plugged-in',
      pose: 'charge',
    });
    expect(evaluateBatteryEvent(0.55, true, 0.55, false)).toMatchObject({
      kind: 'plugged-out',
      pose: 'lowbat',
    });
  });

  it('fires power-saving with lowbat pose when dropping to <=20% while discharging', () => {
    const res = evaluateBatteryEvent(0.25, false, 0.2, false);
    expect(res?.kind).toBe('power-saving');
    expect(res?.pose).toBe('lowbat');
  });

  it('does not fire power-saving while plugged in or on repeated low polls', () => {
    expect(evaluateBatteryEvent(0.15, true, 0.15, true)).toBeNull();
    expect(evaluateBatteryEvent(0.18, false, 0.15, false)).toBeNull();
  });

  it('ignores out-of-range or NaN battery levels', () => {
    expect(evaluateBatteryEvent(0.5, false, Number.NaN, false)).toBeNull();
    expect(evaluateBatteryEvent(0.5, false, -0.1, false)).toBeNull();
    expect(evaluateBatteryEvent(0.5, true, 1.2, true)).toBeNull();
  });
});

describe('evaluateAiUsageThreshold', () => {
  it('returns null below 50% or for invalid numbers', () => {
    const seen = new Set<AiThreshold>();
    expect(evaluateAiUsageThreshold('Claude', 49.9, seen)).toBeNull();
    expect(evaluateAiUsageThreshold('Claude', Number.NaN, seen)).toBeNull();
  });

  it('fires 50%, 90%, and 100% once each in order', () => {
    const seen = new Set<AiThreshold>();
    const r50 = evaluateAiUsageThreshold('Codex', 52, seen);
    expect(r50?.threshold).toBe(50);
    expect(r50?.reaction.pose).toBe('watch');
    seen.add(50);
    expect(evaluateAiUsageThreshold('Codex', 60, seen)).toBeNull();

    const r90 = evaluateAiUsageThreshold('Codex', 91, seen);
    expect(r90?.threshold).toBe(90);
    expect(r90?.reaction.pose).toBe('lowbat');
    seen.add(90);

    const r100 = evaluateAiUsageThreshold('Codex', 100, seen);
    expect(r100?.threshold).toBe(100);
    expect(r100?.reaction.pose).toBe('sleep');
    seen.add(100);

    expect(evaluateAiUsageThreshold('Codex', 100, seen)).toBeNull();
  });

  it('jumps directly to highest newly crossed threshold', () => {
    const seen = new Set<AiThreshold>();
    const res = evaluateAiUsageThreshold('Antigravity', 94, seen);
    expect(res?.threshold).toBe(90);
  });
});
