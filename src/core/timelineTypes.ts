export type TimelineStatus =
  | "idle"
  | "playing"
  | "paused"
  | "finished"
  | "disposed";

export interface TimelineSnapshot<State extends object> {
  readonly currentTime: number;
  readonly duration: number;
  readonly status: TimelineStatus;
  readonly state: Readonly<State>;
}
