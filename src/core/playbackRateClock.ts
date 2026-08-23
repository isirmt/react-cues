import type { CancelTick, Clock, TickCallback } from "./clock";

function validatePlaybackRate(playbackRate: number): void {
  if (!Number.isFinite(playbackRate) || playbackRate <= 0) {
    throw new RangeError(
      "playbackRate must be a finite number greater than zero",
    );
  }
}

export class PlaybackRateClock implements Clock {
  readonly #sourceClock: Clock;

  #playbackRate: number;
  #sourceAnchor: number;
  #playbackAnchor: number;

  constructor(sourceClock: Clock, playbackRate = 1) {
    validatePlaybackRate(playbackRate);

    const sourceTime = sourceClock.now();

    this.#sourceClock = sourceClock;
    this.#playbackRate = playbackRate;
    this.#sourceAnchor = sourceTime;
    this.#playbackAnchor = sourceTime;
  }

  get playbackRate(): number {
    return this.#playbackRate;
  }

  set playbackRate(playbackRate: number) {
    this.setPlaybackRate(playbackRate);
  }

  setPlaybackRate(playbackRate: number): void {
    validatePlaybackRate(playbackRate);

    const sourceTime = this.#sourceClock.now();

    this.#playbackAnchor = this.#resolveTime(sourceTime);
    this.#sourceAnchor = sourceTime;
    this.#playbackRate = playbackRate;
  }

  now(): number {
    return this.#resolveTime(this.#sourceClock.now());
  }

  requestTick(callback: TickCallback): CancelTick {
    return this.#sourceClock.requestTick(callback);
  }

  #resolveTime(sourceTime: number): number {
    const elapsed = sourceTime - this.#sourceAnchor;

    return this.#playbackAnchor + elapsed * this.#playbackRate;
  }
}
