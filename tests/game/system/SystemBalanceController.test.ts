import { describe, expect, it } from 'vitest';
import {
  MASS_CORE_IDS,
  SystemBalanceController,
  circularSpeedMultiplier,
  classifySystemFlight,
  escapeSpeedMultiplier,
} from '../../../src/game/system/SystemBalanceController';

const installAllCores = (controller: SystemBalanceController): void => {
  MASS_CORE_IDS.forEach((coreId) => {
    controller.collectCore(coreId);
    controller.installCarriedCore();
  });
};

describe('SystemBalanceController', () => {
  it('builds one central body from M to 4M by carrying and installing three cores', () => {
    const controller = new SystemBalanceController();

    expect(controller.snapshot()).toMatchObject({
      massMultiplier: 1,
      carriedCoreId: null,
      installedCoreIds: [],
      flightStatus: 'original',
    });

    expect(controller.collectCore('amber')).toMatchObject({
      status: 'success',
      event: 'core_collected',
      state: { carriedCoreId: 'amber' },
    });
    expect(controller.collectCore('cyan')).toMatchObject({
      status: 'failure',
      reason: 'already_carrying_core',
    });
    expect(controller.installCarriedCore()).toMatchObject({
      status: 'success',
      event: 'core_installed',
      state: { massMultiplier: 2 },
    });

    controller.collectCore('cyan');
    controller.installCarriedCore();
    controller.collectCore('violet');
    expect(controller.installCarriedCore()).toMatchObject({
      status: 'success',
      event: 'mass_upgrade_completed',
      state: {
        massMultiplier: 4,
        flightStatus: 'inward',
      },
    });
  });

  it('derives circular and escape speed from the mass multiplier', () => {
    expect(circularSpeedMultiplier(1)).toBe(1);
    expect(circularSpeedMultiplier(4)).toBe(2);
    expect(escapeSpeedMultiplier(4)).toBeCloseTo(2.828, 3);
  });

  it('makes the original v fall inward, 2v circular, and 3v escape at 4M', () => {
    expect(classifySystemFlight(4, 'weak')).toBe('inward');
    expect(classifySystemFlight(4, 'matched')).toBe('stable');
    expect(classifySystemFlight(4, 'strong')).toBe('escape');
  });

  it('requires the full mass upgrade and a physical drive selection before launch', () => {
    const controller = new SystemBalanceController();

    expect(controller.selectDrive('matched')).toMatchObject({
      status: 'failure',
      reason: 'mass_upgrade_incomplete',
    });
    expect(controller.launch()).toMatchObject({
      status: 'failure',
      reason: 'mass_upgrade_incomplete',
    });

    installAllCores(controller);
    expect(controller.launch()).toMatchObject({
      status: 'failure',
      reason: 'drive_not_selected',
    });
  });

  it('locks one bridge segment per complete stable orbit and then permits exit', () => {
    const controller = new SystemBalanceController();
    installAllCores(controller);
    controller.selectDrive('matched');

    expect(controller.launch()).toMatchObject({
      status: 'success',
      event: 'orbit_stable',
      state: { launchAttempts: 1, flightStatus: 'stable' },
    });
    expect(controller.reachExit()).toMatchObject({
      status: 'failure',
      reason: 'bridge_not_locked',
    });

    expect(controller.recordStableOrbit()).toMatchObject({
      event: 'bridge_lock_advanced',
      state: { bridgeLocks: 1, bridgeLocked: false },
    });
    controller.recordStableOrbit();
    expect(controller.recordStableOrbit()).toMatchObject({
      event: 'bridge_locked',
      state: { bridgeLocks: 3, bridgeLocked: true },
    });
    expect(controller.reachExit()).toMatchObject({
      status: 'success',
      event: 'level_completed',
      state: { exitReached: true },
    });
  });

  it('awards stars by launch attempts while preserving failure learning', () => {
    const controller = new SystemBalanceController();
    installAllCores(controller);

    controller.selectDrive('weak');
    controller.launch();
    controller.selectDrive('strong');
    controller.launch();
    controller.selectDrive('matched');
    controller.launch();

    expect(controller.snapshot()).toMatchObject({
      launchAttempts: 3,
      flightStatus: 'stable',
    });
    expect(controller.earnedStars()).toBe(2);
  });
});
