import { describe, expect, it, vi } from "vitest";
import {
  AnimationFrameClock,
  ManualClock,
  PlaybackRateClock,
  animate,
  at,
  createTimeline,
  createWaapiAnimationDriver,
  defineTimeline,
  effect,
  set,
  useTimeline,
  useTimelineSnapshot,
  useWaapiTimeline,
  type TimelineStatus,
} from "./index";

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

  it("exports PlaybackRateClock", () => {
    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock, 2);

    sourceClock.advance(100);

    expect(clock).toBeInstanceOf(PlaybackRateClock);
    expect(clock.now()).toBe(200);
  });

  it("exports animation APIs", () => {
    expect(animate).toBeTypeOf("function");
    expect(createWaapiAnimationDriver).toBeTypeOf("function");
    expect(useWaapiTimeline).toBeTypeOf("function");
  });

  it("supports a complete timeline workflow through the public API", () => {
    type State = {
      phase: "idle" | "active" | "done";
      visible: boolean;
    };

    const onHalfway = vi.fn();

    const definition = defineTimeline<State>({
      initialState: {
        phase: "idle",
        visible: false,
      },
      duration: 100,
      cues: [
        at(0, set("visible", true)),
        at(25, set("phase", "active")),
        at(50, effect(onHalfway)),
        at(100, set("phase", "done")),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 0,
      duration: 100,
      status: "idle",
      state: {
        phase: "idle",
        visible: true,
      },
    });

    const observedStatuses: TimelineStatus[] = [];

    const unsubscribe = timeline.subscribe(() => {
      observedStatuses.push(timeline.getSnapshot().status);
    });

    timeline.play();
    clock.advance(50);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 50,
      duration: 100,
      status: "playing",
      state: {
        phase: "active",
        visible: true,
      },
    });

    expect(onHalfway).toHaveBeenCalledTimes(1);

    timeline.pause();

    expect(timeline.getSnapshot().status).toBe("paused");

    timeline.seek(100);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 100,
      duration: 100,
      status: "finished",
      state: {
        phase: "done",
        visible: true,
      },
    });

    expect(onHalfway).toHaveBeenCalledTimes(1);

    timeline.dispose();

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 100,
      duration: 100,
      status: "disposed",
      state: {
        phase: "done",
        visible: true,
      },
    });

    expect(observedStatuses).toEqual([
      "playing",
      "playing",
      "paused",
      "finished",
      "disposed",
    ]);

    unsubscribe();
  });

  it("exports useTimelineSnapshot", () => {
    expect(useTimelineSnapshot).toBeTypeOf("function");
  });

  it("exports useTimeline", () => {
    expect(useTimeline).toBeTypeOf("function");
  });
});
