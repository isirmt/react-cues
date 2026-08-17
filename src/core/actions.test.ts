import { describe, expect, it, vi } from "vitest";
import { animate, effect, set } from "./actions";

describe("set", () => {
  it("creates a state action", () => {
    const action = set("colorful", true);

    expect(action).toEqual({
      type: "set",
      key: "colorful",
      value: true,
    });
  });
});

describe("effect", () => {
  it("stores an effect without running it", () => {
    const run = vi.fn();

    const action = effect(run);

    expect(run).not.toHaveBeenCalled();
    expect(action).toEqual({
      type: "effect",
      run,
    });

    action.run();
    expect(run).toHaveBeenCalledOnce();
  });
});

describe("animate", () => {
  const keyframes: readonly Keyframe[] = [
    {
      transform: "translateY(0)",
      opacity: 0,
    },
    {
      transform: "translateY(-40px)",
      opacity: 1,
    },
  ];

  it("creates an animation action", () => {
    const action = animate("sparkle", keyframes, {
      duration: 500,
      easing: "ease-out",
    });

    expect(action).toEqual({
      type: "animate",
      target: "sparkle",
      keyframes,
      options: {
        duration: 500,
        easing: "ease-out",
      },
    });
  });

  it("creates an animation without an easing option", () => {
    const action = animate("background", keyframes, {
      duration: 1000,
    });

    expect(action).toEqual({
      type: "animate",
      target: "background",
      keyframes,
      options: {
        duration: 1000,
      },
    });
  });

  it("rejects an empty target", () => {
    expect(() => {
      animate("   ", keyframes, {
        duration: 500,
      });
    }).toThrow(new TypeError("target must be a non-empty string"));
  });

  it("rejects fewer than two keyframes", () => {
    expect(() => {
      animate(
        "sparkle",
        [
          {
            opacity: 0,
          },
        ],
        {
          duration: 500,
        },
      );
    }).toThrow(new RangeError("keyframes must contain at least two frames"));
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid duration %s",
    (duration) => {
      expect(() => {
        animate("sparkle", keyframes, {
          duration,
        });
      }).toThrow(new RangeError("duration must be a finite, positive number"));
    },
  );
});
