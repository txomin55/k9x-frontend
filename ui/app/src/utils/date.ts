import { getCurrentLocale, translate } from "@/stores/i18n/i18n";

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (key: string, options: Intl.DateTimeFormatOptions) => {
  const locale = getCurrentLocale();
  const cacheKey = `${locale}|${key}`;
  let formatter = formatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatters.set(cacheKey, formatter);
  }
  return formatter;
};

const dateFormatter = () =>
  formatterFor("date", { dateStyle: "medium", timeZone: "UTC" });

export function formatUtcDateOnly(timestamp: number) {
  return dateFormatter().format(timestamp);
}

export function formatOptionalDate(timestamp: number | null | undefined) {
  if (!timestamp) return translate("COMMON.DATE.NO_DATE");
  return formatUtcDateOnly(timestamp);
}

export function formatStageDateRange(dateFrom: number, dateTo: number) {
  if (dateTo < dateFrom) return formatUtcDateOnly(dateFrom);
  return dateFormatter().formatRange(dateFrom, dateTo);
}

export function formatMonthYear(timestamp: number) {
  return formatterFor("month-year", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(timestamp);
}

export function formatDateTime(timestamp: number) {
  return formatterFor("date-time", {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(timestamp);
}

export function toUndefinedIfBlank(value: string) {
  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue : undefined;
}

export function parseOptionalNumber(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return undefined;

  const parsedValue = Number(trimmedValue);

  return Number.isFinite(parsedValue) ? parsedValue : undefined;
}

export function toDateInputValue(timestamp: number) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function parseDateInputValue(value: string, fallback: number) {
  if (!value) return fallback;
  return new Date(`${value}T00:00:00Z`).getTime();
}

export function parseTimestampParam(value: string, fallback: number) {
  const timestamp = Number(value);
  if (!value || !Number.isFinite(timestamp)) return fallback;
  return timestamp;
}

export const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;

export function defaultStagesDateRange() {
  const now = new Date();
  return {
    from: Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - 1,
      now.getUTCDate(),
    ),
    to: Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, now.getUTCDate()),
  };
}

export function tomorrow() {
  return Date.now() + ONE_DAY_IN_MS;
}

export function oneWeekBefore(timestamp: number) {
  return timestamp - 7 * ONE_DAY_IN_MS;
}

export function defaultEnrollmentDeadline(stageDateFrom: number) {
  return Math.min(
    stageDateFrom - ONE_DAY_IN_MS,
    Math.max(oneWeekBefore(stageDateFrom), Date.now()),
  );
}

export function oneWeekFromNow() {
  return Date.now() + 7 * ONE_DAY_IN_MS;
}
