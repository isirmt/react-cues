import { describe, expect, it } from "vitest";
import { resolveAnimationClipPosition } from "./animationClip";

describe("resolveAnimationClipPosition", () => {
  const startTime = 4000;
  const duration = 500;

  it("resolves a time before the clip", () => {
    expect(resolveAnimationClipPosition(3999, startTime, duration)).toEqual({
      phase: "before",
      localTime: null,
    });
  });

  it("resolves the start of the clip", () => {
    expect(resolveAnimationClipPosition(4000, startTime, duration)).toEqual({
      phase: "active",
      localTime: 0,
    });
  });

  it("resolves a time inside the clip", () => {
    expect(resolveAnimationClipPosition(4250, startTime, duration)).toEqual({
      phase: "active",
      localTime: 250,
    });
  });

  it("resolves the exact end of the clip", () => {
    expect(resolveAnimationClipPosition(4500, startTime, duration)).toEqual({
      phase: "active",
      localTime: 500,
    });
  });

  it("resolves a time after the clip", () => {
    expect(resolveAnimationClipPosition(4501, startTime, duration)).toEqual({
      phase: "after",
      localTime: 500,
    });
  });
});
