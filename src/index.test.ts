import { describe, expect, it } from "vitest";
import { packageStatus } from "./index";

describe("package", () => {
  it("exports its experimental status", () => {
    expect(packageStatus).toBe("experimental");
  });
});
