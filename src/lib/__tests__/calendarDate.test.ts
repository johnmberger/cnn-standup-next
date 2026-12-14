import {
  calendarDaysBetween,
  getDaysUntilCalendarDate,
  getDaysUntilDateOnly,
  getEasternCalendarDate,
  parseDateOnly,
  toCalendarDate,
} from '@/lib/calendarDate';
import { getNextUsTeamHoliday, getWorkDays } from '@/lib/holidays';

describe('calendarDate', () => {
  describe('parseDateOnly / toCalendarDate', () => {
    it('parses YYYY-MM-DD strings', () => {
      expect(parseDateOnly('2025-08-03')).toEqual({ year: 2025, month: 8, day: 3 });
    });

    it('reads local Y/M/D from Date objects used for holidays', () => {
      expect(toCalendarDate(new Date(2025, 7, 3))).toEqual({ year: 2025, month: 8, day: 3 });
    });
  });

  describe('calendarDaysBetween', () => {
    it('returns 0 for the same calendar day', () => {
      expect(
        calendarDaysBetween({ year: 2025, month: 8, day: 3 }, { year: 2025, month: 8, day: 3 })
      ).toBe(0);
    });

    it('handles month and year boundaries', () => {
      expect(
        calendarDaysBetween({ year: 2025, month: 8, day: 31 }, { year: 2025, month: 9, day: 1 })
      ).toBe(1);
      expect(
        calendarDaysBetween({ year: 2025, month: 12, day: 31 }, { year: 2026, month: 1, day: 1 })
      ).toBe(1);
    });
  });

  describe('Eastern timezone edge cases', () => {
    // Aug 3, 2025 20:54 ET = Aug 4, 2025 00:54 UTC (EDT, UTC-4)
    const lateEveningEt = new Date('2025-08-04T00:54:00.000Z');

    it('treats late evening ET as still the Eastern calendar day', () => {
      expect(getEasternCalendarDate(lateEveningEt)).toEqual({
        year: 2025,
        month: 8,
        day: 3,
      });
    });

    it('shows 0 days until a holiday that is today in ET after UTC midnight', () => {
      expect(getDaysUntilDateOnly('2025-08-03', lateEveningEt)).toBe(0);
    });

    it('does not report -1 for today after UTC midnight', () => {
      expect(getDaysUntilDateOnly('2025-08-03', lateEveningEt)).not.toBe(-1);
    });

    it('counts future and past holidays relative to Eastern today', () => {
      expect(getDaysUntilDateOnly('2025-08-04', lateEveningEt)).toBe(1);
      expect(getDaysUntilDateOnly('2025-08-10', lateEveningEt)).toBe(7);
      expect(getDaysUntilDateOnly('2025-08-02', lateEveningEt)).toBe(-1);
    });

    it('matches Date-based holidays the same way as YYYY-MM-DD strings', () => {
      const civicHoliday = new Date(2025, 7, 3);
      expect(getDaysUntilCalendarDate(civicHoliday, lateEveningEt)).toBe(0);
      expect(getDaysUntilCalendarDate(new Date(2025, 7, 10), lateEveningEt)).toBe(7);
    });

    it('still uses Eastern date during EST (winter)', () => {
      // Jan 15, 2026 20:54 ET = Jan 16, 2026 01:54 UTC (EST, UTC-5)
      const winterEvening = new Date('2026-01-16T01:54:00.000Z');
      expect(getEasternCalendarDate(winterEvening)).toEqual({
        year: 2026,
        month: 1,
        day: 15,
      });
      expect(getDaysUntilDateOnly('2026-01-15', winterEvening)).toBe(0);
    });
  });
});

describe('getNextUsTeamHoliday', () => {
  it('returns today\'s US holiday with daysUntil 0 after UTC midnight while still ET', () => {
    // Labor Day 2026 is Mon Sep 7. Sep 7 20:54 ET = Sep 8 00:54 UTC.
    const lateLaborDayEvening = new Date('2026-09-08T00:54:00.000Z');
    const holiday = getNextUsTeamHoliday(lateLaborDayEvening);

    expect(holiday).not.toBeNull();
    expect(holiday?.name).toBe('Labor Day');
    expect(holiday?.daysUntil).toBe(0);
  });

  it('returns positive daysUntil for upcoming holidays in the afternoon ET', () => {
    // Aug 3, 2026 15:00 ET = Aug 3 19:00 UTC — still same calendar day in UTC and ET
    const afternoonEt = new Date('2026-08-03T19:00:00.000Z');
    const holiday = getNextUsTeamHoliday(afternoonEt);

    expect(holiday).not.toBeNull();
    expect(holiday?.daysUntil).toBeGreaterThan(0);
    expect(holiday?.name).toBe('Labor Day');
    expect(holiday?.daysUntil).toBe(35); // Sep 7 - Aug 3
  });

  it('skips holidays that have already ended in Eastern time', () => {
    // Day after Labor Day 2026, morning ET
    const afterLaborDay = new Date('2026-09-08T14:00:00.000Z');
    const holiday = getNextUsTeamHoliday(afterLaborDay);

    expect(holiday).not.toBeNull();
    expect(holiday?.name).not.toBe('Labor Day');
    expect(holiday?.daysUntil).toBeGreaterThan(0);
  });

  it('never returns a negative daysUntil after a holiday ends', () => {
    const afterLaborDay = new Date('2026-09-08T14:00:00.000Z');
    const holiday = getNextUsTeamHoliday(afterLaborDay);

    expect(holiday?.daysUntil).toBeGreaterThanOrEqual(0);
  });

  it('treats an ongoing multi-day break as today, not -1', () => {
    // Thanksgiving Break 2026 is Nov 26–27. On Nov 27 morning ET the start is
    // yesterday, but the break is still active — countdown should be 0.
    const dayAfterThanksgiving = new Date('2026-11-27T14:00:00.000Z');
    const holiday = getNextUsTeamHoliday(dayAfterThanksgiving);

    expect(holiday).not.toBeNull();
    expect(holiday?.name).toBe('Thanksgiving Break');
    expect(holiday?.daysUntil).toBe(0);
  });
});

describe('getWorkDays (unchanged holiday exclusion)', () => {
  it('excludes weekends and known US team holidays', () => {
    // Week of Juneteenth 2026 (Fri Jun 19)
    const monday = new Date(2026, 5, 15);
    const friday = new Date(2026, 5, 19);
    const workDays = getWorkDays(monday, friday);

    expect(workDays.map((d) => d.getDate())).toEqual([15, 16, 17, 18]);
  });

  it('returns empty array when end is before start', () => {
    expect(getWorkDays(new Date(2026, 5, 19), new Date(2026, 5, 15))).toEqual([]);
  });
});
