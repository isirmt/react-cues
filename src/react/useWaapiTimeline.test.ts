// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { animate } from "../core/actions";
import { at } from "../core/cue";
import { defineTimeline } from "../core/definition";
import { ManualClock } from "../core/manualClock";
import type { WaapiAnimationHandle } from "../waapi/driver";
import { useWaapiTimeline } from "./useWaapiTimeline";

class FakeAnimation implements WaapiAnimationHandle {
  currentTime: Animation["currentTime"] = null;
  readonly pause = vi.fn();
  readonly cancel = vi.fn();
}

const keyframes: readonly Keyframe[] = [
  {
    opacity: 0,
    transform: "translateY(20px)",
  },
  {
    opacity: 1,
    transform: "translateY(0)",
  },
];

function createDefinition(startTime: number) {
  return defineTimeline({
    initialState: {},
    duration: startTime + 500,
    cues: [
      at(
        startTime,
        animate("sparkle", keyframes, {
          duration: 500,
          easing: "ease-out",
        }),
      ),
    ],
  });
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
    createAnimation,
    getAnimation,
  };
}

describe("useWaapiTimeline", () => {
  it("applies the initial animation position when the target mounts", () => {
    const definition = createDefinition(0);
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const { result } = renderHook(() =>
      useWaapiTimeline(definition, {
        waapi: {
          createAnimation,
        },
      }),
    );

    const ref = result.current.bind<HTMLDivElement>("sparkle");

    act(() => {
      ref(element);
    });

    const animation = getAnimation(0);

    expect(createAnimation).toHaveBeenCalledWith(element, keyframes, {
      duration: 500,
      easing: "ease-out",
      fill: "both",
    });

    expect(animation.pause).toHaveBeenCalledOnce();
    expect(animation.currentTime).toBe(0);
  });

  it("applies the local animation time when the timeline seeks", () => {
    const definition = createDefinition(100);
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const { result } = renderHook(() =>
      useWaapiTimeline(definition, {
        waapi: {
          createAnimation,
        },
      }),
    );

    const ref = result.current.bind<HTMLDivElement>("sparkle");

    act(() => {
      ref(element);
    });

    expect(createAnimation).not.toHaveBeenCalled();

    act(() => {
      result.current.timeline.seek(350);
    });

    expect(createAnimation).toHaveBeenCalledOnce();
    expect(getAnimation(0).currentTime).toBe(250);
  });

  it("keeps refs stable and unregisters targets when they unmount", () => {
    const definition = createDefinition(0);
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const { result, rerender } = renderHook(() =>
      useWaapiTimeline(definition, {
        waapi: {
          createAnimation,
        },
      }),
    );

    const firstRef = result.current.bind<HTMLDivElement>("sparkle");

    rerender();

    const secondRef = result.current.bind<HTMLDivElement>("sparkle");

    expect(secondRef).toBe(firstRef);

    act(() => {
      firstRef(element);
    });

    const animation = getAnimation(0);

    act(() => {
      firstRef(null);
    });

    expect(animation.cancel).toHaveBeenCalledOnce();
  });

  it("warns when binding a target missing from the definition", () => {
    const definition = createDefinition(0);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useWaapiTimeline(definition));

    result.current.bind("missing");
    result.current.bind("missing");

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      '[@isirmt/react-cues] bind("missing") does not match any animation target in the timeline definition.',
    );

    warn.mockRestore();
  });

  it("does not warn when binding a defined animation target", () => {
    const definition = createDefinition(0);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useWaapiTimeline(definition));

    result.current.bind("sparkle");

    expect(warn).not.toHaveBeenCalled();

    warn.mockRestore();
  });

  it("does not warn about missing targets in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    const definition = createDefinition(0);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useWaapiTimeline(definition));

    result.current.bind("missing");

    expect(warn).not.toHaveBeenCalled();

    warn.mockRestore();
    vi.unstubAllEnvs();
  });

  it("passes the initial loop option to the timeline", () => {
    const definition = createDefinition(0);

    const { result } = renderHook(() =>
      useWaapiTimeline(definition, {
        loop: true,
      }),
    );

    expect(result.current.timeline.loop).toBe(true);
  });

  it("applies the looped local time to WAAPI animations", () => {
    const definition = createDefinition(0);
    const clock = new ManualClock();
    const element = document.createElement("div");
    const { createAnimation, getAnimation } = createFactory();

    const { result } = renderHook(() =>
      useWaapiTimeline(definition, {
        clock,
        loop: true,
        waapi: {
          createAnimation,
        },
      }),
    );

    const ref = result.current.bind<HTMLDivElement>("sparkle");

    act(() => {
      ref(element);
    });

    act(() => {
      result.current.timeline.play();
      clock.advance(750);
    });

    expect(result.current.timeline.currentTime).toBe(250);
    expect(getAnimation(0).currentTime).toBe(250);
  });
});
