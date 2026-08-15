import { afterEach, describe, expect, it, vi } from "vitest";
import { AnimationFrameClock } from "./animationFrameClock";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AnimationFrameClock", () => {
  it("returns the current performance time", () => {
    const now = vi.fn(() => 123.45);

    vi.stubGlobal("performance", {
      now,
    });

    const clock = new AnimationFrameClock();

    expect(clock.now()).toBe(123.45);
    expect(now).toHaveBeenCalledTimes(1);
  });

  it("requests an animation frame and runs the tick callback", () => {
    let scheduledCallback:
      | FrameRequestCallback
      | undefined;

    const requestFrame = vi.fn(
      (
        callback: FrameRequestCallback,
      ): number => {
        scheduledCallback = callback;
        return 42;
      },
    );

    vi.stubGlobal(
      "requestAnimationFrame",
      requestFrame,
    );

    const tick = vi.fn();
    const clock = new AnimationFrameClock();

    clock.requestTick(tick);

    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(tick).not.toHaveBeenCalled();

    if (scheduledCallback === undefined) {
      throw new Error(
        "animation frame callback was not scheduled",
      );
    }

    scheduledCallback(16);

    expect(tick).toHaveBeenCalledTimes(1);
    expect(tick).toHaveBeenCalledWith();
  });

  it("returns a function that cancels the requested frame", () => {
    const requestFrame = vi.fn(
      (
        _callback: FrameRequestCallback,
      ): number => 73,
    );

    const cancelFrame = vi.fn(
      (_frameId: number): void => {},
    );

    vi.stubGlobal(
      "requestAnimationFrame",
      requestFrame,
    );
    vi.stubGlobal(
      "cancelAnimationFrame",
      cancelFrame,
    );

    const clock = new AnimationFrameClock();

    const cancelTick = clock.requestTick(
      vi.fn(),
    );

    expect(cancelFrame).not.toHaveBeenCalled();

    cancelTick();

    expect(cancelFrame).toHaveBeenCalledTimes(1);
    expect(cancelFrame).toHaveBeenCalledWith(73);
  });
});
