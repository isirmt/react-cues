import { describe, expect, it, vi } from "vitest";
import { animate } from "./actions";
import {
  createAnimationController,
  type AnimationDriver,
} from "./animationController";
import { at } from "./cue";
import { defineTimeline } from "./definition";

describe("createAnimationController", () => {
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

  function createDriver() {
    const sync = vi.fn();
    const dispose = vi.fn();

    const driver: AnimationDriver = {
      sync,
      dispose,
    };

    return {
      driver,
      sync,
      dispose,
    };
  }

  it("sends resolved clips to the driver", () => {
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

    const { driver, sync } = createDriver();

    const controller = createAnimationController(definition, driver);

    controller.update(4750);

    expect(sync).toHaveBeenCalledOnce();
    expect(sync).toHaveBeenCalledWith([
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

  it("rebuilds clip positions when moving backward", () => {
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

    const { driver, sync } = createDriver();

    const controller = createAnimationController(definition, driver);

    controller.update(4750);
    controller.update(4250);

    expect(sync).toHaveBeenNthCalledWith(2, [
      {
        cueIndex: 0,
        startTime: 4000,
        action: firstAction,
        position: {
          phase: "active",
          localTime: 250,
        },
      },
      {
        cueIndex: 1,
        startTime: 4500,
        action: secondAction,
        position: {
          phase: "before",
          localTime: null,
        },
      },
    ]);
  });

  it("sends an empty list when no animation cues exist", () => {
    const definition = defineTimeline({
      initialState: {},
      cues: [],
    });

    const { driver, sync } = createDriver();

    const controller = createAnimationController(definition, driver);

    controller.update(0);

    expect(sync).toHaveBeenCalledWith([]);
  });

  it("disposes the driver only once", () => {
    const definition = defineTimeline({
      initialState: {},
      cues: [],
    });

    const { driver, sync, dispose } = createDriver();

    const controller = createAnimationController(definition, driver);

    controller.dispose();
    controller.dispose();
    controller.update(0);

    expect(dispose).toHaveBeenCalledOnce();
    expect(sync).not.toHaveBeenCalled();
  });
});
