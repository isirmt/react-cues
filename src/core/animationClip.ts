export type AnimationClipPosition =
  | {
      readonly phase: "before";
      readonly localTime: null;
    }
  | {
      readonly phase: "active";
      readonly localTime: number;
    }
  | {
      readonly phase: "after";
      readonly localTime: number;
    };

export function resolveAnimationClipPosition(
  currentTime: number,
  startTime: number,
  duration: number,
): AnimationClipPosition {
  const localTime = currentTime - startTime;

  if (localTime < 0) {
    return {
      phase: "before",
      localTime: null,
    };
  }

  if (localTime > duration) {
    return {
      phase: "after",
      localTime: duration,
    };
  }

  return {
    phase: "active",
    localTime,
  };
}
