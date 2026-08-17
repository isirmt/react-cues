// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { animate } from "../core/actions";
import type {
  AnimationClipPosition,
  ResolvedAnimationClip,
} from "../core/animationClip";
import {
  createWaapiAnimationDriver,
  type WaapiAnimationHandle,
} from "./driver";

class FakeAnimation implements WaapiAnimationHandle {
  currentTime: Animation["currentTime"] = null;
  readonly pause = vi.fn();
  readonly cancel = vi.fn();
}

describe("createWaapiAnimationDriver", () => {
  const keyframes: readonly Keyframe[] = [
    {
      transform: "translateY(0)",
      opacity: 0,
    },
    {
      transform: "translateY(-40px)",
      opacity: 1,
    },
  ];

  const action = animate("sparkle", keyframes, {
    duration: 500,
    easing: "ease-out",
  });

  function createClip(position: AnimationClipPosition): ResolvedAnimationClip {
    return {
      cueIndex: 0,
      startTime: 4000,
      action,
      position,
    };
  }

  function createFactory() {
    const animations: FakeAnimation[] = [];

    const createAnimation = vi.fn(
      (
        _element: Element,
        _keyframes: readonly Keyframe[],
        _options: KeyframeAnimationOptions,
      ): WaapiAnimationHandle => {
        const animation = new FakeAnimation();

        animations.push(animation);
        return animation;
      },
    );

    function getAnimation(index: number): FakeAnimation {
      const animation = animations[index];

      if (animation === undefined) {
        throw new Error(`Animation ${index} was not created`);
      }

      return animation;
    }

    return {
      animations,
      createAnimation,
      getAnimation,
    };
  }

  it("creates a paused animation and applies its local time", () => {
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    driver.registerTarget("sparkle", element);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 250,
      }),
    ]);

    const animation = getAnimation(0);

    expect(createAnimation).toHaveBeenCalledWith(element, keyframes, {
      duration: 500,
      easing: "ease-out",
      fill: "both",
    });

    expect(animation.pause).toHaveBeenCalledOnce();
    expect(animation.currentTime).toBe(250);
  });

  it("reuses the animation during subsequent updates", () => {
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    driver.registerTarget("sparkle", element);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 100,
      }),
    ]);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 300,
      }),
    ]);

    expect(createAnimation).toHaveBeenCalledOnce();
    expect(getAnimation(0).currentTime).toBe(300);
  });

  it("caches clip positions until the target is registered", () => {
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    driver.sync([
      createClip({
        phase: "active",
        localTime: 250,
      }),
    ]);

    expect(createAnimation).not.toHaveBeenCalled();

    driver.registerTarget("sparkle", element);

    expect(createAnimation).toHaveBeenCalledOnce();
    expect(getAnimation(0).currentTime).toBe(250);
  });

  it("cancels the animation when seeking before the clip", () => {
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    driver.registerTarget("sparkle", element);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 250,
      }),
    ]);

    const firstAnimation = getAnimation(0);

    driver.sync([
      createClip({
        phase: "before",
        localTime: null,
      }),
    ]);

    expect(firstAnimation.cancel).toHaveBeenCalledOnce();

    driver.sync([
      createClip({
        phase: "active",
        localTime: 100,
      }),
    ]);

    expect(createAnimation).toHaveBeenCalledTimes(2);
    expect(getAnimation(1).currentTime).toBe(100);
  });

  it("recreates animations when a target is replaced", () => {
    const firstElement = document.createElement("div");
    const secondElement = document.createElement("div");

    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    const unregisterFirst = driver.registerTarget("sparkle", firstElement);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 250,
      }),
    ]);

    const firstAnimation = getAnimation(0);

    const unregisterSecond = driver.registerTarget("sparkle", secondElement);

    expect(firstAnimation.cancel).toHaveBeenCalledOnce();
    expect(createAnimation).toHaveBeenCalledTimes(2);
    expect(getAnimation(1).currentTime).toBe(250);

    expect(unregisterFirst()).toBe(false);
    expect(getAnimation(1).cancel).not.toHaveBeenCalled();

    expect(unregisterSecond()).toBe(true);
    expect(getAnimation(1).cancel).toHaveBeenCalledOnce();
  });

  it("cancels animations and ignores updates after disposal", () => {
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const driver = createWaapiAnimationDriver({
      createAnimation,
    });

    driver.registerTarget("sparkle", element);

    driver.sync([
      createClip({
        phase: "active",
        localTime: 250,
      }),
    ]);

    const animation = getAnimation(0);

    driver.dispose();
    driver.dispose();

    expect(animation.cancel).toHaveBeenCalledOnce();

    driver.sync([
      createClip({
        phase: "active",
        localTime: 300,
      }),
    ]);

    const unregister = driver.registerTarget(
      "sparkle",
      document.createElement("div"),
    );

    expect(unregister()).toBe(false);
    expect(createAnimation).toHaveBeenCalledOnce();
  });
});
