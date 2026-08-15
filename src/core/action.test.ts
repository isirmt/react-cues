import { describe, expect, it, vi } from "vitest";
import { effect, set } from "./actions";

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
