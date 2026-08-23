import { describe, expect, it, vi } from "vitest";
import { ManualClock } from "./manualClock";
import { PlaybackRateClock } from "./playbackRateClock";

describe("PlaybackRateClock", () => {
  it("uses normal playback speed by default", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock);

    sourceClock.advance(500);

    expect(clock.now()).toBe(500);
    expect(clock.playbackRate).toBe(1);
  });

  it("scales elapsed time by the playback rate", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock, 2);

    sourceClock.advance(250);

    expect(clock.now()).toBe(500);
  });

  it("supports playback rates below one", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock, 0.5);

    sourceClock.advance(500);

    expect(clock.now()).toBe(250);
  });

  it("changes the playback rate without jumping in time", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock);

    sourceClock.advance(100);

    expect(clock.now()).toBe(100);

    clock.setPlaybackRate(2);

    expect(clock.now()).toBe(100);

    sourceClock.advance(50);

    expect(clock.now()).toBe(200);

    clock.setPlaybackRate(0.5);

    expect(clock.now()).toBe(200);

    sourceClock.advance(100);

    expect(clock.now()).toBe(250);
  });

  it("delegates tick requests to the source clock", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock, 2);
    const callback = vi.fn();

    clock.requestTick(callback);

    sourceClock.advance(16);

    expect(callback).toHaveBeenCalledOnce();
    expect(clock.now()).toBe(32);
  });

  it("allows a requested tick to be cancelled", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock);
    const callback = vi.fn();

    const cancel = clock.requestTick(callback);

    cancel();
    sourceClock.advance(16);

    expect(callback).not.toHaveBeenCalled();
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid initial playback rate: %s",
    (playbackRate) => {
      const sourceClock = new ManualClock();

      expect(() => new PlaybackRateClock(sourceClock, playbackRate)).toThrow(
        RangeError,
      );
    },
  );

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid updated playback rate: %s",
    (playbackRate) => {
      const sourceClock = new ManualClock();
      const clock = new PlaybackRateClock(sourceClock);

      expect(() => {
        clock.setPlaybackRate(playbackRate);
      }).toThrow(RangeError);

      expect(clock.playbackRate).toBe(1);
    },
  );
});
