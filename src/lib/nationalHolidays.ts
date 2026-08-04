import type { UpcomingHoliday } from '@/lib/weather';
import { getDaysUntilDateOnly } from '@/lib/calendarDate';
import { TEAM_LOCATIONS } from '@/lib/teamLocations';

export type NagerHoliday = {
  date: string;
  localName: string;
  name: string;
};

type InternationalCountry = {
  countryCode: Exclude<(typeof TEAM_LOCATIONS)[number]['countryCode'], 'US'>;
  countryName: string;
};

function getInternationalTeamCountries(): InternationalCountry[] {
  const countries = new Map<string, string>();

  for (const location of TEAM_LOCATIONS) {
    if (location.countryCode !== 'US') {
      countries.set(location.countryCode, location.countryName);
    }
  }

  return [...countries.entries()].map(([countryCode, countryName]) => ({
    countryCode: countryCode as InternationalCountry['countryCode'],
    countryName,
  }));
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
 * Pick the soonest holiday that is today or in the future (Eastern calendar).
 * Skips stale entries that can linger at the front of a cached Nager response.
 */
export function selectNextUpcomingHoliday(
  holidays: NagerHoliday[],
  country: Pick<InternationalCountry, 'countryCode' | 'countryName'>,
  fromDate: Date = new Date()
): UpcomingHoliday | null {
  const nextHoliday = holidays.find((holiday) => getDaysUntilDateOnly(holiday.date, fromDate) >= 0);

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
