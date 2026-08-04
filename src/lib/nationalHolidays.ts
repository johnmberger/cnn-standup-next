import type { UpcomingHoliday } from '@/lib/weather';
import { getDaysUntilDateOnly } from '@/lib/calendarDate';
import { TEAM_LOCATIONS } from '@/lib/teamLocations';

export type NagerHoliday = {
  date: string;
  localName: string;
  name: string;
  global?: boolean;
  counties?: string[] | null;
};

type InternationalCountry = {
  countryCode: Exclude<(typeof TEAM_LOCATIONS)[number]['countryCode'], 'US'>;
  countryName: string;
  /** ISO 3166-2 subdivision to scope provincial holidays (e.g. CA-BC for Vancouver). */
  subdivisionCode?: string;
};

/** Team is in Vancouver — only national + BC holidays, not other provinces. */
const CANADA_SUBDIVISION = 'CA-BC';

function getInternationalTeamCountries(): InternationalCountry[] {
  const countries = new Map<string, InternationalCountry>();

  for (const location of TEAM_LOCATIONS) {
    if (location.countryCode === 'US' || countries.has(location.countryCode)) {
      continue;
    }

    if (location.countryCode === 'CA') {
      countries.set(location.countryCode, {
        countryCode: 'CA',
        countryName: 'British Columbia',
        subdivisionCode: CANADA_SUBDIVISION,
      });
      continue;
    }

    countries.set(location.countryCode, {
      countryCode: location.countryCode,
      countryName: location.countryName,
    });
  }

  return [...countries.values()];
}

function formatHolidayDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Keep national holidays plus holidays observed in the team's subdivision.
 * Without a subdivision, all holidays for the country are kept.
 */
export function isHolidayRelevantToSubdivision(
  holiday: NagerHoliday,
  subdivisionCode?: string
): boolean {
  if (!subdivisionCode) {
    return true;
  }

  if (holiday.global) {
    return true;
  }

  return holiday.counties?.includes(subdivisionCode) ?? false;
}

export function filterHolidaysForSubdivision(
  holidays: NagerHoliday[],
  subdivisionCode?: string
): NagerHoliday[] {
  return holidays.filter((holiday) => isHolidayRelevantToSubdivision(holiday, subdivisionCode));
}

/**
 * Pick the soonest holiday that is today or in the future (Eastern calendar).
 * Skips stale entries that can linger at the front of a cached Nager response.
 */
export function selectNextUpcomingHoliday(
  holidays: NagerHoliday[],
  country: Pick<InternationalCountry, 'countryCode' | 'countryName' | 'subdivisionCode'>,
  fromDate: Date = new Date()
): UpcomingHoliday | null {
  const relevantHolidays = filterHolidaysForSubdivision(holidays, country.subdivisionCode);
  const nextHoliday = relevantHolidays.find(
    (holiday) => getDaysUntilDateOnly(holiday.date, fromDate) >= 0
  );

  if (!nextHoliday) {
    return null;
  }

  return {
    countryCode: country.countryCode,
    countryName: country.countryName,
    name: nextHoliday.localName || nextHoliday.name,
    dateLabel: formatHolidayDate(nextHoliday.date),
    daysUntil: getDaysUntilDateOnly(nextHoliday.date, fromDate),
  };
}

async function fetchNextHoliday(
  country: InternationalCountry,
  fromDate: Date = new Date()
): Promise<UpcomingHoliday | null> {
  const response = await fetch(
    `https://date.nager.at/api/v3/NextPublicHolidays/${country.countryCode}`,
    { next: { revalidate: 86400 } }
  );

  if (!response.ok) {
    return null;
  }

  const holidays = (await response.json()) as NagerHoliday[];
  return selectNextUpcomingHoliday(holidays, country, fromDate);
}

export async function fetchUpcomingInternationalHolidays(
  fromDate: Date = new Date()
): Promise<UpcomingHoliday[]> {
  const holidays = await Promise.all(
    getInternationalTeamCountries().map((country) => fetchNextHoliday(country, fromDate))
  );

  return holidays.filter((holiday): holiday is UpcomingHoliday => holiday !== null);
}
