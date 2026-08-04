import {
  filterHolidaysForSubdivision,
  isHolidayRelevantToSubdivision,
  selectNextUpcomingHoliday,
  type NagerHoliday,
} from '@/lib/nationalHolidays';

const britishColumbia = {
  countryCode: 'CA' as const,
  countryName: 'British Columbia',
  subdivisionCode: 'CA-BC',
};

const canadaNationalList: NagerHoliday[] = [
  {
    date: '2026-08-03',
    localName: 'Civic Holiday',
    name: 'Civic Holiday',
    global: false,
    counties: ['CA-MB', 'CA-NL', 'CA-NT', 'CA-NU', 'CA-ON'],
  },
  {
    date: '2026-08-03',
    localName: 'British Columbia Day',
    name: 'British Columbia Day',
    global: false,
    counties: ['CA-BC'],
  },
  {
    date: '2026-08-17',
    localName: 'Gold Cup Parade Day',
    name: 'Gold Cup Parade Day',
    global: false,
    counties: ['CA-PE'],
  },
  {
    date: '2026-08-17',
    localName: 'Discovery Day',
    name: 'Discovery Day',
    global: false,
    counties: ['CA-YT'],
  },
  {
    date: '2026-09-07',
    localName: 'Labour Day',
    name: 'Labour Day',
    global: true,
    counties: null,
  },
  {
    date: '2026-11-11',
    localName: 'Remembrance Day',
    name: 'Remembrance Day',
    global: false,
    counties: ['CA-AB', 'CA-BC', 'CA-NB', 'CA-NT', 'CA-NS', 'CA-NU', 'CA-PE', 'CA-SK', 'CA-YT'],
  },
  {
    date: '2026-12-26',
    localName: 'Boxing Day',
    name: 'Boxing Day',
    global: false,
    counties: ['CA-AB', 'CA-NB', 'CA-NS', 'CA-ON', 'CA-PE'],
  },
];

describe('isHolidayRelevantToSubdivision', () => {
  it('keeps national (global) holidays for BC', () => {
    expect(
      isHolidayRelevantToSubdivision(
        { date: '2026-09-07', localName: 'Labour Day', name: 'Labour Day', global: true },
        'CA-BC'
      )
    ).toBe(true);
  });

  it('keeps BC-specific holidays', () => {
    expect(
      isHolidayRelevantToSubdivision(
        {
          date: '2026-08-03',
          localName: 'British Columbia Day',
          name: 'British Columbia Day',
          global: false,
          counties: ['CA-BC'],
        },
        'CA-BC'
      )
    ).toBe(true);
  });

  it('excludes other-province holidays like Gold Cup Parade Day (PEI)', () => {
    expect(
      isHolidayRelevantToSubdivision(
        {
          date: '2026-08-17',
          localName: 'Gold Cup Parade Day',
          name: 'Gold Cup Parade Day',
          global: false,
          counties: ['CA-PE'],
        },
        'CA-BC'
      )
    ).toBe(false);
  });

  it('excludes Boxing Day which BC does not observe as statutory', () => {
    expect(
      isHolidayRelevantToSubdivision(
        {
          date: '2026-12-26',
          localName: 'Boxing Day',
          name: 'Boxing Day',
          global: false,
          counties: ['CA-AB', 'CA-NB', 'CA-NS', 'CA-ON', 'CA-PE'],
        },
        'CA-BC'
      )
    ).toBe(false);
  });

  it('keeps all holidays when no subdivision is configured', () => {
    expect(
      isHolidayRelevantToSubdivision(
        {
          date: '2026-08-17',
          localName: 'Gold Cup Parade Day',
          name: 'Gold Cup Parade Day',
          global: false,
          counties: ['CA-PE'],
        },
        undefined
      )
    ).toBe(true);
  });
});

