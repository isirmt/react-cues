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

export type TimelineAction = StateAction | EffectAction;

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
