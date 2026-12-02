import { CLUB_TIMEZONE } from "@/lib/format";

/** Tag und Monat eines festen Mitgliedschaftszeitraums, ohne Jahr. */
export type SeasonMonthDay = {
  seasonStartMonth: number;
  seasonStartDay: number;
  seasonEndMonth: number;
  seasonEndDay: number;
};

const MONTH_LENGTH = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function seasonFromPlan(plan: {
  seasonStartMonth?: number | null;
  seasonStartDay?: number | null;
  seasonEndMonth?: number | null;
  seasonEndDay?: number | null;
}): SeasonMonthDay | null {
  const {
    seasonStartMonth,
    seasonStartDay,
    seasonEndMonth,
    seasonEndDay,
  } = plan;
  if (
    seasonStartMonth == null ||
    seasonStartDay == null ||
    seasonEndMonth == null ||
    seasonEndDay == null
  ) {
    return null;
  }
  if (
    !isValidSeasonMonthDay(seasonStartMonth, seasonStartDay) ||
    !isValidSeasonMonthDay(seasonEndMonth, seasonEndDay)
  ) {
    return null;
  }
  return {
    seasonStartMonth,
    seasonStartDay,
    seasonEndMonth,
    seasonEndDay,
  };
}

/** 29.2. ist erlaubt und fällt in Jahren ohne Schaltjahr auf den 28.2. */
export function isValidSeasonMonthDay(month: number, day: number) {
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1) return false;
  return day <= MONTH_LENGTH[month];
}

export function formatSeasonRange(season: SeasonMonthDay) {
  return `${season.seasonStartDay}.${season.seasonStartMonth}.–${season.seasonEndDay}.${season.seasonEndMonth}.`;
}

export type SeasonPeriod = {
  periodStart: Date;
  periodEnd: Date;
};

/**
 * Zeitraum, der `now` enthält. Liegt `now` in einer Lücke (Saison schon vorbei),
 * gilt der nächste Zeitraum.
 */
export function seasonPeriodFor(now: Date, season: SeasonMonthDay): SeasonPeriod {
  const year = clubCivil(now).year;
  const thisYearStart = seasonStartInstant(year, season);
  const anchorStart =
    thisYearStart.getTime() <= now.getTime()
      ? thisYearStart
      : seasonStartInstant(year - 1, season);
  const end = seasonEndForStart(anchorStart, season);
  if (now.getTime() <= end.getTime()) {
    return { periodStart: anchorStart, periodEnd: end };
  }
  const nextStart = seasonStartInstant(clubCivil(anchorStart).year + 1, season);
  return {
    periodStart: nextStart,
    periodEnd: seasonEndForStart(nextStart, season),
  };
}

/** Nächster Zeitraum nach dem Ende der laufenden Periode. */
export function nextSeasonPeriod(
  currentPeriodEnd: Date,
  season: SeasonMonthDay,
): SeasonPeriod {
  const after = new Date(currentPeriodEnd.getTime() + 1);
  let year = clubCivil(after).year;
  let periodStart = seasonStartInstant(year, season);
  if (periodStart.getTime() < after.getTime()) {
    year += 1;
    periodStart = seasonStartInstant(year, season);
  }
  return {
    periodStart,
    periodEnd: seasonEndForStart(periodStart, season),
  };
}

function seasonStartInstant(year: number, season: SeasonMonthDay) {
  const day = clampDay(year, season.seasonStartMonth, season.seasonStartDay);
  return clubDayStart(year, season.seasonStartMonth, day);
}

function seasonEndForStart(periodStart: Date, season: SeasonMonthDay) {
  const startYear = clubCivil(periodStart).year;
  let end = seasonEndInstant(startYear, season);
  if (end.getTime() <= periodStart.getTime()) {
    end = seasonEndInstant(startYear + 1, season);
  }
  return end;
}

function seasonEndInstant(year: number, season: SeasonMonthDay) {
  const day = clampDay(year, season.seasonEndMonth, season.seasonEndDay);
  return clubDayEnd(year, season.seasonEndMonth, day);
}

function clampDay(year: number, month: number, day: number) {
  return Math.min(day, daysInMonth(year, month));
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function clubCivil(instant: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: value("year"), month: value("month"), day: value("day") };
}

function timeZoneOffsetMs(instant: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIMEZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const hour = value("hour") === 24 ? 0 : value("hour");
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    hour,
    value("minute"),
    value("second"),
  );
  return asUtc - instant.getTime();
}

/** Tagesbeginn in Europe/Rome. */
function clubDayStart(year: number, month: number, day: number) {
  const iso = civilIso(year, month, day);
  const utcMidnight = new Date(`${iso}T00:00:00.000Z`);
  const offset = timeZoneOffsetMs(utcMidnight);
  const start = new Date(utcMidnight.getTime() - offset);
  const offsetAtStart = timeZoneOffsetMs(start);
  if (offsetAtStart !== offset) {
    return new Date(utcMidnight.getTime() - offsetAtStart);
  }
  return start;
}

/** Ende des Kalendertags in Europe/Rome (inklusive). */
function clubDayEnd(year: number, month: number, day: number) {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const [nextYear, nextMonth, nextDay] = next
    .toISOString()
    .slice(0, 10)
    .split("-")
    .map(Number);
  return new Date(clubDayStart(nextYear, nextMonth, nextDay).getTime() - 1);
}

function civilIso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