describe('filterHolidaysForSubdivision', () => {
  it('returns only national and BC holidays for Vancouver', () => {
    const filtered = filterHolidaysForSubdivision(canadaNationalList, 'CA-BC');

    expect(filtered.map((holiday) => holiday.localName)).toEqual([
      'British Columbia Day',
      'Labour Day',
      'Remembrance Day',
    ]);
  });
});

describe('selectNextUpcomingHoliday', () => {
  it('returns today\'s BC holiday with daysUntil 0', () => {
    const today = new Date('2026-08-03T19:00:00.000Z');
    const holiday = selectNextUpcomingHoliday(
      [
        {
          date: '2026-08-03',
          localName: 'British Columbia Day',
          name: 'British Columbia Day',
          global: false,
          counties: ['CA-BC'],
        },
        { date: '2026-09-07', localName: 'Labour Day', name: 'Labour Day', global: true },
      ],
      britishColumbia,
      today
    );

    expect(holiday).toEqual(
      expect.objectContaining({
        countryCode: 'CA',
        countryName: 'British Columbia',
        name: 'British Columbia Day',
        daysUntil: 0,
      })
    );
  });

  it('skips PEI Gold Cup Parade Day and selects the next BC-relevant holiday', () => {
    const dayAfterCivic = new Date('2026-08-04T04:31:00.000Z');
    const holiday = selectNextUpcomingHoliday(canadaNationalList, britishColumbia, dayAfterCivic);

    expect(holiday).not.toBeNull();
    expect(holiday?.name).toBe('Labour Day');
    expect(holiday?.name).not.toBe('Gold Cup Parade Day');
    expect(holiday?.daysUntil).toBeGreaterThan(0);
  });

  it('skips a past holiday left at the front of a cached Nager response', () => {
    const dayAfterCivic = new Date('2026-08-04T04:31:00.000Z');
    const holiday = selectNextUpcomingHoliday(
      [
        {
          date: '2026-08-03',
          localName: 'British Columbia Day',
          name: 'British Columbia Day',
          global: false,
          counties: ['CA-BC'],
        },
        { date: '2026-09-07', localName: 'Labour Day', name: 'Labour Day', global: true },
      ],
      britishColumbia,
      dayAfterCivic
    );

    expect(holiday?.name).toBe('Labour Day');
    expect(holiday?.daysUntil).toBeGreaterThanOrEqual(0);
  });

  it('never returns a negative daysUntil', () => {
    const dayAfterCivic = new Date('2026-08-04T04:31:00.000Z');
    const holiday = selectNextUpcomingHoliday(canadaNationalList, britishColumbia, dayAfterCivic);

    expect(holiday?.daysUntil).toBeGreaterThanOrEqual(0);
  });

  it('keeps today\'s BC holiday after UTC midnight while still Eastern today', () => {
    const lateEveningEt = new Date('2026-08-04T00:54:00.000Z');
    const holiday = selectNextUpcomingHoliday(
      [
        {
          date: '2026-08-03',
          localName: 'British Columbia Day',
          name: 'British Columbia Day',
          global: false,
          counties: ['CA-BC'],
        },
        { date: '2026-09-07', localName: 'Labour Day', name: 'Labour Day', global: true },
      ],
      britishColumbia,
      lateEveningEt
    );

    expect(holiday?.name).toBe('British Columbia Day');
    expect(holiday?.daysUntil).toBe(0);
  });

  it('returns null when every holiday in the list is in the past', () => {
    const afterAll = new Date('2026-12-27T14:00:00.000Z');
    expect(selectNextUpcomingHoliday(canadaNationalList, britishColumbia, afterAll)).toBeNull();
  });

  it('returns null for an empty list', () => {
    expect(selectNextUpcomingHoliday([], britishColumbia)).toBeNull();
  });

  it('prefers localName when present', () => {
    const holiday = selectNextUpcomingHoliday(
      [{ date: '2026-09-07', localName: 'Fête du Travail', name: 'Labour Day', global: true }],
      britishColumbia,
      new Date('2026-08-04T14:00:00.000Z')
    );

    expect(holiday?.name).toBe('Fête du Travail');
  });
});
