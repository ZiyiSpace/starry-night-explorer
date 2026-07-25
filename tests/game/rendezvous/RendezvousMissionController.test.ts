import { describe, expect, it } from 'vitest';
import {
  RENDEZVOUS_TIMING,
  RendezvousMissionController,
} from '../../../src/game/rendezvous/RendezvousMissionController';

const prepareShip = (controller: RendezvousMissionController): void => {
  controller.collectSupply('oxygen');
  controller.collectSupply('tether');
  controller.loadShip();
};

describe('RendezvousMissionController', () => {
  it('requires the oxygen pack and tether reel before launch operations begin', () => {
    const controller = new RendezvousMissionController();

    expect(controller.loadShip()).toMatchObject({
      status: 'failure',
      reason: 'both_supplies_required',
    });
    controller.collectSupply('oxygen');
    expect(controller.loadShip()).toMatchObject({
      status: 'failure',
      reason: 'both_supplies_required',
    });
    controller.collectSupply('tether');
    expect(controller.loadShip()).toMatchObject({
      status: 'success',
      state: { phase: 'waiting', shipLoaded: true },
    });
  });

  it('classifies a launch far outside the forgiving window as early', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);
    controller.advance(4.1);

    controller.launch();
    controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    expect(controller.snapshot()).toMatchObject({
      phase: 'return',
      lastOutcome: 'early',
      launchAttempts: 1,
    });
    expect(controller.snapshot().timingDeltaSeconds).toBeGreaterThan(
      RENDEZVOUS_TIMING.interceptToleranceSeconds,
    );
  });

  it('classifies a launch after the window as late', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);
    controller.advance(2.5);

    controller.launch();
    controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    expect(controller.snapshot()).toMatchObject({
      phase: 'return',
      lastOutcome: 'late',
    });
    expect(controller.snapshot().timingDeltaSeconds).toBeLessThan(
      -RENDEZVOUS_TIMING.interceptToleranceSeconds,
    );
  });

  it('accepts a forgiving launch window but reserves three stars for precise timing', () => {
    const precise = new RendezvousMissionController();
    prepareShip(precise);
    precise.advance(1);
    precise.launch();
    precise.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    expect(precise.snapshot()).toMatchObject({
      phase: 'capture',
      timingDeltaSeconds: 0,
      stars: 3,
    });

    const forgiving = new RendezvousMissionController();
    prepareShip(forgiving);
    forgiving.advance(1.8);
    forgiving.launch();
    forgiving.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    expect(forgiving.snapshot()).toMatchObject({
      phase: 'capture',
      stars: 2,
    });
    expect(forgiving.snapshot().timingDeltaSeconds).toBeCloseTo(-0.8, 5);
  });

  it('opens a manual tether window when both vehicles reach the point together', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);
    controller.advance(1);

    controller.launch();
    controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    expect(controller.snapshot()).toMatchObject({
      phase: 'capture',
      timingDeltaSeconds: 0,
      captureRemaining: RENDEZVOUS_TIMING.captureWindowSeconds,
    });
    expect(controller.fireTether()).toMatchObject({
      status: 'success',
      state: {
        phase: 'return',
        lastOutcome: 'captured',
        engineerRescued: true,
      },
    });
  });

  it('makes the ship return if the player misses the tether window', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);
    controller.advance(1);
    controller.launch();
    controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);

    controller.advance(RENDEZVOUS_TIMING.captureWindowSeconds);

    expect(controller.snapshot()).toMatchObject({
      phase: 'return',
      lastOutcome: 'capture-missed',
      engineerRescued: false,
    });
  });

  it('completes rescue, repair and shared exit with three stars on the first launch', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);
    controller.advance(1);
    controller.launch();
    controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);
    controller.fireTether();
    controller.advance(RENDEZVOUS_TIMING.returnSeconds);

    expect(controller.snapshot().phase).toBe('escort');
    controller.beginDoorRepair();
    controller.advance(RENDEZVOUS_TIMING.repairSeconds);
    expect(controller.snapshot()).toMatchObject({
      phase: 'exit',
      doorRepaired: true,
    });

    expect(controller.completeExit()).toMatchObject({
      status: 'success',
      state: {
        phase: 'complete',
        completed: true,
        stars: 3,
      },
    });
  });

  it('reduces the rating after repeated launch attempts', () => {
    const controller = new RendezvousMissionController();
    prepareShip(controller);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const targetEta = controller.snapshot().targetTimeToIntercept;
      const waitForCenter = (
        targetEta - RENDEZVOUS_TIMING.shipFlightSeconds
        + RENDEZVOUS_TIMING.targetCycleSeconds
      ) % RENDEZVOUS_TIMING.targetCycleSeconds;
      controller.advance(waitForCenter);
      controller.launch();
      controller.advance(RENDEZVOUS_TIMING.shipFlightSeconds);
      controller.advance(RENDEZVOUS_TIMING.captureWindowSeconds);
      controller.advance(RENDEZVOUS_TIMING.returnSeconds);
    }

    expect(controller.snapshot()).toMatchObject({
      phase: 'waiting',
      launchAttempts: 4,
      stars: 1,
    });
  });
});
