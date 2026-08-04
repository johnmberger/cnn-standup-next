// Calendar-day comparisons use US Eastern so countdown labels stay correct
// when the server runs in UTC (e.g. late evening ET after UTC midnight).

export const EASTERN_TIME_ZONE = 'America/New_York';

export type CalendarDate = {
  year: number;
  month: number; // 1-12
  day: number;
};

export function getEasternCalendarDate(date: Date = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: EASTERN_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) => {
    const part = parts.find((entry) => entry.type === type);
    return Number(part?.value);
  };

  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
  };
}

/** Parse a date-only string (YYYY-MM-DD) as a calendar date. */
export function parseDateOnly(dateString: string): CalendarDate {
  const [year, month, day] = dateString.split('-').map(Number);
  return { year, month, day };
}

/**
 * Interpret a Date's local Y/M/D components as a calendar date.
 * Used for holiday Date objects created via `new Date(year, monthIndex, day)`.
 */
export function toCalendarDate(date: Date): CalendarDate {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

/** Whole calendar days from `from` to `to` (can be negative if `to` is earlier). */
export function calendarDaysBetween(from: CalendarDate, to: CalendarDate): number {
  const fromMs = Date.UTC(from.year, from.month - 1, from.day);
  const toMs = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toMs - fromMs) / (1000 * 60 * 60 * 24));
}

/**
 * Days until a YYYY-MM-DD holiday, using the Eastern calendar day of `fromDate`.
 * Avoids UTC-midnight rollover showing "-1" on holiday evenings in ET.
 */
export function getDaysUntilDateOnly(dateString: string, fromDate: Date = new Date()): number {
  return calendarDaysBetween(getEasternCalendarDate(fromDate), parseDateOnly(dateString));
}

/**
 * Days until a holiday Date (local Y/M/D), using the Eastern calendar day of `fromDate`.
 */
export function getDaysUntilCalendarDate(date: Date, fromDate: Date = new Date()): number {
  return calendarDaysBetween(getEasternCalendarDate(fromDate), toCalendarDate(date));
}
