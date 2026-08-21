import { useMemo, useState, type RefCallback } from "react";
import type { AnimationTargetId } from "../core/actions";
import { resolveAnimationClipsAt } from "../core/animationClip";
import type { TimelineDefinition } from "../core/definition";
import type { CreateTimelineOptions } from "../core/timeline";
import {
  createWaapiAnimationDriver,
  type CreateWaapiAnimationDriverOptions,
} from "../waapi/driver";
import { useTimeline, type UseTimelineResult } from "./useTimeline";

declare const process: {
  readonly env: {
    readonly NODE_ENV?: string;
  };
};

function isDevelopmentEnvironment(): boolean {
  return process.env.NODE_ENV !== "production";
}

export interface UseWaapiTimelineOptions extends Omit<
  CreateTimelineOptions,
  "animationDriver"
> {
  readonly waapi?: CreateWaapiAnimationDriverOptions;
}

export interface UseWaapiTimelineResult<
  State extends object,
> extends UseTimelineResult<State> {
  readonly bind: <ElementType extends Element = HTMLElement>(
    target: AnimationTargetId,
  ) => RefCallback<ElementType>;
}

export function useWaapiTimeline<State extends object>(
  definition: TimelineDefinition<State>,
  options: UseWaapiTimelineOptions = {},
): UseWaapiTimelineResult<State> {
  const [driver] = useState(() => {
    const instance = createWaapiAnimationDriver(options.waapi);

    instance.sync(resolveAnimationClipsAt(definition, 0));

    return instance;
  });

  const [animationTargets] = useState(() => {
    const targets = new Set<AnimationTargetId>();

    for (const cue of definition.cues) {
      if (cue.action.type === "animate") {
        targets.add(cue.action.target);
      }
    }

    return targets;
  });

  const timelineResult = useTimeline(definition, {
    ...(options.clock === undefined ? {} : { clock: options.clock }),
    ...(options.loop === undefined ? {} : { loop: options.loop }),
    animationDriver: driver,
  });

  const bind = useMemo(() => {
    const refs = new Map<AnimationTargetId, RefCallback<Element>>();

    return <ElementType extends Element = HTMLElement>(
      target: AnimationTargetId,
    ): RefCallback<ElementType> => {
      const existing = refs.get(target);

      if (existing !== undefined) {
        return existing as RefCallback<ElementType>;
      }

      if (isDevelopmentEnvironment() && !animationTargets.has(target)) {
        console.warn(
          `[@isirmt/react-cues] bind(${JSON.stringify(
            target,
          )}) does not match any animation target in the timeline definition.`,
        );
      }

      let unregister: (() => boolean) | undefined;

      const ref: RefCallback<Element> = (element) => {
        unregister?.();
        unregister = undefined;

        if (element !== null) {
          unregister = driver.registerTarget(target, element);
        }
      };

      refs.set(target, ref);

      return ref as RefCallback<ElementType>;
    };
  }, [animationTargets, driver]);

  return useMemo(
    () => ({
      ...timelineResult,
      bind,
    }),
    [timelineResult, bind],
  );
}
