export type TimelineState =
  | "idle"
  | "playing"
  | "paused"
  | "finished"
  | "disposed";

export interface TimelineSnapshot<State extends object> {
  readonly currentTime: number;
  readonly duration: number;
  readonly status: TimelineState;
  readonly state: Readonly<State>;
}
