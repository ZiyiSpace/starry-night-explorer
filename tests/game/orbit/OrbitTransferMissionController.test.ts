import { describe, expect, it } from 'vitest';
import {
  OrbitTransferMissionController,
  pointOnTransferOrbit,
  sampleTransferOrbit,
} from '../../../src/game/orbit/OrbitTransferMissionController';

const prepareAndLaunch = (controller: OrbitTransferMissionController): void => {
  expect(controller.collectPropellant()).toBe('collected');
  expect(controller.collectPropellant()).toBe('collected');
  expect(controller.installTug()).toBe('tug-installed');
  expect(controller.launch()).toBe('launched');
};

const advance = (
  controller: OrbitTransferMissionController,
  seconds: number,
): void => {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.25) controller.step(0.25);
};

describe('OrbitTransferMissionController', () => {
  it('requires two propellant cartridges and the tug before launch', () => {
    const controller = new OrbitTransferMissionController();

    expect(controller.launch()).toBe('not-ready');
    controller.collectPropellant();
    controller.installTug();
    expect(controller.launch()).toBe('not-ready');
    controller.collectPropellant();
    expect(controller.launch()).toBe('launched');
  });

  it('uses the first burn to enter an ellipse with a higher apogee', () => {
    const controller = new OrbitTransferMissionController();
    prepareAndLaunch(controller);

    expect(controller.ignite()).toBe('first-burn');
    const snapshot = controller.snapshot();
    expect(snapshot.phase).toBe('transfer');
    expect(snapshot.propellant).toBe(1);
    expect(snapshot.orbitKind).toBe('transfer-ellipse');

    const perigee = pointOnTransferOrbit('transfer-ellipse', 0);
    const apogee = pointOnTransferOrbit('transfer-ellipse', Math.PI);
    expect(Math.hypot(perigee.x, perigee.y)).toBeCloseTo(1, 5);
    expect(Math.hypot(apogee.x, apogee.y)).toBeCloseTo(1.6, 5);
  });

  it('classifies a second burn before apogee as an eccentric failure', () => {
    const controller = new OrbitTransferMissionController();
    prepareAndLaunch(controller);
    controller.ignite();
    advance(controller, 2);

    expect(controller.ignite()).toBe('second-burn-early');
    expect(controller.snapshot()).toMatchObject({
      phase: 'failure',
      failure: 'early-burn',
      orbitKind: 'early-eccentric',
    });
  });

  it('classifies a second burn after apogee as a late eccentric failure', () => {
    const controller = new OrbitTransferMissionController();
    prepareAndLaunch(controller);
    controller.ignite();
    advance(controller, 6.5);

    expect(controller.ignite()).toBe('second-burn-late');
    expect(controller.snapshot()).toMatchObject({
      phase: 'failure',
      failure: 'late-burn',
      orbitKind: 'late-eccentric',
    });
  });

  it('falls back along the transfer ellipse when only one burn is made', () => {
    const controller = new OrbitTransferMissionController();
    prepareAndLaunch(controller);
    controller.ignite();

    advance(controller, 11.25);

    expect(controller.snapshot()).toMatchObject({
      phase: 'failure',
      failure: 'one-burn',
      burnCount: 1,
      orbitKind: 'transfer-ellipse',
    });
  });

  it('circularizes at apogee and reaches docking', () => {
    const controller = new OrbitTransferMissionController();
    prepareAndLaunch(controller);
    controller.ignite();
    advance(controller, 5);

    expect(controller.snapshot().inApogeeWindow).toBe(true);
    expect(controller.ignite()).toBe('second-burn-success');
    expect(controller.snapshot().orbitKind).toBe('high-circle');

    advance(controller, 3.5);
    expect(controller.snapshot().phase).toBe('docked');
    expect(controller.completeMission()).toBe(true);
    expect(controller.snapshot().phase).toBe('complete');
  });

  it('produces closed render paths for each real orbit shape', () => {
    const points = sampleTransferOrbit('late-eccentric', 48);
    expect(points).toHaveLength(49);
    expect(points[0].x).toBeCloseTo(points.at(-1)?.x ?? 0, 6);
    expect(points[0].y).toBeCloseTo(points.at(-1)?.y ?? 0, 6);
  });
});
