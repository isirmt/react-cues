import { describe, expect, it } from "vitest";
import { set } from "./actions";
import { at } from "./cue";

describe("at", () => {
  it("creates a cue at the specified time", () => {
    const action = set("colorful", true);

    const cue = at(2300, action);

    expect(cue).toEqual({
      time: 2300,
      action,
    });
  });
});
