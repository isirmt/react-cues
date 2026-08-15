import type {
  CancelTick,
  Clock,
  TickCallback,
} from "./clock";

export class AnimationFrameClock implements Clock {
  now(): number {
    return performance.now();
  }

  requestTick(callback: TickCallback): CancelTick {
    const frameId = requestAnimationFrame(() => {
      callback();
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }
}
