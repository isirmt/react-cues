import { describe, expect, it, vi } from "vitest";
import { animate, effect, set } from "./actions";
import type { AnimationDriver } from "./animationController";
import { at } from "./cue";
import { defineTimeline } from "./definition";
import { createTimeline } from "./timeline";
import { ManualClock } from "./manualClock";
import { PlaybackRateClock } from "./playbackRateClock";

describe("createTimeline", () => {
  function createAnimationDriver() {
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

  it("starts idle at zero with zero-time cues applied", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(0, set("visible", true))],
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
      cues: [at(100, set("visible", true)), at(200, set("count", 1))],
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
      cues: [at(100, set("value", 1))],
    });

    const timeline = createTimeline(definition);

    timeline.seek(1000);

    expect(timeline.currentTime).toBe(200);
    expect(timeline.getSnapshot().status).toBe("finished");

    timeline.seek(-100);

    expect(timeline.currentTime).toBe(0);
    expect(timeline.getSnapshot().status).toBe("paused");
  });

  it("does not run effects during seek", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(50, effect(run))],
    });

    const timeline = createTimeline(definition);

    timeline.seek(100);

    expect(run).not.toHaveBeenCalled();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects a non-finite seek time: %s",
    (time) => {
      const definition = defineTimeline({
        initialState: {},
        duration: 100,
        cues: [],
      });

      const timeline = createTimeline(definition);
      const previousSnapshot = timeline.getSnapshot();

      expect(() => timeline.seek(time)).toThrow(RangeError);

      expect(timeline.getSnapshot()).toBe(previousSnapshot);
    },
  );

  it("creates independent runtimes from one definition", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(50, set("visible", true))],
    });

    const first = createTimeline(definition);
    const second = createTimeline(definition);

    first.seek(100);

    expect(first.currentTime).toBe(100);
    expect(second.currentTime).toBe(0);
    expect(second.getSnapshot().status).toBe("idle");
  });

  it("plays and advances state on clock ticks", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 200,
      cues: [at(100, set("visible", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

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
    expect(timeline.getSnapshot().state.visible).toBe(false);

    clock.advance(1);

    expect(timeline.currentTime).toBe(100);
    expect(timeline.getSnapshot().state.visible).toBe(true);
  });

  it("does not schedule another tick when already playing", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const requestTick = vi.spyOn(clock, "requestTick");

    const timeline = createTimeline(definition, { clock });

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
      cues: [at(100, set("value", 1))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(40);
    timeline.pause();

    const pausedSnapshot = timeline.getSnapshot();

    expect(pausedSnapshot.currentTime).toBe(40);
    expect(pausedSnapshot.status).toBe("paused");

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(pausedSnapshot);
  });

  it("resumes playback from the paused time", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 200,
      cues: [at(100, set("visible", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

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
      cues: [at(100, set("complete", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(100);

    const finishedSnapshot = timeline.getSnapshot();

    expect(finishedSnapshot).toEqual({
      currentTime: 100,
      duration: 100,
      status: "finished",
      state: {
        complete: true,
      },
    });

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(finishedSnapshot);
  });

  it("restarts from zero when played after finishing", () => {
    const definition = defineTimeline({
      initialState: {
        active: false,
      },
      duration: 100,
      cues: [at(50, set("active", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(100);

    expect(timeline.getSnapshot().state.active).toBe(true);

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

    expect(timeline.getSnapshot().state.active).toBe(true);
  });

  it("continues from a new origin after seeking while playing", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 300,
      cues: [at(220, set("visible", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(40);

    timeline.seek(200);

    expect(timeline.currentTime).toBe(200);
    expect(timeline.getSnapshot().status).toBe("playing");

    clock.advance(20);

    expect(timeline.currentTime).toBe(220);
    expect(timeline.getSnapshot().state.visible).toBe(true);
  });

  it("finishes immediately when duration is zero, even when looping", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 0,
      cues: [],
    });

    const clock = new ManualClock();
    const requestTick = vi.spyOn(clock, "requestTick");

    const timeline = createTimeline(definition, {
      clock,
      loop: true,
    });

    timeline.play();

    expect(timeline.getSnapshot().status).toBe("finished");
    expect(requestTick).not.toHaveBeenCalled();
  });

  it("loops back to the beginning and keeps playing", () => {
    const definition = defineTimeline({
      initialState: {
        active: false,
      },
      duration: 100,
      cues: [at(60, set("active", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, {
      clock,
      loop: true,
    });

    timeline.play();
    clock.advance(150);

    expect(timeline.loop).toBe(true);
    expect(timeline.getSnapshot()).toEqual({
      currentTime: 50,
      duration: 100,
      status: "playing",
      state: {
        active: false,
      },
    });
  });

  it("runs effects once for every crossed loop", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(25, effect(run))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, {
      clock,
      loop: true,
    });

    timeline.play();
    clock.advance(250);

    expect(timeline.currentTime).toBe(50);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("enables looping during playback", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(50);

    timeline.setLoop(true);
    clock.advance(60);

    expect(timeline.loop).toBe(true);
    expect(timeline.currentTime).toBe(10);
    expect(timeline.getSnapshot().status).toBe("playing");
  });

  it("disables looping without losing the current loop position", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, {
      clock,
      loop: true,
    });

    timeline.play();
    clock.advance(125);

    expect(timeline.currentTime).toBe(25);

    timeline.setLoop(false);
    clock.advance(74);

    expect(timeline.currentTime).toBe(99);
    expect(timeline.getSnapshot().status).toBe("playing");

    clock.advance(1);

    expect(timeline.currentTime).toBe(100);
    expect(timeline.getSnapshot().status).toBe("finished");
  });

  it("runs effects when playback crosses their times", () => {
    const first = vi.fn();
    const second = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(50, effect(first)), at(100, effect(second))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();

    clock.advance(49);

    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    clock.advance(1);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();

    clock.advance(50);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(timeline.getSnapshot().status).toBe("finished");
  });

  it("runs crossed effects in definition order", () => {
    const calls: string[] = [];

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [
        at(
          50,
          effect(() => {
            calls.push("first");
          }),
        ),
        at(
          50,
          effect(() => {
            calls.push("second");
          }),
        ),
        at(
          80,
          effect(() => {
            calls.push("third");
          }),
        ),
      ],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(100);

    expect(calls).toEqual(["first", "second", "third"]);
  });

  it("does not repeat an effect after pausing and resuming", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(50, effect(run))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(50);

    expect(run).toHaveBeenCalledTimes(1);

    timeline.pause();
    clock.advance(500);

    timeline.play();
    clock.advance(10);

    expect(run).toHaveBeenCalledTimes(1);
    expect(timeline.currentTime).toBe(60);
  });

  it("skips effects crossed by a forward seek during playback", () => {
    const skipped = vi.fn();
    const reached = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 120,
      cues: [at(50, effect(skipped)), at(100, effect(reached))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(20);

    timeline.seek(80);

    expect(skipped).not.toHaveBeenCalled();
    expect(reached).not.toHaveBeenCalled();

    clock.advance(20);

    expect(skipped).not.toHaveBeenCalled();
    expect(reached).toHaveBeenCalledTimes(1);
  });

  it("runs an effect again after seeking backward and crossing it again", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(50, effect(run))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(50);

    expect(run).toHaveBeenCalledTimes(1);

    timeline.seek(20);
    clock.advance(30);

    expect(run).toHaveBeenCalledTimes(2);
  });

  it("runs zero-time effects when playback starts and restarts", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(0, effect(run))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    expect(run).toHaveBeenCalledTimes(1);

    timeline.play();
    expect(run).toHaveBeenCalledTimes(1);

    clock.advance(100);

    // Timeline is finished, so playing again should restart from zero
    timeline.play();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("notifies subscribers after updating the snapshot", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 100,
      cues: [at(50, set("value", 1))],
    });

    const timeline = createTimeline(definition);

    const observed: Array<{
      currentTime: number;
      value: number;
    }> = [];

    const listener = vi.fn(() => {
      const snapshot = timeline.getSnapshot();

      observed.push({
        currentTime: snapshot.currentTime,
        value: snapshot.state.value,
      });
    });

    const unsubscribe = timeline.subscribe(listener);

    expect(listener).not.toHaveBeenCalled();

    timeline.seek(50);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(observed).toEqual([
      {
        currentTime: 50,
        value: 1,
      },
    ]);

    unsubscribe();
  });

  it("notifies subscribers during playback controls", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    const listener = vi.fn();

    timeline.subscribe(listener);

    timeline.play();

    expect(listener).toHaveBeenCalledTimes(1);

    clock.advance(25);

    expect(listener).toHaveBeenCalledTimes(2);

    timeline.pause();

    expect(listener).toHaveBeenCalledTimes(3);

    clock.advance(25);

    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("does not notify for playback control no-ops", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    const listener = vi.fn();

    timeline.subscribe(listener);

    timeline.pause();

    expect(listener).not.toHaveBeenCalled();

    timeline.play();

    expect(listener).toHaveBeenCalledTimes(1);

    timeline.play();

    expect(listener).toHaveBeenCalledTimes(1);

    timeline.pause();

    expect(listener).toHaveBeenCalledTimes(2);

    timeline.pause();

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stops notifying an unsubscribed listener", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const timeline = createTimeline(definition);

    const first = vi.fn();
    const second = vi.fn();

    const unsubscribeFirst = timeline.subscribe(first);

    timeline.subscribe(second);

    timeline.seek(25);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    unsubscribeFirst();

    unsubscribeFirst();

    timeline.seek(50);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });

  it("does not notify when seek rejects an invalid time", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const timeline = createTimeline(definition);
    const listener = vi.fn();

    timeline.subscribe(listener);

    expect(() => {
      timeline.seek(Number.NaN);
    }).toThrow(RangeError);

    expect(listener).not.toHaveBeenCalled();
  });

  it("disposes the timeline and notifies subscribers once", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 100,
      cues: [],
    });

    const timeline = createTimeline(definition);
    const observedStatuses: string[] = [];

    const listener = vi.fn(() => {
      observedStatuses.push(timeline.getSnapshot().status);
    });

    timeline.subscribe(listener);

    timeline.dispose();

    const disposedSnapshot = timeline.getSnapshot();

    expect(disposedSnapshot).toEqual({
      currentTime: 0,
      duration: 100,
      status: "disposed",
      state: {
        value: 0,
      },
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(observedStatuses).toEqual(["disposed"]);

    timeline.dispose();

    expect(timeline.getSnapshot()).toBe(disposedSnapshot);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("cancels playback when disposed", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [at(50, effect(run))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    clock.advance(25);

    timeline.dispose();

    const disposedSnapshot = timeline.getSnapshot();

    expect(disposedSnapshot.currentTime).toBe(25);
    expect(disposedSnapshot.status).toBe("disposed");

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(disposedSnapshot);
    expect(run).not.toHaveBeenCalled();
  });

  it("ignores playback controls after disposal", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 100,
      cues: [at(50, set("value", 1))],
    });

    const timeline = createTimeline(definition);

    timeline.dispose();

    const disposedSnapshot = timeline.getSnapshot();

    timeline.seek(50);
    timeline.play();
    timeline.pause();

    expect(timeline.getSnapshot()).toBe(disposedSnapshot);

    expect(timeline.getSnapshot()).toEqual({
      currentTime: 0,
      duration: 100,
      status: "disposed",
      state: {
        value: 0,
      },
    });
  });

  it("ignores subscriptions after disposal", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const timeline = createTimeline(definition);

    timeline.dispose();

    const listener = vi.fn();
    const unsubscribe = timeline.subscribe(listener);

    timeline.dispose();

    expect(listener).not.toHaveBeenCalled();

    expect(() => {
      unsubscribe();
      unsubscribe();
    }).not.toThrow();
  });

  it("does not sync animations while creating the timeline", () => {
    const definition = defineTimeline({
      initialState: {},
      cues: [
        at(
          100,
          animate("sparkle", [{ opacity: 0 }, { opacity: 1 }], {
            duration: 100,
          }),
        ),
      ],
    });

    const { driver, sync } = createAnimationDriver();

    createTimeline(definition, {
      animationDriver: driver,
    });

    expect(sync).not.toHaveBeenCalled();
  });

  it("syncs animations when seeking forward and backward", () => {
    const action = animate(
      "sparkle",
      [
        {
          transform: "translateY(0)",
        },
        {
          transform: "translateY(-40px)",
        },
      ],
      {
        duration: 100,
      },
    );

    const definition = defineTimeline({
      initialState: {},
      cues: [at(100, action)],
    });

    const { driver, sync } = createAnimationDriver();

    const timeline = createTimeline(definition, {
      animationDriver: driver,
    });

    timeline.seek(150);

    expect(sync).toHaveBeenNthCalledWith(1, [
      {
        cueIndex: 0,
        startTime: 100,
        action,
        position: {
          phase: "active",
          localTime: 50,
        },
      },
    ]);

    timeline.seek(50);

    expect(sync).toHaveBeenNthCalledWith(2, [
      {
        cueIndex: 0,
        startTime: 100,
        action,
        position: {
          phase: "before",
          localTime: null,
        },
      },
    ]);
  });

  it("syncs animations during playback", () => {
    const action = animate("background", [{ opacity: 0 }, { opacity: 1 }], {
      duration: 100,
    });

    const definition = defineTimeline({
      initialState: {},
      cues: [at(100, action)],
    });

    const clock = new ManualClock();
    const { driver, sync } = createAnimationDriver();

    const timeline = createTimeline(definition, {
      clock,
      animationDriver: driver,
    });

    timeline.play();

    expect(sync).toHaveBeenNthCalledWith(1, [
      {
        cueIndex: 0,
        startTime: 100,
        action,
        position: {
          phase: "before",
          localTime: null,
        },
      },
    ]);

    clock.advance(150);

    expect(sync).toHaveBeenNthCalledWith(2, [
      {
        cueIndex: 0,
        startTime: 100,
        action,
        position: {
          phase: "active",
          localTime: 50,
        },
      },
    ]);
  });

  it("disposes the animation driver only once", () => {
    const action = animate("background", [{ opacity: 0 }, { opacity: 1 }], {
      duration: 100,
    });

    const definition = defineTimeline({
      initialState: {},
      cues: [at(100, action)],
    });

    const { driver, sync, dispose } = createAnimationDriver();

    const timeline = createTimeline(definition, {
      animationDriver: driver,
    });

    timeline.seek(150);

    expect(sync).toHaveBeenCalledOnce();

    timeline.dispose();
    timeline.dispose();
    timeline.seek(50);
    timeline.play();

    expect(dispose).toHaveBeenCalledOnce();
    expect(sync).toHaveBeenCalledOnce();
  });

  it("plays through a playback rate clock", () => {
    const definition = defineTimeline({
      initialState: {
        active: false,
      },
      duration: 500,
      cues: [at(100, set("active", true))],
    });

    const sourceClock = new ManualClock();
    const clock = new PlaybackRateClock(sourceClock, 2);
    const timeline = createTimeline(definition, { clock });

    timeline.play();
    sourceClock.advance(25);

    expect(timeline.currentTime).toBe(50);
    expect(timeline.getSnapshot().state.active).toBe(false);

    clock.playbackRate = 0.5;
    sourceClock.advance(100);

    expect(timeline.currentTime).toBe(100);
    expect(timeline.getSnapshot().state.active).toBe(true);
  });
});
