import {
  TEAM_MEMBERS,
  getCurrentStandupLeader,
  getNextStandupLeader,
  getNextWeekDates,
  getPreviousStandupLeader,
  getThisWeekDates,
} from '@/lib/standup';

// Week dates and holiday detection must not depend on the machine's timezone
// (the app computes them in the browser, the og-image route computes them on the edge).
const RUNTIME_TIME_ZONES = ['UTC', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo'];

describe.each(RUNTIME_TIME_ZONES)('standup weeks (runtime TZ %s)', (timeZone) => {
  const originalTimeZone = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = timeZone;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalTimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTimeZone;
    }
  });

  // 1:37pm Eastern on Monday, Dec 14, 2026
  it('shows full Mon-Fri dates for a normal week and trims holidays from next week', () => {
    jest.setSystemTime(new Date('2026-12-14T18:37:00Z'));

    expect(getThisWeekDates()).toBe('Mon, Dec 14 - Fri, Dec 18');
    // Christmas Eve (Dec 24) and Christmas Day (Dec 25) are off
    expect(getNextWeekDates()).toBe('Mon, Dec 21 - Wed, Dec 23');
    expect(getCurrentStandupLeader()).not.toBe('');
    expect(getNextStandupLeader()).not.toBe('');
  });

  it('flags next week as a holiday break during the week before the year-end break', () => {
    jest.setSystemTime(new Date('2026-12-21T18:00:00Z'));

    expect(getThisWeekDates()).toBe('Mon, Dec 21 - Wed, Dec 23');
    expect(getCurrentStandupLeader()).not.toBe('');

    // Dec 28 - Jan 1 has no working days: full range is shown and there is no leader
    expect(getNextWeekDates()).toBe('Mon, Dec 28 - Fri, Jan 1');
    expect(getNextStandupLeader()).toBe('');
  });

  it('flags this week as a holiday break during the year-end break', () => {
    jest.setSystemTime(new Date('2026-12-28T18:00:00Z'));

    expect(getThisWeekDates()).toBe('Mon, Dec 28 - Fri, Jan 1');
    expect(getCurrentStandupLeader()).toBe('');
    expect(getNextWeekDates()).toBe('Mon, Jan 4 - Fri, Jan 8');
  });

  it('uses the 2027 holiday schedule (observed days and year-end break)', () => {
    // Juneteenth is observed Fri, Jun 18, 2027
    jest.setSystemTime(new Date('2027-06-14T18:00:00Z'));
    expect(getThisWeekDates()).toBe('Mon, Jun 14 - Thu, Jun 17');

    // Christmas is observed Fri, Dec 24, 2027
    jest.setSystemTime(new Date('2027-12-20T18:00:00Z'));
    expect(getThisWeekDates()).toBe('Mon, Dec 20 - Thu, Dec 23');
    expect(getNextWeekDates()).toBe('Mon, Dec 27 - Fri, Dec 31');
    expect(getNextStandupLeader()).toBe('');

    // Dec 27 - Dec 31, 2027 is a full break (Dec 31 is New Year's Day observed)
    jest.setSystemTime(new Date('2027-12-27T18:00:00Z'));
    expect(getCurrentStandupLeader()).toBe('');
  });

  it('keeps the existing 2026 assignments', () => {
    jest.setSystemTime(new Date('2026-01-05T18:00:00Z'));
    expect(getCurrentStandupLeader()).toBe('Kenny');

    jest.setSystemTime(new Date('2026-12-14T18:37:00Z'));
    expect(getCurrentStandupLeader()).toBe('David');
    expect(getNextStandupLeader()).toBe('Marc');
  });

  it('advances the rotation one person per week with no jump at New Year\'s', () => {
    const monday = new Date('2026-01-05T18:00:00Z');
    let lastIndex: number | null = null;

    // Walk every week from Jan 2026 to Jan 2028, including both year-end breaks
    for (let i = 0; i < 104; i++) {
      const weekStart = new Date(monday.getTime() + i * 7 * 24 * 60 * 60 * 1000);
      jest.setSystemTime(weekStart);

      const current = getCurrentStandupLeader();
      const previous = getPreviousStandupLeader();
      const next = getNextStandupLeader();

      // The "next week" card must agree with what that week shows once it arrives
      jest.setSystemTime(new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000));
      expect(getCurrentStandupLeader()).toBe(next);
      expect(getPreviousStandupLeader()).toBe(current);
      jest.setSystemTime(new Date(weekStart.getTime() - 7 * 24 * 60 * 60 * 1000));
      expect(getCurrentStandupLeader()).toBe(previous);

      // Holiday weeks have no leader, but the rotation still moves on one person per week
      const index = (i + 8) % TEAM_MEMBERS.length; // Jan 5, 2026 -> Kenny (index 8)
      if (current !== '') {
        expect(current).toBe(TEAM_MEMBERS[index]);
        lastIndex = index;
      }
    }

    expect(lastIndex).not.toBeNull();
  });

  it('treats late Sunday night Eastern as the end of the previous week', () => {
    // 11pm Eastern on Sunday, Dec 13, 2026 (already Monday in UTC)
    jest.setSystemTime(new Date('2026-12-14T04:00:00Z'));

    expect(getThisWeekDates()).toBe('Mon, Dec 7 - Fri, Dec 11');
  });
});
