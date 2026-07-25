import { describe, expect, it } from 'vitest';
import {
  calculateOrbitTelemetry,
  OrbitInsertionController,
  predictCoastPath,
  type OrbitInsertionConfig,
} from '../../../src/game/orbit/OrbitInsertionController';

const config: OrbitInsertionConfig = {
  gravitationalParameter: 1,
  planetRadius: 1,
  atmosphereRadius: 1.18,
  escapeRadius: 4,
  startPosition: { x: 0, y: -1.08 },
  startVelocity: { x: 0, y: 0 },
  initialOrientationRadians: -Math.PI / 2,
  thrustAcceleration: 1.6,
  turnRateRadiansPerSecond: Math.PI / 2,
  fuelCapacity: 1,
  fuelBurnRate: 0.12,
  stableHoldSeconds: 0.4,
  maximumFlightSeconds: 40,
};

describe('calculateOrbitTelemetry', () => {
  it('recognizes a circular orbit above the atmosphere', () => {
    const radius = 1.5;
    const circularSpeed = Math.sqrt(config.gravitationalParameter / radius);
    const telemetry = calculateOrbitTelemetry(
      { x: radius, y: 0 },
      { x: 0, y: circularSpeed },
      config,
    );

    expect(telemetry.closedOrbit).toBe(true);
    expect(telemetry.safeOrbit).toBe(true);
    expect(telemetry.periapsisRadius).toBeCloseTo(radius, 5);
    expect(telemetry.apoapsisRadius).toBeCloseTo(radius, 5);
    expect(telemetry.tangentialSpeed).toBeCloseTo(circularSpeed, 5);
  });

  it('distinguishes a trajectory whose low point crosses the atmosphere', () => {
    const telemetry = calculateOrbitTelemetry(
      { x: 0, y: -1.5 },
      { x: 0.7, y: 0 },
      config,
    );

    expect(telemetry.closedOrbit).toBe(true);
    expect(telemetry.safeOrbit).toBe(false);
    expect(telemetry.periapsisRadius).not.toBeNull();
    expect(telemetry.periapsisRadius ?? Infinity).toBeLessThan(config.atmosphereRadius);
  });
});

describe('OrbitInsertionController', () => {
  it('waits on the launch rail until thrust begins', () => {
    const controller = new OrbitInsertionController(config);
    const before = controller.snapshot();
    const after = controller.step(1 / 60, { turn: 0, thrust: false });

    expect(after.status).toBe('ready');
    expect(after.position).toEqual(before.position);
    expect(after.fuel).toBe(before.fuel);
  });

  it('uses fuel and accelerates along the chosen engine direction', () => {
    const controller = new OrbitInsertionController(config);
    const snapshot = controller.step(0.05, { turn: 0, thrust: true });

    expect(snapshot.status).toBe('flight');
    expect(snapshot.fuel).toBeLessThan(config.fuelCapacity);
    expect(snapshot.velocity.y).toBeLessThan(0);
  });

  it('keeps the craft in the launch guide during the short control grace period', () => {
    const controller = new OrbitInsertionController({
      ...config,
      launchGraceSeconds: 0.9,
      initialOrientationRadians: 0,
    });

    let snapshot = controller.snapshot();
    for (let index = 0; index < 60; index += 1) {
      snapshot = controller.step(1 / 120, { turn: 0, thrust: true });
    }

    expect(snapshot.status).toBe('flight');
    expect(snapshot.telemetry.radius).toBeGreaterThan(config.planetRadius);
  });

  it('marks a safe coast orbit stable after the hold time', () => {
    const radius = 1.5;
    const circularSpeed = Math.sqrt(config.gravitationalParameter / radius);
    const controller = new OrbitInsertionController({
      ...config,
      startPosition: { x: radius, y: 0 },
      startVelocity: { x: 0, y: circularSpeed },
      initialOrientationRadians: Math.PI / 2,
    });

    controller.step(0.01, { turn: 0, thrust: true });
    let snapshot = controller.snapshot();
    for (let index = 0; index < 20 && snapshot.status === 'flight'; index += 1) {
      snapshot = controller.step(0.05, { turn: 0, thrust: false });
    }

    expect(snapshot.status).toBe('stable');
  });

  it('supports a forgiving climb-then-turn flight plan', () => {
    const levelConfig = {
      ...config,
      atmosphereRadius: 1.16,
      startPosition: { x: 0, y: -1.16 },
      thrustAcceleration: 1.15,
      turnRateRadiansPerSecond: Math.PI * 120 / 180,
      stableHoldSeconds: 0.75,
    };
    const plans = [
      { thrustUntil: 1.25, turnFrom: 0.08, turnUntil: 0.83 },
      { thrustUntil: 1.3, turnFrom: 0.12, turnUntil: 0.87 },
      { thrustUntil: 1.35, turnFrom: 0.16, turnUntil: 0.91 },
    ];

    plans.forEach((plan) => {
      const controller = new OrbitInsertionController(levelConfig);
      let snapshot = controller.snapshot();
      for (let step = 0; step < 3_600 && snapshot.status !== 'stable'; step += 1) {
        const elapsed = step / 120;
        snapshot = controller.step(1 / 120, {
          thrust: elapsed < plan.thrustUntil,
          turn: elapsed >= plan.turnFrom && elapsed < plan.turnUntil ? 1 : 0,
        });
        if (snapshot.status === 'impact' || snapshot.status === 'escape') break;
      }

      expect(snapshot.status, JSON.stringify({ plan, telemetry: snapshot.telemetry })).toBe('stable');
      expect(snapshot.telemetry.periapsisRadius ?? 0).toBeGreaterThanOrEqual(1.16);
      expect(snapshot.fuel).toBeGreaterThan(0.65);
    });
  });
});

describe('predictCoastPath', () => {
  it('returns a closed-looking path for circular initial conditions', () => {
    const radius = 1.5;
    const path = predictCoastPath(
      {
        position: { x: radius, y: 0 },
        velocity: { x: 0, y: Math.sqrt(config.gravitationalParameter / radius) },
      },
      config,
      800,
      0.012,
    );

    expect(path.length).toBeGreaterThan(100);
    expect(Math.min(...path.map((point) => Math.hypot(point.x, point.y)))).toBeGreaterThan(1.45);
    expect(Math.max(...path.map((point) => Math.hypot(point.x, point.y)))).toBeLessThan(1.55);
  });
});
