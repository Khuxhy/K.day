import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  addDays,
  formatDayHeading,
  getNextMonday,
  getNextOccurrence,
  parseDateKey,
  parseTaskInput,
  toDateKey,
} from './dateParser';

afterEach(() => {
  vi.useRealTimers();
});

describe('dateParser helpers', () => {
  it('round-trips date keys accurately', () => {
    const key = '2026-03-09';
    expect(toDateKey(parseDateKey(key))).toBe(key);
  });

  it('adds and subtracts days across month and leap-year boundaries', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('computes next Monday correctly from Sunday, Monday, and Friday', () => {
    expect(getNextMonday('2026-12-27')).toBe('2026-12-28'); // Sunday -> next day
    expect(getNextMonday('2026-12-28')).toBe('2027-01-04'); // Monday -> +7
    expect(getNextMonday('2026-12-25')).toBe('2026-12-28'); // Friday -> +3
  });

  it('formats Today, Tomorrow, Yesterday, and other days', () => {
    expect(formatDayHeading('2026-12-31', '2026-12-31')).toBe('Today');
    expect(formatDayHeading('2027-01-01', '2026-12-31')).toBe('Tomorrow');
    expect(formatDayHeading('2026-12-30', '2026-12-31')).toBe('Yesterday');
    expect(formatDayHeading('2027-01-10', '2026-12-31')).not.toBe('Today');
  });

  it('calculates recurring occurrences skipping weekends for weekdays', () => {
    expect(getNextOccurrence('2026-12-31', 'daily')).toBe('2027-01-01');
    expect(getNextOccurrence('2026-12-31', 'weekly')).toBe('2027-01-07');
    // Friday 2027-01-01 -> Monday 2027-01-04
    expect(getNextOccurrence('2027-01-01', 'weekdays')).toBe('2027-01-04');
    // Saturday 2027-01-02 -> Monday 2027-01-04
    expect(getNextOccurrence('2027-01-02', 'weekdays')).toBe('2027-01-04');
  });
});

describe('parseTaskInput', () => {
  it('handles empty and whitespace-only input', () => {
    expect(parseTaskInput('   ', '2026-12-31')).toEqual({
      title: '',
      date: '2026-12-31',
      time: null,
      recurrence: null,
    });
  });

  it('parses times including AM/PM, 12am, 12pm, and 24-hour format', () => {
    expect(parseTaskInput('gym 7pm', '2026-12-31').time).toBe('19:00');
    expect(parseTaskInput('call at 9:30am', '2026-12-31')).toMatchObject({
      title: 'call',
      time: '09:30',
    });
    expect(parseTaskInput('midnight deploy 12am', '2026-12-31').time).toBe('00:00');
    expect(parseTaskInput('lunch 12pm', '2026-12-31').time).toBe('12:00');
    expect(parseTaskInput('standup 14:15', '2026-12-31').time).toBe('14:15');
  });

  it('ignores out-of-range times like 25:00', () => {
    const parsed = parseTaskInput('weird 25:00', '2026-12-31');
    expect(parsed.time).toBeNull();
  });

  it('parses today, tomorrow, and someday keywords', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 10, 0, 0));

    expect(parseTaskInput('buy milk today', '2027-01-05')).toMatchObject({
      title: 'buy milk',
      date: '2026-12-31',
    });
    expect(parseTaskInput('call mom tmrw', '2026-12-31')).toMatchObject({
      title: 'call mom',
      date: '2027-01-01',
    });
    expect(parseTaskInput('read book someday', '2026-12-31')).toMatchObject({
      title: 'read book',
      date: null,
    });
  });

  it('parses month+day and day+month rolling past dates to next year', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 10, 0, 0));

    expect(parseTaskInput('tax docs jan 15', '2026-12-31')).toMatchObject({
      title: 'tax docs',
      date: '2027-01-15',
    });
    expect(parseTaskInput('trip 5 feb', '2026-12-31')).toMatchObject({
      title: 'trip',
      date: '2027-02-05',
    });
  });

  it('parses weekdays and recurrence keywords', () => {
    vi.useFakeTimers();
    // 2026-12-31 is Thursday
    vi.setSystemTime(new Date(2026, 11, 31, 10, 0, 0));

    expect(parseTaskInput('gym fri 7pm', '2026-12-31')).toMatchObject({
      title: 'gym',
      date: '2027-01-01',
      time: '19:00',
    });
    expect(parseTaskInput('stretch daily', '2026-12-31')).toMatchObject({
      title: 'stretch',
      recurrence: 'daily',
    });
    expect(parseTaskInput('review every mon', '2026-12-31')).toMatchObject({
      title: 'review',
      date: '2027-01-04',
      recurrence: 'weekly',
    });
    expect(parseTaskInput('standup weekdays 9am', '2026-12-31')).toMatchObject({
      title: 'standup',
      time: '09:00',
      recurrence: 'weekdays',
    });
  });

  it('falls back to raw text if only keywords were typed', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 10, 0, 0));
    expect(parseTaskInput('tomorrow', '2026-12-31')).toMatchObject({
      title: 'tomorrow',
      date: '2027-01-01',
    });
  });
});
