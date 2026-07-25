import { describe, expect, it } from 'vitest';
import {
  evaluatePlanetOrbit,
  PlanetForgeController,
} from '../../../src/game/planet/PlanetOrbitController';

describe('PlanetForgeController', () => {
  it('requires all three collected resources before forging', () => {
    const forge = new PlanetForgeController();
    forge.collect('rock');
    forge.collect('water');
    forge.install('rock');
    forge.install('water');

    expect(forge.canForge()).toBe(false);
    expect(forge.install('atmosphere')).toBe(false);

    forge.collect('atmosphere');
    forge.install('atmosphere');
    expect(forge.canForge()).toBe(true);
  });
});

describe('evaluatePlanetOrbit', () => {
  it('requires less tangential speed at greater distance', () => {
    expect(evaluatePlanetOrbit('near', 'strong').outcome).toBe('stable');
    expect(evaluatePlanetOrbit('middle', 'medium').outcome).toBe('stable');
    expect(evaluatePlanetOrbit('far', 'weak').outcome).toBe('stable');
  });

  it('shows non-matching combinations as physical consequences', () => {
    expect(evaluatePlanetOrbit('near', 'weak').outcome).toBe('fall');
    expect(evaluatePlanetOrbit('middle', 'strong').outcome).toBe('danger');
    expect(evaluatePlanetOrbit('far', 'strong').outcome).toBe('escape');
  });
});
