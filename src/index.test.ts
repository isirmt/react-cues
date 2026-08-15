import { describe, expect, it } from "vitest";
import { ManualClock } from "./index";

describe("ManualClock", () => {
  it("exports ManualClock", () => {
    const clock = new ManualClock();
    expect(clock).toBeInstanceOf(ManualClock);
    expect(clock.now()).toBe(0);
  });
});
