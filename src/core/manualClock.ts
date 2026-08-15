import type {
  CancelTick,
  Clock,
  TickCallback,
} from "./clock";

export class ManualClock implements Clock {
  #currentTime = 0;
  #nextTickId = 0;
  #scheduledTicks = new Map<number, TickCallback>();

  now(): number {
    return this.#currentTime;
  }

  requestTick(callback: TickCallback): CancelTick {
    const tickId = this.#nextTickId;

    this.#nextTickId++;
    this.#scheduledTicks.set(tickId, callback);

    return () => {
      this.#scheduledTicks.delete(tickId);
    };
  }

  advance(milliseconds: number): void {
    if (!Number.isFinite(milliseconds) || milliseconds < 0) {
      throw new RangeError(
        `milliseconds must be a finite, non-negative number`
      );
    }

    this.#currentTime += milliseconds;

    const callbacks = [...this.#scheduledTicks.values()];
    this.#scheduledTicks.clear();

    for (const callback of callbacks) {
      callback();
    }
  }
}
