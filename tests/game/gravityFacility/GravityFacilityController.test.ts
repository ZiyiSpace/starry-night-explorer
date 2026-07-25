import { describe, expect, it } from 'vitest';
import { GravityFacilityController } from '../../../src/game/gravityFacility/GravityFacilityController';

describe('GravityFacilityController', () => {
  it('starts on Mars with the pressure plate released and isolation gate closed', () => {
    const controller = new GravityFacilityController();

    expect(controller.snapshot()).toMatchObject({
      gravityMode: 'mars',
      gravitySwitchCount: 0,
      pressurePlateDepressed: false,
      gateOpen: false,
      upperFuseCollected: false,
      lowerFuseCollected: false,
      fusesInstalled: false,
      exitPowered: false,
      completed: false,
    });
  });

  it('requires Moon gravity to reach the upper fuse', () => {
    const controller = new GravityFacilityController();

    expect(controller.collectUpperFuse()).toMatchObject({
      status: 'failure',
      reason: 'upper_fuse_requires_moon_gravity',
    });

    controller.selectGravity('moon');

    expect(controller.collectUpperFuse()).toMatchObject({
      status: 'success',
      state: { upperFuseCollected: true },
    });
    expect(controller.collectUpperFuse()).toMatchObject({
      status: 'failure',
      reason: 'upper_fuse_already_collected',
    });
  });

  it('uses Earth gravity to make the counterweight depress the plate and open the gate', () => {
    const controller = new GravityFacilityController();

    expect(controller.collectLowerFuse()).toMatchObject({
      status: 'failure',
      reason: 'isolation_gate_closed',
    });

    const earthResult = controller.selectGravity('earth');
    expect(earthResult).toMatchObject({
      status: 'success',
      state: {
        pressurePlateDepressed: true,
        gateOpen: true,
      },
    });
    expect(controller.collectLowerFuse()).toMatchObject({
      status: 'success',
      state: { lowerFuseCollected: true },
    });
  });

  it('mechanically latches the gate after Earth gravity opens it', () => {
    const controller = new GravityFacilityController();

    controller.selectGravity('earth');
    controller.selectGravity('moon');

    expect(controller.snapshot()).toMatchObject({
      gravityMode: 'moon',
      pressurePlateDepressed: false,
      gateOpen: true,
    });
  });

  it('does not power the exit until both fuses have been collected and installed', () => {
    const controller = new GravityFacilityController();

    expect(controller.installFuses()).toMatchObject({
      status: 'failure',
      reason: 'both_fuses_required',
    });
    expect(controller.reachExit()).toMatchObject({
      status: 'failure',
      reason: 'exit_unpowered',
    });

    controller.selectGravity('moon');
    controller.collectUpperFuse();
    expect(controller.installFuses()).toMatchObject({
      status: 'failure',
      reason: 'both_fuses_required',
    });

    controller.selectGravity('earth');
    controller.collectLowerFuse();
    expect(controller.installFuses()).toMatchObject({
      status: 'success',
      state: {
        fusesInstalled: true,
        exitPowered: true,
      },
    });
  });

  it('completes the optimal Moon-to-Earth solution with three stars', () => {
    const controller = new GravityFacilityController();

    controller.selectGravity('moon');
    controller.collectUpperFuse();
    controller.selectGravity('earth');
    controller.collectLowerFuse();
    controller.installFuses();
    const result = controller.reachExit();

    expect(result).toEqual({
      status: 'success',
      state: {
        gravityMode: 'earth',
        gravitySwitchCount: 2,
        pressurePlateDepressed: true,
        gateOpen: true,
        upperFuseCollected: true,
        lowerFuseCollected: true,
        fusesInstalled: true,
        exitPowered: true,
        completed: true,
        stars: 3,
      },
    });
    expect(controller.selectGravity('mars')).toMatchObject({
      status: 'failure',
      reason: 'level_completed',
    });
  });

  it('reduces the rating when the player changes gravity unnecessarily', () => {
    const twoStarController = new GravityFacilityController();
    twoStarController.selectGravity('earth');
    twoStarController.selectGravity('mars');
    twoStarController.selectGravity('moon');
    twoStarController.collectUpperFuse();
    twoStarController.selectGravity('earth');
    expect(twoStarController.snapshot()).toMatchObject({
      gravitySwitchCount: 4,
      stars: 2,
    });

    const oneStarController = new GravityFacilityController();
    oneStarController.selectGravity('earth');
    oneStarController.selectGravity('moon');
    oneStarController.selectGravity('mars');
    oneStarController.selectGravity('earth');
    oneStarController.selectGravity('moon');
    expect(oneStarController.snapshot()).toMatchObject({
      gravitySwitchCount: 5,
      stars: 1,
    });
  });

  it('does not count selecting the active gravity as another switch', () => {
    const controller = new GravityFacilityController();

    controller.selectGravity('mars');
    controller.selectGravity('mars');

    expect(controller.snapshot().gravitySwitchCount).toBe(0);
  });
});
