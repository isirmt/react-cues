import {
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { effect, set } from "./actions";
import { at } from "./cue";
import { defineTimeline } from "./definition";
import { createTimeline } from "./timeline";
import { ManualClock } from "./manualClock";

describe("createTimeline", () => {
  it("starts idle at zero with zero-time cues applied", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [
        at(0, set("visible", true)),
      ],
    });

    const timeline = createTimeline(definition);
    const snapshot = timeline.getSnapshot();

    expect(timeline.currentTime).toBe(0);
    expect(timeline.duration).toBe(100);
    expect(snapshot).toEqual({
      currentTime: 0,
      duration: 100,
      status: "idle",
      state: {
        visible: true,
      },
    });
    expect(timeline.getSnapshot()).toBe(snapshot);
  });

  it("seeks forward and backward by rebuilding state", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
        count: 0,
      },
      duration: 300,
      cues: [
        at(100, set("visible", true)),
        at(200, set("count", 1)),
      ],
    });

    const timeline = createTimeline(definition);

    timeline.seek(200);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 200,
      duration: 300,
      status: "paused",
      state: {
        visible: true,
        count: 1,
      },
    });

    timeline.seek(50);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 50,
      duration: 300,
      status: "paused",
      state: {
        visible: false,
        count: 0,
      },
    });
  });

  it("clamps finite seek times to the timeline range", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 200,
      cues: [
        at(100, set("value", 1)),
      ],
    });

    const timeline = createTimeline(definition);

    timeline.seek(1000);

    expect(timeline.currentTime).toBe(200);
    expect(timeline.getSnapshot().status).toBe(
      "finished",
    );

    timeline.seek(-100);

    expect(timeline.currentTime).toBe(0);
    expect(timeline.getSnapshot().status).toBe(
      "paused",
    );
  });

  it("does not run effects during seek", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [
        at(50, effect(run)),
      ],
    });

    const timeline = createTimeline(definition);

    timeline.seek(100);

    expect(run).not.toHaveBeenCalled();
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])(
    "rejects a non-finite seek time: %s",
    (time) => {
      const definition = defineTimeline({
        initialState: {},
        duration: 100,
        cues: [],
      });

      const timeline = createTimeline(definition);
      const previousSnapshot =
        timeline.getSnapshot();

      expect(() =>
        timeline.seek(time),
      ).toThrow(RangeError);

      expect(timeline.getSnapshot()).toBe(
        previousSnapshot,
      );
    },
  );

  it("creates independent runtimes from one definition", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [
        at(50, set("visible", true)),
      ],
    });

    const first = createTimeline(definition);
    const second = createTimeline(definition);

    first.seek(100);

    expect(first.currentTime).toBe(100);
    expect(second.currentTime).toBe(0);
    expect(second.getSnapshot().status).toBe(
      "idle",
    );
  });

  it("plays and advances state on clock ticks", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 200,
      cues: [
        at(100, set("visible", true)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 0,
      duration: 200,
      status: "playing",
      state: {
        visible: false,
      },
    });

    clock.advance(99);

    expect(timeline.currentTime).toBe(99);
    expect(
      timeline.getSnapshot().state.visible,
    ).toBe(false);

    clock.advance(1);

    expect(timeline.currentTime).toBe(100);
    expect(
      timeline.getSnapshot().state.visible,
    ).toBe(true);
  });

  it("does not schedule another tick when already playing", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const requestTick = vi.spyOn(
      clock,
      "requestTick",
    );

    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    timeline.play();

    expect(requestTick).toHaveBeenCalledTimes(1);
  });

  it("pauses playback and cancels the scheduled tick", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 200,
      cues: [
        at(100, set("value", 1)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    clock.advance(40);
    timeline.pause();

    const pausedSnapshot =
      timeline.getSnapshot();

    expect(pausedSnapshot.currentTime).toBe(40);
    expect(pausedSnapshot.status).toBe("paused");

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(
      pausedSnapshot,
    );
  });

  it("resumes playback from the paused time", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 200,
      cues: [
        at(100, set("visible", true)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    clock.advance(80);
    timeline.pause();

    // advance the clock while paused to ensure playback does not continue
    clock.advance(500);

    timeline.play();
    clock.advance(20);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 100,
      duration: 200,
      status: "playing",
      state: {
        visible: true,
      },
    });
  });

  it("finishes playback at the duration", () => {
    const definition = defineTimeline({
      initialState: {
        complete: false,
      },
      duration: 100,
      cues: [
        at(100, set("complete", true)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    clock.advance(100);

    const finishedSnapshot =
      timeline.getSnapshot();

    expect(finishedSnapshot).toEqual({
      currentTime: 100,
      duration: 100,
      status: "finished",
      state: {
        complete: true,
      },
    });

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(
      finishedSnapshot,
    );
  });

  it("restarts from zero when played after finishing", () => {
    const definition = defineTimeline({
      initialState: {
        active: false,
      },
      duration: 100,
      cues: [
        at(50, set("active", true)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    clock.advance(100);

    expect(
      timeline.getSnapshot().state.active,
    ).toBe(true);

    timeline.play();

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 0,
      duration: 100,
      status: "playing",
      state: {
        active: false,
      },
    });

    clock.advance(50);

    expect(
      timeline.getSnapshot().state.active,
    ).toBe(true);
  });

  it("continues from a new origin after seeking while playing", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 300,
      cues: [
        at(220, set("visible", true)),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();
    clock.advance(40);

    timeline.seek(200);

    expect(timeline.currentTime).toBe(200);
    expect(timeline.getSnapshot().status).toBe(
      "playing",
    );

    clock.advance(20);

    expect(timeline.currentTime).toBe(220);
    expect(
      timeline.getSnapshot().state.visible,
    ).toBe(true);
  });

  it("finishes immediately when duration is zero", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 0,
      cues: [],
    });

    const clock = new ManualClock();
    const requestTick = vi.spyOn(
      clock,
      "requestTick",
    );

    const timeline = createTimeline(
      definition,
      { clock },
    );

    timeline.play();

    expect(timeline.getSnapshot().status).toBe(
      "finished",
    );
    expect(requestTick).not.toHaveBeenCalled();
  });
});
