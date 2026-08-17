export interface StateAction<
  Key extends PropertyKey = PropertyKey,
  Value = unknown,
> {
  readonly type: "set";
  readonly key: Key;
  readonly value: Value;
}

export type EffectCallback = () => void;

export interface EffectAction {
  readonly type: "effect";
  readonly run: EffectCallback;
}

export type AnimationTargetId = string;

export interface TimelineAnimationOptions {
  readonly duration: number;
  readonly easing?: string;
}

export interface AnimationAction {
  readonly type: "animate";
  readonly target: AnimationTargetId;
  readonly keyframes: readonly Keyframe[];
  readonly options: TimelineAnimationOptions;
}

export type TimelineAction = StateAction | EffectAction | AnimationAction;

export function set<Key extends PropertyKey, Value>(
  key: Key,
  value: Value,
): StateAction<Key, Value> {
  return {
    type: "set",
    key,
    value,
  };
}

export function effect(run: EffectCallback): EffectAction {
  return {
    type: "effect",
    run,
  };
}

export function animate(
  target: AnimationTargetId,
  keyframes: readonly Keyframe[],
  options: TimelineAnimationOptions,
): AnimationAction {
  if (target.trim().length === 0) {
    throw new TypeError("target must be a non-empty string");
  }

  if (keyframes.length < 2) {
    throw new RangeError("keyframes must contain at least two frames");
  }

  if (!Number.isFinite(options.duration) || options.duration <= 0) {
    throw new RangeError("duration must be a finite, positive number");
  }

  return {
    type: "animate",
    target,
    keyframes,
    options,
  };
}
