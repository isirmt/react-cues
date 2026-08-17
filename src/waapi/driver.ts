import type { AnimationAction, AnimationTargetId } from "../core/actions";
import type { ResolvedAnimationClip } from "../core/animationClip";
import type { AnimationDriver } from "../core/animationController";
import {
  createAnimationTargetRegistry,
  type UnregisterAnimationTarget,
} from "./targetRegistry";

export interface WaapiAnimationHandle {
  currentTime: Animation["currentTime"];
  pause(): void;
  cancel(): void;
}

export type WaapiAnimationFactory = (
  element: Element,
  keyframes: readonly Keyframe[],
  options: KeyframeAnimationOptions,
) => WaapiAnimationHandle;

export interface CreateWaapiAnimationDriverOptions {
  readonly createAnimation?: WaapiAnimationFactory;
}

export interface WaapiAnimationDriver extends AnimationDriver {
  registerTarget(
    target: AnimationTargetId,
    element: Element,
  ): UnregisterAnimationTarget;
}

interface RunningAnimation {
  readonly target: AnimationTargetId;
  readonly element: Element;
  readonly animation: WaapiAnimationHandle;
}

const defaultCreateAnimation: WaapiAnimationFactory = (
  element,
  keyframes,
  options,
) => element.animate([...keyframes], options);

export function createWaapiAnimationDriver(
  options: CreateWaapiAnimationDriverOptions = {},
): WaapiAnimationDriver {
  const createAnimation = options.createAnimation ?? defaultCreateAnimation;

  const targets = createAnimationTargetRegistry();
  const animations = new Map<number, RunningAnimation>();

  let latestClips: readonly ResolvedAnimationClip[] = [];
  let disposed = false;

  function createTimingOptions(
    action: AnimationAction,
  ): KeyframeAnimationOptions {
    const { duration, easing } = action.options;

    if (easing === undefined) {
      return {
        duration,
        fill: "both",
      };
    }

    return {
      duration,
      easing,
      fill: "both",
    };
  }

  function cancelAnimation(cueIndex: number): void {
    const running = animations.get(cueIndex);

    if (running === undefined) {
      return;
    }

    animations.delete(cueIndex);
    running.animation.cancel();
  }

  function cancelAnimationsForTarget(target: AnimationTargetId): void {
    for (const [cueIndex, running] of animations) {
      if (running.target === target) {
        cancelAnimation(cueIndex);
      }
    }
  }

  function sync(clips: readonly ResolvedAnimationClip[]): void {
    if (disposed) {
      return;
    }

    latestClips = clips;

    const retainedCueIndexes = new Set<number>();

    for (const clip of clips) {
      if (clip.position.phase === "before") {
        cancelAnimation(clip.cueIndex);
        continue;
      }

      const element = targets.get(clip.action.target);

      if (element === undefined) {
        cancelAnimation(clip.cueIndex);
        continue;
      }

      retainedCueIndexes.add(clip.cueIndex);

      let running = animations.get(clip.cueIndex);

      if (running !== undefined && running.element !== element) {
        cancelAnimation(clip.cueIndex);
        running = undefined;
      }

      if (running === undefined) {
        const animation = createAnimation(
          element,
          clip.action.keyframes,
          createTimingOptions(clip.action),
        );

        animation.pause();

        running = {
          target: clip.action.target,
          element,
          animation,
        };

        animations.set(clip.cueIndex, running);
      }

      running.animation.currentTime = clip.position.localTime;
    }

    for (const cueIndex of [...animations.keys()]) {
      if (!retainedCueIndexes.has(cueIndex)) {
        cancelAnimation(cueIndex);
      }
    }
  }

  function registerTarget(
    target: AnimationTargetId,
    element: Element,
  ): UnregisterAnimationTarget {
    if (disposed) {
      return () => false;
    }

    cancelAnimationsForTarget(target);

    const unregister = targets.register(target, element);

    sync(latestClips);

    return () => {
      const removed = unregister();

      if (removed) {
        cancelAnimationsForTarget(target);
      }

      return removed;
    };
  }

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;

    for (const cueIndex of [...animations.keys()]) {
      cancelAnimation(cueIndex);
    }

    latestClips = [];
    targets.clear();
  }

  return {
    sync,
    registerTarget,
    dispose,
  };
}
