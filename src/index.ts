export { effect, set } from "./core/action";
export { ManualClock } from "./core/manualClock";

export type {
  EffectAction,
  EffectCallback,
  StateAction,
  TimelineAction,
} from "./core/action";

export type {
  CancelTick,
  Clock,
  TickCallback,
} from "./core/clock";

export type {
  TimelineSnapshot,
  TimelineStatus,
} from "./core/timelineTypes";
