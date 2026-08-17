// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { createAnimationTargetRegistry } from "./targetRegistry";

describe("createAnimationTargetRegistry", () => {
  it("registers and unregisters an element", () => {
    const registry = createAnimationTargetRegistry();
    const element = document.createElement("div");

    const unregister = registry.register("background", element);

    expect(registry.get("background")).toBe(element);

    expect(unregister()).toBe(true);
    expect(registry.get("background")).toBeUndefined();

    expect(unregister()).toBe(false);
  });

  it("replaces an existing target registration", () => {
    const registry = createAnimationTargetRegistry();

    const firstElement = document.createElement("div");
    const secondElement = document.createElement("div");

    registry.register("sparkle", firstElement);
    registry.register("sparkle", secondElement);

    expect(registry.get("sparkle")).toBe(secondElement);
  });

  it("does not remove a newer registration with an old cleanup", () => {
    const registry = createAnimationTargetRegistry();

    const firstElement = document.createElement("div");
    const secondElement = document.createElement("div");

    const unregisterFirst = registry.register("sparkle", firstElement);

    const unregisterSecond = registry.register("sparkle", secondElement);

    expect(unregisterFirst()).toBe(false);
    expect(registry.get("sparkle")).toBe(secondElement);

    expect(unregisterSecond()).toBe(true);
    expect(registry.get("sparkle")).toBeUndefined();
  });

  it("protects a newer registration of the same element", () => {
    const registry = createAnimationTargetRegistry();
    const element = document.createElement("div");

    const unregisterFirst = registry.register("sparkle", element);

    const unregisterSecond = registry.register("sparkle", element);

    expect(unregisterFirst()).toBe(false);
    expect(registry.get("sparkle")).toBe(element);

    expect(unregisterSecond()).toBe(true);
    expect(registry.get("sparkle")).toBeUndefined();
  });

  it("clears every registered target", () => {
    const registry = createAnimationTargetRegistry();

    const unregisterBackground = registry.register(
      "background",
      document.createElement("div"),
    );

    const unregisterSparkle = registry.register(
      "sparkle",
      document.createElement("div"),
    );

    registry.clear();

    expect(registry.get("background")).toBeUndefined();
    expect(registry.get("sparkle")).toBeUndefined();

    expect(unregisterBackground()).toBe(false);
    expect(unregisterSparkle()).toBe(false);
  });
});
