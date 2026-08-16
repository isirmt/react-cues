import { useEffect, useMemo, useState } from "react";
import type { TimelineDefinition } from "../core/definition";
import {
  createTimeline,
  type CreateTimelineOptions,
  type Timeline,
} from "../core/timeline";
import type { TimelineSnapshot } from "../core/timelineTypes";
import { useTimelineSnapshot } from "./useTimelineSnapshot";

export interface UseTimelineResult<State extends object> {
  readonly timeline: Timeline<State>;
  readonly snapshot: TimelineSnapshot<State>;
}

export function useTimeline<State extends object>(
  definition: TimelineDefinition<State>,
  options: CreateTimelineOptions = {},
): UseTimelineResult<State> {
  const [timeline] = useState(() => createTimeline(definition, options));

  const snapshot = useTimelineSnapshot(timeline);

  useEffect(() => {
    return () => {
      timeline.pause();
    };
  }, [timeline]);

  return useMemo(
    () => ({
      timeline,
      snapshot,
    }),
    [timeline, snapshot],
  );
}
