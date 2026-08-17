import type { AnimationTargetId } from "../core/actions";

export type UnregisterAnimationTarget = () => boolean;

export interface AnimationTargetRegistry {
  register(
    target: AnimationTargetId,
    element: Element,
  ): UnregisterAnimationTarget;

  get(target: AnimationTargetId): Element | undefined;

  clear(): void;
}

interface RegisterAnimationTarget {
  readonly element: Element;
}

export function createAnimationTargetRegistry(): AnimationTargetRegistry {
  const targets = new Map<AnimationTargetId, RegisterAnimationTarget>();

  function register(
    target: AnimationTargetId,
    element: Element,
  ): UnregisterAnimationTarget {
    const registration: RegisterAnimationTarget = { element };

    targets.set(target, registration);

    let unregistered = false;

    return () => {
      if (unregistered) {
        return false;
      }

      unregistered = true;

      if (targets.get(target) !== registration) {
        return false;
      }

      targets.delete(target);
      return true;
    };
  }

  function get(target: AnimationTargetId): Element | undefined {
    return targets.get(target)?.element;
  }

  function clear(): void {
    targets.clear();
  }

  return {
    register,
    get,
    clear,
  };
}
