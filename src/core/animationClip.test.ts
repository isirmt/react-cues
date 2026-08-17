import { describe, expect, it, vi } from "vitest";
import { animate, effect, set } from "./actions";
import { at } from "./cue";
import { defineTimeline } from "./definition";
import {
  resolveAnimationClipPosition,
  resolveAnimationClipsAt,
} from "./animationClip";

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

describe("resolveAnimationClipsAt", () => {
  const firstFrames: readonly Keyframe[] = [
    {
      transform: "translateY(0)",
    },
    {
      transform: "translateY(-40px)",
    },
  ];

  const secondFrames: readonly Keyframe[] = [
    {
      transform: "translateY(-40px)",
    },
    {
      transform: "translate(80px, -40px)",
    },
  ];

  it("resolves sequential clips on the same target", () => {
    const firstAction = animate("sparkle", firstFrames, {
      duration: 500,
    });

    const secondAction = animate("sparkle", secondFrames, {
      duration: 500,
    });

    const definition = defineTimeline({
      initialState: {},
      cues: [at(4000, firstAction), at(4500, secondAction)],
    });

    expect(resolveAnimationClipsAt(definition, 4750)).toEqual([
      {
        cueIndex: 0,
        startTime: 4000,
        action: firstAction,
        position: {
          phase: "after",
          localTime: 500,
        },
      },
      {
        cueIndex: 1,
        startTime: 4500,
        action: secondAction,
        position: {
          phase: "active",
          localTime: 250,
        },
      },
    ]);
  });

  it("resolves clips before their start time", () => {
    const action = animate("sparkle", firstFrames, {
      duration: 500,
    });

    const definition = defineTimeline({
      initialState: {},
      cues: [at(4000, action)],
    });

    expect(resolveAnimationClipsAt(definition, 3000)).toEqual([
      {
        cueIndex: 0,
        startTime: 4000,
        action,
        position: {
          phase: "before",
          localTime: null,
        },
      },
    ]);
  });

  it("ignores state and effect actions", () => {
    const run = vi.fn();

    const animationAction = animate(
      "background",
      [{ opacity: 0 }, { opacity: 1 }],
      {
        duration: 500,
      },
    );

    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      cues: [
        at(100, set("visible", true)),
        at(200, animationAction),
        at(300, effect(run)),
      ],
    });

    expect(resolveAnimationClipsAt(definition, 250)).toEqual([
      {
        cueIndex: 1,
        startTime: 200,
        action: animationAction,
        position: {
          phase: "active",
          localTime: 50,
        },
      },
    ]);

    expect(run).not.toHaveBeenCalled();
  });

  it("clamps times to the timeline range", () => {
    const action = animate("background", [{ opacity: 0 }, { opacity: 1 }], {
      duration: 500,
    });

    const definition = defineTimeline({
      initialState: {},
      duration: 1000,
      cues: [at(200, action)],
    });

    expect(resolveAnimationClipsAt(definition, -100)[0]?.position).toEqual({
      phase: "before",
      localTime: null,
    });

    expect(resolveAnimationClipsAt(definition, 2000)[0]?.position).toEqual({
      phase: "after",
      localTime: 500,
    });
  });
});
