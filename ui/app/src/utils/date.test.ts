import { describe, expect, it } from "vitest";
import {
  formatOptionalDate,
  formatStageDateRange,
  formatUtcDateOnly,
} from "@/utils/date";

const day = (year: number, month: number, date: number) =>
  Date.UTC(year, month - 1, date);

describe("date formatting", () => {
  it("names the month so day and month cannot be swapped", () => {
    expect(formatUtcDateOnly(day(2026, 10, 24))).toBe("Oct 24, 2026");
  });

  it("shows a single date for a one-day range", () => {
    expect(formatStageDateRange(day(2026, 12, 12), day(2026, 12, 12))).toBe(
      "Dec 12, 2026",
    );
  });

  it("writes the shared month and year only once", () => {
    expect(formatStageDateRange(day(2026, 10, 24), day(2026, 10, 27))).toMatch(
      /^Oct 24\s–\s27, 2026$/,
    );
  });

  it("keeps the start date when the range is reversed", () => {
    expect(formatStageDateRange(day(2026, 10, 27), day(2026, 10, 24))).toBe(
      "Oct 27, 2026",
    );
  });

  it("says there is no date when there is none", () => {
    expect(formatOptionalDate(0)).toBe("COMMON.DATE.NO_DATE");
    expect(formatOptionalDate(undefined)).toBe("COMMON.DATE.NO_DATE");
  });
});
