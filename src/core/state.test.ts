import { describe, expect, it, vi } from "vitest";
import { effect, set } from "./actions";
import { at } from "./cue";
import { defineTimeline } from "./definition";
import { resolveStateAt } from "./state";

describe("resolveStateAt", () => {
  it("applies state actions through the requested time", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
        count: 0,
      },
      cues: [
        at(100, set("visible", true)),
        at(200, set("count", 1)),
      ],
    });

    expect(resolveStateAt(definition, 200)).toEqual({
      visible: true,
      count: 1,
    });

    expect(resolveStateAt(definition, 99)).toEqual({
      visible: false,
      count: 0,
    });

    expect(resolveStateAt(definition, 100)).toEqual({
      visible: true,
      count: 0,
    });
  });

  it("applies same-time actions in definition order", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      cues: [
        at(100, set("value", 1)),
        at(100, set("value", 2)),
      ],
    });

    expect(resolveStateAt(definition, 100)).toEqual({
      value: 2,
    });
  });

  it("does not run effects", () => {
    const run = vi.fn();

    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      cues: [
        at(100, effect(run)),
        at(200, set("visible", true)),
      ],
    });

    expect(resolveStateAt(definition, 200)).toEqual({
      visible: true,
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("clamps finite times to the timeline range", () => {
    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      duration: 100,
      cues: [
        at(0, set("value", 1)),
        at(100, set("value", 2)),
      ],
    });

    expect(resolveStateAt(definition, -100)).toEqual({
      value: 1,
    });

    expect(resolveStateAt(definition, 1000)).toEqual({
      value: 2,
    });
  });

  it("returns a new state without changing the definition", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      cues: [
        at(100, set("visible", true)),
      ],
    });

    const state = resolveStateAt(definition, 100);

    expect(state).not.toBe(definition.initialState);
    expect(definition.initialState).toEqual({
      visible: false,
    });
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])(
    "rejects a non-finite time: %s",
    (time) => {
      const definition = defineTimeline({
        initialState: {},
        cues: [],
      });

      expect(() =>
        resolveStateAt(definition, time),
      ).toThrow(RangeError);
    },
  );
});
