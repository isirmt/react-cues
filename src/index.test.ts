import { describe, expect, it } from "vitest";
import { ManualClock, AnimationFrameClock } from "./index";

describe("package exports", () => {
  it("exports ManualClock", () => {
    const clock = new ManualClock();
    expect(clock).toBeInstanceOf(ManualClock);
    expect(clock.now()).toBe(0);
  });

  it("exports AnimationFrameClock", () => {
    const clock = new AnimationFrameClock();
    expect(clock).toBeInstanceOf(AnimationFrameClock);
  });
});
