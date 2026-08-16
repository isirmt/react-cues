// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { at } from "../core/cue";
import { defineTimeline } from "../core/definition";
import { ManualClock } from "../core/manualClock";
import { set } from "../core/actions";
import { createTimeline } from "../core/timeline";
import { useTimelineSnapshot } from "./useTimelineSnapshot";

describe("useTimelineSnapshot", () => {
  it("returns the initial timeline snapshot", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(0, set("visible", true))],
    });

    const timeline = createTimeline(definition);

    const { result } = renderHook(() => useTimelineSnapshot(timeline));

    expect(result.current).toEqual({
      currentTime: 0,
      duration: 100,
      status: "idle",
      state: {
        visible: true,
      },
    });
  });

  it("updates after seeking the timeline", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(50, set("visible", true))],
    });

    const timeline = createTimeline(definition);

    const { result } = renderHook(() => useTimelineSnapshot(timeline));

    act(() => {
      timeline.seek(50);
    });

    expect(result.current).toEqual({
      currentTime: 50,
      duration: 100,
      status: "paused",
      state: {
        visible: true,
      },
    });
  });

  it("updates while the timeline is playing", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(50, set("visible", true))],
    });

    const clock = new ManualClock();
    const timeline = createTimeline(definition, { clock });

    const { result } = renderHook(() => useTimelineSnapshot(timeline));

    act(() => {
      timeline.play();
    });

    expect(result.current.status).toBe("playing");

    act(() => {
      clock.advance(50);
    });

    expect(result.current.currentTime).toBe(50);
    expect(result.current.state.visible).toBe(true);
  });

  it("unsubscribes when the component unmounts", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const timeline = createTimeline(definition);
    const cleanup = vi.fn();

    const originalSubscribe = timeline.subscribe;

    const subscribe = vi
      .spyOn(timeline, "subscribe")
      .mockImplementation((listener) => {
        const unsubscribe = originalSubscribe(listener);

        return () => {
          unsubscribe();
          cleanup();
        };
      });

    const { unmount } = renderHook(() => useTimelineSnapshot(timeline));

    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();

    unmount();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
