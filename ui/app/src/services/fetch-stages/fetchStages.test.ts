import { describe, expect, it } from "vitest";
import { getClassificationRefetchInterval } from "@/services/fetch-stages/fetchStages";
import { EVENT_STATUS } from "@/utils/event";

describe("getClassificationRefetchInterval", () => {
  it("polls a started event every 5 seconds", () => {
    expect(getClassificationRefetchInterval(EVENT_STATUS.STARTED)).toBe(5_000);
  });

  it("keeps polling an event with no scores yet so its first score shows up", () => {
    expect(getClassificationRefetchInterval(EVENT_STATUS.CREATED)).toBe(30_000);
  });

  it("stops polling a finished event", () => {
    expect(getClassificationRefetchInterval(EVENT_STATUS.FINISHED)).toBe(false);
    expect(getClassificationRefetchInterval(undefined)).toBe(false);
  });
});
