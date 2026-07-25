import { describe, expect, it } from 'vitest';
import { BallisticController } from '../../../src/game/ballistic/BallisticController';
import { findDescendingPlatformCrossing, segmentIntersectsCircle } from '../../../src/game/ballistic/BallisticGeometry';
import { classifyBallisticOutcome } from '../../../src/game/ballistic/BallisticOutcomeClassifier';

const simulateUntilDescendingAtStartHeight = (gravity: number) => {
  const controller = new BallisticController({
    start: { x: 0, y: 0 },
    launchSpeed: 400,
    gravity,
  });
  controller.launch(Math.PI / 4);

  let snapshot = controller.snapshot();
  for (let index = 0; index < 1_000; index += 1) {
    snapshot = controller.step(0.01);
    if (snapshot.elapsedSeconds > 0.1 && snapshot.position.y >= 0) break;
  }
  return snapshot;
};

describe('BallisticController', () => {
  it('makes the same launch travel farther under moon gravity', () => {
    const earth = simulateUntilDescendingAtStartHeight(980);
    const moon = simulateUntilDescendingAtStartHeight(162);

    expect(moon.position.x).toBeGreaterThan(earth.position.x * 5);
    expect(moon.elapsedSeconds).toBeGreaterThan(earth.elapsedSeconds * 5);
  });

  it('changes the landing range when the launch angle changes', () => {
    const shallow = new BallisticController({
      start: { x: 0, y: 0 },
      launchSpeed: 390,
      gravity: 162,
    });
    const steep = new BallisticController({
      start: { x: 0, y: 0 },
      launchSpeed: 390,
      gravity: 162,
    });
    shallow.launch(Math.PI / 6);
    steep.launch(Math.PI / 3);

    let shallowResult = shallow.snapshot();
    let steepResult = steep.snapshot();
    while (shallowResult.elapsedSeconds < 4) shallowResult = shallow.step(0.01);
    while (steepResult.elapsedSeconds < 4) steepResult = steep.step(0.01);

    expect(shallowResult.position.x).toBeGreaterThan(steepResult.position.x);
    expect(steepResult.position.y).toBeLessThan(shallowResult.position.y);
  });
});

describe('BallisticGeometry', () => {
  it('detects a collectible crossed between simulation steps', () => {
    expect(segmentIntersectsCircle(
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 50, y: 8, radius: 10 },
    )).toBe(true);
  });

  it('detects a descending platform landing inside its bounds', () => {
    expect(findDescendingPlatformCrossing(
      { x: 90, y: 80 },
      { x: 110, y: 110 },
      200,
      { left: 80, right: 120, top: 110 },
      10,
    )).toEqual({ x: 103.33333333333333, verticalSpeed: 200 });
  });
});

describe('classifyBallisticOutcome', () => {
  it('requires both collectibles and a safe target landing', () => {
    expect(classifyBallisticOutcome({
      collectedCount: 2,
      requiredCollectibleCount: 2,
      landedOnTarget: true,
      landingVerticalSpeed: 240,
      safeLandingSpeed: 280,
      maximumHeightY: 300,
      requiredHeightY: 350,
      finalX: 1_050,
      targetLeft: 980,
      targetRight: 1_160,
    })).toEqual({ status: 'success' });

    expect(classifyBallisticOutcome({
      collectedCount: 1,
      requiredCollectibleCount: 2,
      landedOnTarget: true,
      landingVerticalSpeed: 240,
      safeLandingSpeed: 280,
      maximumHeightY: 300,
      requiredHeightY: 350,
      finalX: 1_050,
      targetLeft: 980,
      targetRight: 1_160,
    })).toEqual({ status: 'failure', reason: 'missing_collectible' });
  });
});
