import { describe, expect, it, vi } from "vitest";
import { ManualClock } from "./manualClock";

describe("ManualClock", () => {
  it("starts at zero", () => {
    const clock = new ManualClock();
    expect(clock.now()).toBe(0);
  });

  it("advances the current time", () => {
    const clock = new ManualClock();

    clock.advance(500);
    clock.advance(250);

    expect(clock.now()).toBe(750);
  });

  it("runs a scheduled callback once on the next advance", () => {
    const clock = new ManualClock();
    const callback = vi.fn();

    clock.requestTick(callback);

    clock.advance(16);
    clock.advance(16);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("updates the time before running callbacks", () => {
    const clock = new ManualClock();
    let observedTime = 0;

    clock.requestTick(() => {
      observedTime = clock.now();
    });

    clock.advance(500);
    expect(observedTime).toBe(500);
  });

  it("does not run a cancelled callback", () => {
    const clock = new ManualClock();
    const callback = vi.fn();

    const cancel = clock.requestTick(callback);
    cancel();

    clock.advance(16);

    expect(callback).not.toHaveBeenCalled();
  });

  it("defers callbacks scheduled during a tick until the next advance", () => {
    const clock = new ManualClock();
    const secondCallback = vi.fn();

    clock.requestTick(() => {
      clock.requestTick(secondCallback);
    });

    clock.advance(16);

    expect(secondCallback).not.toHaveBeenCalled();

    clock.advance(16);

    expect(secondCallback).toHaveBeenCalledOnce();
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid advance value: %s",
    (milliseconds) => {
      const clock = new ManualClock();

      expect(() => clock.advance(milliseconds)).toThrow(RangeError);
      expect(clock.now()).toBe(0);
    },
  );
});
