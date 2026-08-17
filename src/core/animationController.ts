import {
  resolveAnimationClipsAt,
  type ResolvedAnimationClip,
} from "./animationClip";
import type { TimelineDefinition } from "./definition";

export interface AnimationDriver {
  sync(clips: readonly ResolvedAnimationClip[]): void;
  dispose(): void;
}

export interface AnimationController {
  update(time: number): void;
  dispose(): void;
}

export function createAnimationController<State extends object>(
  definition: TimelineDefinition<State>,
  driver: AnimationDriver,
): AnimationController {
  let disposed = false;

  function update(time: number): void {
    if (disposed) {
      return;
    }

    driver.sync(resolveAnimationClipsAt(definition, time));
  }

  function dispose(): void {
    if (disposed) {
      return;
    }

    disposed = true;
    driver.dispose();
  }

  return {
    update,
    dispose,
  };
}
