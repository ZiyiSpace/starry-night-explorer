export type BallisticFailureReason =
  | 'height_too_low'
  | 'landed_short'
  | 'overshot'
  | 'missing_collectible'
  | 'hard_landing';

export type BallisticOutcome =
  | { status: 'success' }
  | { status: 'failure'; reason: BallisticFailureReason };

export interface BallisticOutcomeInput {
  collectedCount: number;
  requiredCollectibleCount: number;
  landedOnTarget: boolean;
  landingVerticalSpeed?: number;
  safeLandingSpeed: number;
  maximumHeightY: number;
  requiredHeightY: number;
  finalX: number;
  targetLeft: number;
  targetRight: number;
}

export const classifyBallisticOutcome = (input: BallisticOutcomeInput): BallisticOutcome => {
  if (input.landedOnTarget) {
    if ((input.landingVerticalSpeed ?? Infinity) > input.safeLandingSpeed) {
      return { status: 'failure', reason: 'hard_landing' };
    }
    if (input.collectedCount < input.requiredCollectibleCount) {
      return { status: 'failure', reason: 'missing_collectible' };
    }
    return { status: 'success' };
  }

  if (input.maximumHeightY > input.requiredHeightY) {
    return { status: 'failure', reason: 'height_too_low' };
  }
  if (input.finalX < input.targetLeft) {
    return { status: 'failure', reason: 'landed_short' };
  }
  if (input.finalX > input.targetRight) {
    return { status: 'failure', reason: 'overshot' };
  }
  return { status: 'failure', reason: 'landed_short' };
};
