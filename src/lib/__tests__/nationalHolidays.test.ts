import { selectNextUpcomingHoliday, type NagerHoliday } from '@/lib/nationalHolidays';

const canada = { countryCode: 'CA' as const, countryName: 'Canada' };

describe('selectNextUpcomingHoliday', () => {
  const civicHoliday: NagerHoliday = {
    date: '2026-08-03',
    localName: 'Civic Holiday',
    name: 'Civic Holiday',
  };
  const labourDay: NagerHoliday = {
    date: '2026-09-07',
    localName: 'Labour Day',
    name: 'Labour Day',
  };
  const cachedList = [civicHoliday, labourDay];

  it('returns today\'s holiday with daysUntil 0', () => {
    // Aug 3, 2026 afternoon ET
    const today = new Date('2026-08-03T19:00:00.000Z');
    const holiday = selectNextUpcomingHoliday(cachedList, canada, today);

    expect(holiday).toEqual(
      expect.objectContaining({
        countryCode: 'CA',
        countryName: 'Canada',
        name: 'Civic Holiday',
        daysUntil: 0,
      })
    );
  });

  it('skips a past holiday left at the front of a cached Nager response', () => {
    // Aug 4, 2026 00:31 ET = Aug 4 04:31 UTC — Civic Holiday was yesterday
    const dayAfterCivic = new Date('2026-08-04T04:31:00.000Z');
    const holiday = selectNextUpcomingHoliday(cachedList, canada, dayAfterCivic);

    expect(holiday).not.toBeNull();
    expect(holiday?.name).toBe('Labour Day');
    expect(holiday?.daysUntil).toBeGreaterThan(0);
    expect(holiday?.daysUntil).not.toBeLessThan(0);
  });

  it('never returns a negative daysUntil', () => {
    const dayAfterCivic = new Date('2026-08-04T04:31:00.000Z');
    const holiday = selectNextUpcomingHoliday(cachedList, canada, dayAfterCivic);

    expect(holiday?.daysUntil).toBeGreaterThanOrEqual(0);
  });

  it('keeps today\'s holiday after UTC midnight while still Eastern today', () => {
    // Aug 3, 2026 20:54 ET = Aug 4 00:54 UTC
    const lateEveningEt = new Date('2026-08-04T00:54:00.000Z');
    const holiday = selectNextUpcomingHoliday(cachedList, canada, lateEveningEt);

    expect(holiday?.name).toBe('Civic Holiday');
    expect(holiday?.daysUntil).toBe(0);
  });

  it('returns null when every holiday in the list is in the past', () => {
    const afterAll = new Date('2026-09-08T14:00:00.000Z');
    expect(selectNextUpcomingHoliday(cachedList, canada, afterAll)).toBeNull();
  });

  it('returns null for an empty list', () => {
    expect(selectNextUpcomingHoliday([], canada)).toBeNull();
  });

  it('prefers localName when present', () => {
    const holiday = selectNextUpcomingHoliday(
      [{ date: '2026-09-07', localName: 'Fête du Travail', name: 'Labour Day' }],
      canada,
      new Date('2026-08-04T14:00:00.000Z')
    );

    expect(holiday?.name).toBe('Fête du Travail');
  });
});
