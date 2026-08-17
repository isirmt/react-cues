import { describe, expect, it } from "vitest";
import { animate, set } from "./actions";
import { at } from "./cue";
import { defineTimeline } from "./definition";

describe("defineTimeline", () => {
  it("sorts cues and infers duration from the last cue", () => {
    const earlyCue = at(1000, set("step", 1));
    const lateCue = at(2000, set("step", 2));

    const definition = defineTimeline({
      initialState: {
        step: 0,
      },
      cues: [lateCue, earlyCue],
    });

    expect(definition.initialState).toEqual({
      step: 0,
    });
    expect(definition.cues).toEqual([earlyCue, lateCue]);
    expect(definition.duration).toBe(2000);
  });

  it("preserves input order for cues at the same time", () => {
    const firstCue = at(1000, set("value", 1));
    const secondCue = at(1000, set("value", 2));

    const definition = defineTimeline({
      initialState: {
        value: 0,
      },
      cues: [firstCue, secondCue],
    });

    expect(definition.cues).toEqual([firstCue, secondCue]);
  });

  it("uses an explicitly configured duration", () => {
    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      duration: 5000,
      cues: [at(1000, set("visible", true))],
    });

    expect(definition.duration).toBe(5000);
  });

  it("uses zero duration when no cues or duration exist", () => {
    const definition = defineTimeline({
      initialState: {},
      cues: [],
    });

    expect(definition.duration).toBe(0);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid cue time: %s",
    (time) => {
      expect(() =>
        defineTimeline({
          initialState: {
            visible: false,
          },
          cues: [at(time, set("visible", true))],
        }),
      ).toThrow(RangeError);
    },
  );

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid duration: %s",
    (duration) => {
      expect(() =>
        defineTimeline({
          initialState: {},
          duration,
          cues: [],
        }),
      ).toThrow(RangeError);
    },
  );

  it("rejects cues after the configured duration", () => {
    expect(() =>
      defineTimeline({
        initialState: {
          visible: false,
        },
        duration: 1000,
        cues: [at(1001, set("visible", true))],
      }),
    ).toThrow(RangeError);
  });

  it("infers duration from the end of an animation cue", () => {
    const definition = defineTimeline({
      initialState: {},
      cues: [
        at(
          1000,
          animate("sparkle", [{ opacity: 0 }, { opacity: 1 }], {
            duration: 500,
          }),
        ),
      ],
    });

    expect(definition.duration).toBe(1500);
  });

  it("uses the latest cue end when inferring duration", () => {
    const animationCue = at(
      1000,
      animate(
        "background",
        [
          {
            transform: "translateY(-100%)",
          },
          {
            transform: "translateY(0)",
          },
        ],
        {
          duration: 4000,
        },
      ),
    );

    const laterStateCue = at(3000, set("visible", true));

    const definition = defineTimeline({
      initialState: {
        visible: false,
      },
      cues: [laterStateCue, animationCue],
    });

    expect(definition.duration).toBe(5000);
    expect(definition.cues).toEqual([animationCue, laterStateCue]);
  });

  it("rejects animations that end after the configured duration", () => {
    expect(() =>
      defineTimeline({
        initialState: {},
        duration: 1200,
        cues: [
          at(
            1000,
            animate("sparkle", [{ opacity: 0 }, { opacity: 1 }], {
              duration: 500,
            }),
          ),
        ],
      }),
    ).toThrow(
      new RangeError(
        "duration must be greater than or equal to every cue end time",
      ),
    );
  });
});
