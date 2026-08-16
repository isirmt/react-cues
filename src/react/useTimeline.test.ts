// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { set } from "../core/actions";
import { at } from "../core/cue";
import { defineTimeline } from "../core/definition";
import { ManualClock } from "../core/manualClock";
import { useTimeline } from "./useTimeline";
import { StrictMode, createElement, type PropsWithChildren } from "react";

function StrictModeWrapper({ children }: PropsWithChildren) {
  return createElement(StrictMode, null, children);
}

describe("useTimeline", () => {
  it("creates a timeline and returns its initial snapshot", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(0, set("visible", true))],
    });

    const clock = new ManualClock();

    const { result } = renderHook(() => useTimeline(definition, { clock }));

    expect(result.current.snapshot).toBe(result.current.timeline.getSnapshot());

    expect(result.current.snapshot).toEqual({
      currentTime: 0,
      duration: 100,
      status: "idle",
      state: {
        visible: true,
      },
    });
  });

  it("updates the returned snapshot during playback", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 100,
      cues: [at(50, set("visible", true))],
    });

    const clock = new ManualClock();

    const { result } = renderHook(() => useTimeline(definition, { clock }));

    act(() => {
      result.current.timeline.play();
    });

    expect(result.current.snapshot.status).toBe("playing");

    act(() => {
      clock.advance(50);
    });

    expect(result.current.snapshot.currentTime).toBe(50);
    expect(result.current.snapshot.state.visible).toBe(true);
  });

  it("keeps the same timeline across rerenders", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();

    const { result, rerender } = renderHook(() =>
      useTimeline(definition, {
        clock,
      }),
    );

    const firstTimeline = result.current.timeline;

    const dispose = vi.spyOn(firstTimeline, "dispose");

    rerender();

    expect(result.current.timeline).toBe(firstTimeline);
    expect(dispose).not.toHaveBeenCalled();
  });

  it("stops playback when unmounted", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();

    const { result, unmount } = renderHook(() =>
      useTimeline(definition, {
        clock,
      }),
    );

    const timeline = result.current.timeline;

    act(() => {
      timeline.play();
      clock.advance(25);
    });

    unmount();

    const pausedSnapshot = timeline.getSnapshot();

    expect(pausedSnapshot.currentTime).toBe(25);
    expect(pausedSnapshot.status).toBe("paused");

    clock.advance(100);

    expect(timeline.getSnapshot()).toBe(pausedSnapshot);
  });

  it("remains usable in Strict Mode", () => {
    const definition = defineTimeline({
      initialState: {},
      duration: 100,
      cues: [],
    });

    const clock = new ManualClock();

    const { result } = renderHook(
      () =>
        useTimeline(definition, {
          clock,
        }),
      {
        wrapper: StrictModeWrapper,
      },
    );

    expect(result.current.snapshot.status).toBe("idle");

    act(() => {
      result.current.timeline.play();
    });

    expect(result.current.snapshot.status).toBe("playing");
  });
});
