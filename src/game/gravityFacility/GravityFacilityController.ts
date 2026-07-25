export type GravityMode = 'earth' | 'mars' | 'moon';

export type GravityFacilityFailureReason =
  | 'level_completed'
  | 'upper_fuse_requires_moon_gravity'
  | 'upper_fuse_already_collected'
  | 'isolation_gate_closed'
  | 'lower_fuse_already_collected'
  | 'both_fuses_required'
  | 'fuses_already_installed'
  | 'exit_unpowered';

export interface GravityFacilitySnapshot {
  gravityMode: GravityMode;
  gravitySwitchCount: number;
  pressurePlateDepressed: boolean;
  gateOpen: boolean;
  upperFuseCollected: boolean;
  lowerFuseCollected: boolean;
  fusesInstalled: boolean;
  exitPowered: boolean;
  completed: boolean;
  stars: 1 | 2 | 3;
}

export type GravityFacilityActionResult =
  | {
      status: 'success';
      state: GravityFacilitySnapshot;
    }
  | {
      status: 'failure';
      reason: GravityFacilityFailureReason;
      state: GravityFacilitySnapshot;
    };

const starsForSwitchCount = (switchCount: number): 1 | 2 | 3 => {
  if (switchCount <= 2) return 3;
  if (switchCount <= 4) return 2;
  return 1;
};

export class GravityFacilityController {
  private gravityMode: GravityMode = 'mars';
  private gravitySwitchCount = 0;
  private upperFuseCollected = false;
  private lowerFuseCollected = false;
  private fusesInstalled = false;
  private completed = false;
  private gateLatchedOpen = false;

  selectGravity(mode: GravityMode): GravityFacilityActionResult {
    if (this.completed) return this.failure('level_completed');

    if (mode !== this.gravityMode) {
      this.gravityMode = mode;
      this.gravitySwitchCount += 1;
    }
    if (mode === 'earth') {
      this.gateLatchedOpen = true;
    }

    return this.success();
  }

  collectUpperFuse(): GravityFacilityActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.upperFuseCollected) return this.failure('upper_fuse_already_collected');
    if (this.gravityMode !== 'moon') {
      return this.failure('upper_fuse_requires_moon_gravity');
    }

    this.upperFuseCollected = true;
    return this.success();
  }

  collectLowerFuse(): GravityFacilityActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.lowerFuseCollected) return this.failure('lower_fuse_already_collected');
    if (!this.isGateOpen()) return this.failure('isolation_gate_closed');

    this.lowerFuseCollected = true;
    return this.success();
  }

  installFuses(): GravityFacilityActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.fusesInstalled) return this.failure('fuses_already_installed');
    if (!this.upperFuseCollected || !this.lowerFuseCollected) {
      return this.failure('both_fuses_required');
    }

    this.fusesInstalled = true;
    return this.success();
  }

  reachExit(): GravityFacilityActionResult {
    if (this.completed) return this.failure('level_completed');
    if (!this.fusesInstalled) return this.failure('exit_unpowered');

    this.completed = true;
    return this.success();
  }

  snapshot(): GravityFacilitySnapshot {
    const pressurePlateDepressed = this.gravityMode === 'earth';
    return {
      gravityMode: this.gravityMode,
      gravitySwitchCount: this.gravitySwitchCount,
      pressurePlateDepressed,
      gateOpen: this.isGateOpen(),
      upperFuseCollected: this.upperFuseCollected,
      lowerFuseCollected: this.lowerFuseCollected,
      fusesInstalled: this.fusesInstalled,
      exitPowered: this.fusesInstalled,
      completed: this.completed,
      stars: starsForSwitchCount(this.gravitySwitchCount),
    };
  }

  private isGateOpen(): boolean {
    return this.gateLatchedOpen;
  }

  private success(): GravityFacilityActionResult {
    return { status: 'success', state: this.snapshot() };
  }

  private failure(reason: GravityFacilityFailureReason): GravityFacilityActionResult {
    return { status: 'failure', reason, state: this.snapshot() };
  }
}
