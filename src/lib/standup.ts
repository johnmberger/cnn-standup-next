import { getWorkDays } from './holidays';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

// Configure dayjs plugins
dayjs.extend(utc);

// Helper function to get current date/time in US Eastern timezone
// This ensures consistent results regardless of where the server/client is located
// Uses manual offset calculation for Edge runtime compatibility
function getNowInEasternTime() {
  const now = dayjs.utc();
  
  // Calculate Eastern time offset (EST: UTC-5, EDT: UTC-4)
  // Simple DST approximation: March through October
  const month = now.month(); // 0-indexed
  const isDST = month >= 2 && month <= 9; // March (2) to October (9)
  const offsetHours = isDST ? -4 : -5;
  
  return now.add(offsetHours, 'hour');
}

// Monday (Eastern calendar day) of the week `weeksFromNow` weeks away.
function getEasternMonday(weeksFromNow = 0) {
  const now = getNowInEasternTime();
  const currentDay = now.day(); // dayjs: 0 = Sunday, 1 = Monday, etc.
  const daysToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  return now.add(daysToMonday + weeksFromNow * 7, 'day').startOf('day');
}

// getNowInEasternTime() holds Eastern wall-clock time inside a UTC dayjs, so calling
// .toDate() on it and passing the result to getWorkDays (which reads local Y/M/D)
// shifts every date by the runtime's UTC offset. Rebuild plain local calendar dates
// from the Eastern Y/M/D instead so holidays and weekdays line up in any timezone.
function getWeekBounds(monday: dayjs.Dayjs): { start: Date; end: Date } {
  const year = monday.year();
  const month = monday.month();
  const day = monday.date();
  return { start: new Date(year, month, day), end: new Date(year, month, day + 4) };
}

function getWeekWorkDays(monday: dayjs.Dayjs): Date[] {
  const { start, end } = getWeekBounds(monday);
  return getWorkDays(start, end);
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Dates shown for a week: first to last working day (holidays trimmed from either end).
// A week with no working days falls back to its full Monday-Friday span so the
// "no standup" card still tells people which week the break covers.
function formatWeekDates(monday: dayjs.Dayjs): string {
  const workDays = getWeekWorkDays(monday);

  if (workDays.length === 0) {
    const { start, end } = getWeekBounds(monday);
    return `${formatShortDate(start)} - ${formatShortDate(end)}`;
  }

  const first = workDays[0];
  const last = workDays[workDays.length - 1];
  return first.getTime() === last.getTime()
    ? formatShortDate(first)
    : `${formatShortDate(first)} - ${formatShortDate(last)}`;
}

// Dummy list of 10 people
export const TEAM_MEMBERS = [
  "Allen",
  "Brad",
  "Rich",
  "Elise",
  "Heddy",
  "John",
  "Graham",
  "Michael",
  "Kenny",
  "David",
  "Marc",
  "Marcelo",
];

// The rotation advances one person per calendar week, counted from a single fixed Monday.
// Counting from the start of each calendar year instead made the rotation jump at New Year's.
// This anchor is the first Monday of 2026, so the 2026 assignments are unchanged.
const ROTATION_ANCHOR_MONDAY = dayjs.utc('2026-01-05');
// Offset so the rotation lines up with the existing schedule (index 0 = Allen leads week 4)
const ROTATION_OFFSET = 4;

// Leader for the week starting on `monday`, or '' if the week has no working days (holiday break).
function getLeaderForWeek(monday: dayjs.Dayjs): string {
  if (getWeekWorkDays(monday).length === 0) {
    return '';
  }

  const weeksSinceAnchor = monday.diff(ROTATION_ANCHOR_MONDAY, 'week');
  // Use ((n % m) + m) % m to handle negative numbers correctly
  const size = TEAM_MEMBERS.length;
  const index = (((weeksSinceAnchor - ROTATION_OFFSET) % size) + size) % size;
  return TEAM_MEMBERS[index];
}

export function getCurrentStandupLeader(): string {
  // Eastern time keeps results consistent regardless of server/client location
  return getLeaderForWeek(getEasternMonday(0));
}

export function getPreviousStandupLeader(): string {
  return getLeaderForWeek(getEasternMonday(-1));
}

export function getNextStandupLeader(): string {
  return getLeaderForWeek(getEasternMonday(1));
}

export function getCurrentWeekNumber(): number {
  // Use Eastern time to ensure consistency regardless of server/client location
  const now = getNowInEasternTime();
  
  // Find the Monday of the current week
  const currentDay = now.day();
  const daysToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const mondayOfThisWeek = now.add(daysToMonday, 'day').startOf('day');
  
  // Find the first Monday of the year
  const startOfYear = now.startOf('year');
  const startDay = startOfYear.day();
  const daysToFirstMonday = startDay === 0 ? 1 : 8 - startDay;
  const firstMondayOfYear = startOfYear.add(daysToFirstMonday - 1, 'day').startOf('day');
  
  // Calculate weeks since first Monday of year
  const currentWeek = mondayOfThisWeek.diff(firstMondayOfYear, 'week');
  
  return currentWeek + 1; // Return 1-based week number
}

export function getThisWeekDates(): string {
  // Eastern time keeps results consistent regardless of server/client location
  return formatWeekDates(getEasternMonday(0));
}

export function getNextWeekDates(): string {
  return formatWeekDates(getEasternMonday(1));
}
