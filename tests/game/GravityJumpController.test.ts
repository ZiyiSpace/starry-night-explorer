import { describe, expect, it } from 'vitest';
import { CELESTIAL_BODIES, TARGET_HEIGHT } from '../../src/game/celestialBodies';
import { GravityJumpController } from '../../src/game/GravityJumpController';

const simulate = (gravity: number) => {
  const jump = new GravityJumpController({
    floorY: 600,
    targetY: 600 - TARGET_HEIGHT,
    gravity,
  });
  jump.requestJump(0);

  let result = jump.snapshot();
  for (let now = 16; now < 7_000 && !result.landed; now += 16) {
    result = jump.step(0.016, now);
  }
  return result;
};

describe('GravityJumpController', () => {
  it('lets a moon jump cross the target that earth cannot reach', () => {
    expect(simulate(CELESTIAL_BODIES.earth.gravity).reachedTarget).toBe(false);
    expect(simulate(CELESTIAL_BODIES.moon.gravity).reachedTarget).toBe(true);
  });

  it('consumes a press buffered before landing', () => {
    const jump = new GravityJumpController({ floorY: 600, targetY: 290, gravity: 980 });
    jump.requestJump(0);

    for (let now = 16; now < 752; now += 16) {
      jump.step(0.016, now);
    }

    jump.requestJump(752);
    let result = jump.snapshot();
    for (let now = 768; now <= 912; now += 16) {
      result = jump.step(0.016, now);
    }

    expect(result.velocityY).toBeLessThan(0);
  });

  it('emits the target event only on the frame it is crossed', () => {
    const jump = new GravityJumpController({
      floorY: 600,
      targetY: 600 - TARGET_HEIGHT,
      gravity: CELESTIAL_BODIES.moon.gravity,
    });
    jump.requestJump(0);

    let eventCount = 0;
    for (let now = 16; now < 7_000; now += 16) {
      if (jump.step(0.016, now).targetReachedThisFrame) eventCount += 1;
    }

    expect(eventCount).toBe(1);
  });
});
