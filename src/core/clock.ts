export type TickCallback = () => void;

export type CancelTick = () => void;

export interface Clock {
  now(): number;

  requestTick(callback: TickCallback): CancelTick;
}
