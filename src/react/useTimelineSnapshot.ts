import { useSyncExternalStore } from "react";
import type { Timeline } from "../core/timeline";
import type { TimelineSnapshot } from "../core/timelineTypes";

export function useTimelineSnapshot<State extends object>(
  timeline: Timeline<State>,
): TimelineSnapshot<State> {
  return useSyncExternalStore(
    timeline.subscribe,
    timeline.getSnapshot,
    timeline.getSnapshot,
  );
}
