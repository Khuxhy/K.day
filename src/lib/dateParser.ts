import type { TaskRecurrence } from '../types';

/** Format a local Date as YYYY-MM-DD */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getNextMonday(fromKey: string): string {
  const d = parseDateKey(fromKey);
  const dow = d.getDay(); // 0 = Sun
  const daysToNextMon = dow === 0 ? 1 : 8 - dow;
  d.setDate(d.getDate() + daysToNextMon);
  return toDateKey(d);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function formatDayHeading(key: string, todayKey: string): string {
  if (key === todayKey) return 'Today';
  if (key === addDays(todayKey, 1)) return 'Tomorrow';
  if (key === addDays(todayKey, -1)) return 'Yesterday';
  const d = parseDateKey(key);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function getNextOccurrence(dateKey: string, recurrence: TaskRecurrence): string {
  if (recurrence === 'daily') return addDays(dateKey, 1);
  if (recurrence === 'weekly') return addDays(dateKey, 7);
  // weekdays: Mon-Fri
  let next = addDays(dateKey, 1);
  while ([0, 6].includes(parseDateKey(next).getDay())) {
    next = addDays(next, 1);
  }
  return next;
}

export interface ParsedTaskInput {
  title: string;
  date: string | null;
  time: string | null;
  recurrence: TaskRecurrence | null;
}

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Lightweight natural-language task parser.
 * Examples:
 *  - "call mom tomorrow" -> date = tomorrow
 *  - "gym fri 7pm" -> date = upcoming friday, time = "19:00"
 *  - "tax docs jan 15" -> date = next Jan 15
 *  - "read book someday" -> date = null
 */
export function parseTaskInput(raw: string, fallbackDate: string | null): ParsedTaskInput {
  let text = raw.trim();
  if (!text) return { title: '', date: fallbackDate, time: null, recurrence: null };

  const today = parseDateKey(getTodayKey());
  let date: string | null | undefined = undefined;
  let time: string | null = null;
  let recurrence: TaskRecurrence | null = null;

  // 0. Recurrence keywords ("daily", "every day", "weekdays", "every weekday", "weekly", "every week", "every mon")
  const wdNamesForRec = Object.keys(WEEKDAYS).join('|');
  const everyWdMatch = text.match(new RegExp(`\\bevery\\s+(${wdNamesForRec})\\b`, 'i'));
  if (/\bevery\s+day\b|\bdaily\b/i.test(text)) {
    recurrence = 'daily';
    text = text.replace(/\bevery\s+day\b|\bdaily\b/i, ' ');
  } else if (/\bevery\s+weekday\b|\bweekdays\b/i.test(text)) {
    recurrence = 'weekdays';
    text = text.replace(/\bevery\s+weekday\b|\bweekdays\b/i, ' ');
  } else if (/\bevery\s+week\b|\bweekly\b/i.test(text)) {
    recurrence = 'weekly';
    text = text.replace(/\bevery\s+week\b|\bweekly\b/i, ' ');
  } else if (everyWdMatch) {
    recurrence = 'weekly';
    // Leave the weekday name so step 4 schedules the upcoming occurrence on that weekday
    text = text.replace(/\bevery\s+/i, ' ');
  }

  // 1. Time (e.g., "at 7pm", "7:30pm", "14:00", "9am")
  const timeMatch = text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch && (timeMatch[2] !== undefined || timeMatch[3] !== undefined)) {
    let hour = Number(timeMatch[1]);
    const min = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && min >= 0 && min <= 59) {
      time = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      text = text.replace(timeMatch[0], ' ');
    }
  }

  // 2. Explicit keywords
  if (/\bsomeday\b/i.test(text)) {
    date = null;
    text = text.replace(/\bsomeday\b/i, ' ');
  } else if (/\btoday\b|\btod\b/i.test(text)) {
    date = toDateKey(today);
    text = text.replace(/\btoday\b|\btod\b/i, ' ');
  } else if (/\btomorrow\b|\btmrw\b|\btmr\b/i.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    date = toDateKey(d);
    text = text.replace(/\btomorrow\b|\btmrw\b|\btmr\b/i, ' ');
  }

  // 3. Month + day (e.g., "jan 15", "15 jan")
  if (date === undefined) {
    const monthNames = Object.keys(MONTHS).join('|');
    const md = text.match(new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})\\b`, 'i'));
    const dm = text.match(new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})\\b`, 'i'));
    if (md) {
      const m = MONTHS[md[1].toLowerCase()];
      const day = Number(md[2]);
      if (day >= 1 && day <= 31) {
        const candidate = new Date(today.getFullYear(), m, day);
        if (candidate < today) candidate.setFullYear(candidate.getFullYear() + 1);
        date = toDateKey(candidate);
        text = text.replace(md[0], ' ');
      }
    } else if (dm) {
      const day = Number(dm[1]);
      const m = MONTHS[dm[2].toLowerCase()];
      if (day >= 1 && day <= 31) {
        const candidate = new Date(today.getFullYear(), m, day);
        if (candidate < today) candidate.setFullYear(candidate.getFullYear() + 1);
        date = toDateKey(candidate);
        text = text.replace(dm[0], ' ');
      }
    }
  }

  // 4. Weekday (e.g., "fri", "next monday")
  if (date === undefined) {
    const wdNames = Object.keys(WEEKDAYS).join('|');
    const wdMatch = text.match(new RegExp(`\\b(next\\s+)?(${wdNames})\\b`, 'i'));
    if (wdMatch) {
      const isNext = Boolean(wdMatch[1]);
      const target = WEEKDAYS[wdMatch[2].toLowerCase()];
      let delta = (target - today.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      if (isNext && delta < 7) delta += 7;
      const candidate = new Date(today);
      candidate.setDate(candidate.getDate() + delta);
      date = toDateKey(candidate);
      text = text.replace(wdMatch[0], ' ');
    }
  }

  const cleaned = text.replace(/\s+/g, ' ').replace(/\s+at\s*$/i, '').trim();
  return {
    title: cleaned || raw.trim(),
    date: date === undefined ? fallbackDate : date,
    time,
    recurrence,
  };
}
