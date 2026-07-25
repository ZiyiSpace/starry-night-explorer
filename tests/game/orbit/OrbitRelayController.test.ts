import { describe, expect, it } from 'vitest';
import {
  createRelayLaunchPlan,
  RELAY_MODEL,
} from '../../../src/game/orbit/OrbitRelayController';

describe('createRelayLaunchPlan', () => {
  it('shows that pointing outward does not create an orbit', () => {
    const plan = createRelayLaunchPlan({ direction: 'radial', speed: 'orbital' });

    expect(plan.outcome).toBe('return');
    expect(plan.telemetry.tangentialSpeed).toBeCloseTo(0);
    expect(plan.path.at(-1)).toBeDefined();
  });

  it('lets a slow tangential launch fall back into the atmosphere', () => {
    const plan = createRelayLaunchPlan({ direction: 'tangential', speed: 'low' });

    expect(plan.outcome).toBe('impact');
    expect(plan.telemetry.periapsisRadius).toBeLessThan(RELAY_MODEL.atmosphereRadius);
  });

  it('creates a safe closed orbit at tangential orbital speed', () => {
    const plan = createRelayLaunchPlan({ direction: 'tangential', speed: 'orbital' });

    expect(plan.outcome).toBe('stable');
    expect(plan.telemetry.safeOrbit).toBe(true);
    expect(plan.path.length).toBeGreaterThan(200);
  });

  it('escapes when tangential speed is above escape speed', () => {
    const plan = createRelayLaunchPlan({ direction: 'tangential', speed: 'escape' });

    expect(plan.outcome).toBe('escape');
    expect(plan.telemetry.specificEnergy).toBeGreaterThanOrEqual(0);
  });
});
