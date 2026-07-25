export const MASS_CORE_IDS = ['amber', 'cyan', 'violet'] as const;

export type MassCoreId = typeof MASS_CORE_IDS[number];
export type DriveStrength = 'weak' | 'matched' | 'strong';
export type SystemFlightStatus = 'original' | 'inward' | 'stable' | 'escape';

export interface SystemBalanceState {
  installedCoreIds: MassCoreId[];
  carriedCoreId: MassCoreId | null;
  massMultiplier: number;
  selectedDrive: DriveStrength | null;
  flightStatus: SystemFlightStatus;
  launchAttempts: number;
  bridgeLocks: number;
  bridgeLocked: boolean;
  exitReached: boolean;
}

export type SystemBalanceFailureReason =
  | 'core_already_used'
  | 'already_carrying_core'
  | 'no_core_carried'
  | 'mass_upgrade_incomplete'
  | 'drive_not_selected'
  | 'stable_orbit_required'
  | 'bridge_not_locked'
  | 'exit_already_reached';

export type SystemBalanceEvent =
  | 'core_collected'
  | 'core_installed'
  | 'mass_upgrade_completed'
  | 'drive_selected'
  | 'orbit_inward'
  | 'orbit_stable'
  | 'satellite_escaped'
  | 'bridge_lock_advanced'
  | 'bridge_locked'
  | 'level_completed';

export type SystemBalanceResult =
  | {
      status: 'success';
      event: SystemBalanceEvent;
      state: SystemBalanceState;
    }
  | {
      status: 'failure';
      reason: SystemBalanceFailureReason;
      state: SystemBalanceState;
    };

export const DRIVE_SPEED_MULTIPLIER: Record<DriveStrength, number> = {
  weak: 1,
  matched: 2,
  strong: 3,
};

export const circularSpeedMultiplier = (massMultiplier: number): number => (
  Math.sqrt(Math.max(0, massMultiplier))
);

export const escapeSpeedMultiplier = (massMultiplier: number): number => (
  Math.sqrt(2 * Math.max(0, massMultiplier))
);

export const classifySystemFlight = (
  massMultiplier: number,
  drive: DriveStrength,
): Exclude<SystemFlightStatus, 'original'> => {
  const speed = DRIVE_SPEED_MULTIPLIER[drive];
  const circularSpeed = circularSpeedMultiplier(massMultiplier);
  const escapeSpeed = escapeSpeedMultiplier(massMultiplier);

  if (speed >= escapeSpeed) return 'escape';
  if (Math.abs(speed - circularSpeed) <= 0.001) return 'stable';
  return 'inward';
};

export class SystemBalanceController {
  private installedCoreIds: MassCoreId[] = [];
  private carriedCoreId: MassCoreId | null = null;
  private selectedDrive: DriveStrength | null = null;
  private flightStatus: SystemFlightStatus = 'original';
  private launchAttempts = 0;
  private bridgeLocks = 0;
  private exitReached = false;

  snapshot(): SystemBalanceState {
    return {
      installedCoreIds: [...this.installedCoreIds],
      carriedCoreId: this.carriedCoreId,
      massMultiplier: 1 + this.installedCoreIds.length,
      selectedDrive: this.selectedDrive,
      flightStatus: this.flightStatus,
      launchAttempts: this.launchAttempts,
      bridgeLocks: this.bridgeLocks,
      bridgeLocked: this.bridgeLocks >= 3,
      exitReached: this.exitReached,
    };
  }

  collectCore(coreId: MassCoreId): SystemBalanceResult {
    if (this.installedCoreIds.includes(coreId) || this.carriedCoreId === coreId) {
      return this.failure('core_already_used');
    }
    if (this.carriedCoreId !== null) {
      return this.failure('already_carrying_core');
    }

    this.carriedCoreId = coreId;
    return this.success('core_collected');
  }

  installCarriedCore(): SystemBalanceResult {
    if (this.carriedCoreId === null) return this.failure('no_core_carried');

    this.installedCoreIds.push(this.carriedCoreId);
    this.carriedCoreId = null;
    if (this.installedCoreIds.length === MASS_CORE_IDS.length) {
      this.flightStatus = 'inward';
      return this.success('mass_upgrade_completed');
    }
    return this.success('core_installed');
  }

  selectDrive(drive: DriveStrength): SystemBalanceResult {
    if (this.installedCoreIds.length < MASS_CORE_IDS.length) {
      return this.failure('mass_upgrade_incomplete');
    }

    this.selectedDrive = drive;
    return this.success('drive_selected');
  }

  launch(): SystemBalanceResult {
    if (this.installedCoreIds.length < MASS_CORE_IDS.length) {
      return this.failure('mass_upgrade_incomplete');
    }
    if (this.selectedDrive === null) return this.failure('drive_not_selected');

    this.launchAttempts += 1;
    this.flightStatus = classifySystemFlight(
      1 + this.installedCoreIds.length,
      this.selectedDrive,
    );

    if (this.flightStatus === 'stable') return this.success('orbit_stable');
    if (this.flightStatus === 'escape') return this.success('satellite_escaped');
    return this.success('orbit_inward');
  }

  recordStableOrbit(): SystemBalanceResult {
    if (this.flightStatus !== 'stable') return this.failure('stable_orbit_required');
    if (this.bridgeLocks < 3) this.bridgeLocks += 1;
    return this.success(this.bridgeLocks >= 3 ? 'bridge_locked' : 'bridge_lock_advanced');
  }

  reachExit(): SystemBalanceResult {
    if (this.exitReached) return this.failure('exit_already_reached');
    if (this.bridgeLocks < 3) return this.failure('bridge_not_locked');

    this.exitReached = true;
    return this.success('level_completed');
  }

  earnedStars(): 1 | 2 | 3 {
    if (this.launchAttempts <= 1) return 3;
    if (this.launchAttempts <= 3) return 2;
    return 1;
  }

  private success(event: SystemBalanceEvent): SystemBalanceResult {
    return { status: 'success', event, state: this.snapshot() };
  }

  private failure(reason: SystemBalanceFailureReason): SystemBalanceResult {
    return { status: 'failure', reason, state: this.snapshot() };
  }
}
