import { describe, expect, it } from "vitest";
import { canSeeCompetitorScores, EVENT_STATUS } from "@/utils/event";
import { STAGE_STATUS } from "@/utils/stage";

describe("canSeeCompetitorScores", () => {
  it("shows scores once the event has started or finished", () => {
    expect(canSeeCompetitorScores(EVENT_STATUS.STARTED)).toBe(true);
    expect(canSeeCompetitorScores(EVENT_STATUS.FINISHED)).toBe(true);
  });

  it("shows scores for an unscored event whose stage is under way", () => {
    expect(
      canSeeCompetitorScores(EVENT_STATUS.CREATED, STAGE_STATUS.TO_START),
    ).toBe(true);
    expect(
      canSeeCompetitorScores(EVENT_STATUS.CREATED, STAGE_STATUS.STARTED),
    ).toBe(true);
  });

  it("hides scores before the stage day arrives", () => {
    expect(
      canSeeCompetitorScores(EVENT_STATUS.CREATED, STAGE_STATUS.CREATED),
    ).toBe(false);
    expect(canSeeCompetitorScores(EVENT_STATUS.CREATED)).toBe(false);
    expect(
      canSeeCompetitorScores(EVENT_STATUS.DRAFT, STAGE_STATUS.TO_START),
    ).toBe(false);
  });
});
