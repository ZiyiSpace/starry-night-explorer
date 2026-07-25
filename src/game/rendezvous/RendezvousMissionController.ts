export type RendezvousSupply = 'oxygen' | 'tether';

export type RendezvousPhase =
  | 'preparation'
  | 'waiting'
  | 'flight'
  | 'capture'
  | 'return'
  | 'escort'
  | 'repair'
  | 'exit'
  | 'complete';

export type RendezvousOutcome =
  | 'none'
  | 'early'
  | 'late'
  | 'capture-missed'
  | 'captured';

export type RendezvousFailureReason =
  | 'level_completed'
  | 'supply_already_collected'
  | 'both_supplies_required'
  | 'wrong_phase'
  | 'ship_not_loaded';

export interface RendezvousMissionSnapshot {
  phase: RendezvousPhase;
  oxygenCollected: boolean;
  tetherCollected: boolean;
  shipLoaded: boolean;
  targetProgress: number;
  targetTimeToIntercept: number;
  launchAttempts: number;
  flightProgress: number;
  captureRemaining: number;
  returnProgress: number;
  lastOutcome: RendezvousOutcome;
  timingDeltaSeconds: number | null;
  engineerRescued: boolean;
  repairProgress: number;
  doorRepaired: boolean;
  completed: boolean;
  stars: 1 | 2 | 3;
}

export type RendezvousActionResult =
  | { status: 'success'; state: RendezvousMissionSnapshot }
  | {
      status: 'failure';
      reason: RendezvousFailureReason;
      state: RendezvousMissionSnapshot;
    };

export const RENDEZVOUS_TIMING = {
  targetCycleSeconds: 8,
  shipFlightSeconds: 3,
  interceptToleranceSeconds: 1.2,
  precisionToleranceSeconds: 0.45,
  captureWindowSeconds: 2.8,
  returnSeconds: 1.8,
  repairSeconds: 2.2,
} as const;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const starsForPerformance = (
  attempts: number,
  timingDeltaSeconds: number | null,
): 1 | 2 | 3 => {
  if (
    attempts <= 1
    && Math.abs(timingDeltaSeconds ?? Number.POSITIVE_INFINITY)
      <= RENDEZVOUS_TIMING.precisionToleranceSeconds
  ) return 3;
  if (attempts <= 3) return 2;
  return 1;
};

/**
 * 轨道交会关卡的纯逻辑状态机。
 *
 * 目标每 8 秒经过一次固定交会点，救援船飞到该点固定需要 3 秒。
 * 玩家不能选择答案，只能观察运动并决定真实的发射时刻。
 */
export class RendezvousMissionController {
  private phase: RendezvousPhase = 'preparation';
  private oxygenCollected = false;
  private tetherCollected = false;
  private shipLoaded = false;
  private targetClock = 4;
  private launchAttempts = 0;
  private flightElapsed = 0;
  private captureRemaining = 0;
  private returnElapsed = 0;
  private repairElapsed = 0;
  private launchTargetEta: number | null = null;
  private timingDeltaSeconds: number | null = null;
  private lastOutcome: RendezvousOutcome = 'none';
  private engineerRescued = false;
  private doorRepaired = false;
  private completed = false;

  collectSupply(supply: RendezvousSupply): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'preparation') return this.failure('wrong_phase');

    if (supply === 'oxygen') {
      if (this.oxygenCollected) return this.failure('supply_already_collected');
      this.oxygenCollected = true;
    } else {
      if (this.tetherCollected) return this.failure('supply_already_collected');
      this.tetherCollected = true;
    }
    return this.success();
  }

  loadShip(): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'preparation') return this.failure('wrong_phase');
    if (!this.oxygenCollected || !this.tetherCollected) {
      return this.failure('both_supplies_required');
    }

    this.shipLoaded = true;
    this.phase = 'waiting';
    return this.success();
  }

  launch(): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'waiting') return this.failure('wrong_phase');
    if (!this.shipLoaded) return this.failure('ship_not_loaded');

    this.launchAttempts += 1;
    this.flightElapsed = 0;
    this.launchTargetEta = this.timeToIntercept();
    this.timingDeltaSeconds = this.launchTargetEta - RENDEZVOUS_TIMING.shipFlightSeconds;
    this.lastOutcome = 'none';
    this.phase = 'flight';
    return this.success();
  }

  fireTether(): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'capture') return this.failure('wrong_phase');

    this.lastOutcome = 'captured';
    this.engineerRescued = true;
    this.beginReturn();
    return this.success();
  }

  beginDoorRepair(): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'escort') return this.failure('wrong_phase');

    this.repairElapsed = 0;
    this.phase = 'repair';
    return this.success();
  }

  completeExit(): RendezvousActionResult {
    if (this.completed) return this.failure('level_completed');
    if (this.phase !== 'exit') return this.failure('wrong_phase');

    this.completed = true;
    this.phase = 'complete';
    return this.success();
  }

  advance(deltaSeconds: number): RendezvousMissionSnapshot {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || this.completed) {
      return this.snapshot();
    }

    this.advanceTarget(deltaSeconds);

    if (this.phase === 'flight') {
      this.flightElapsed = Math.min(
        RENDEZVOUS_TIMING.shipFlightSeconds,
        this.flightElapsed + deltaSeconds,
      );
      if (this.flightElapsed >= RENDEZVOUS_TIMING.shipFlightSeconds) {
        this.resolveArrival();
      }
    } else if (this.phase === 'capture') {
      this.captureRemaining = Math.max(0, this.captureRemaining - deltaSeconds);
      if (this.captureRemaining <= 0) {
        this.lastOutcome = 'capture-missed';
        this.beginReturn();
      }
    } else if (this.phase === 'return') {
      this.returnElapsed += deltaSeconds;
      if (this.returnElapsed >= RENDEZVOUS_TIMING.returnSeconds) {
        this.phase = this.engineerRescued ? 'escort' : 'waiting';
      }
    } else if (this.phase === 'repair') {
      this.repairElapsed = Math.min(
        RENDEZVOUS_TIMING.repairSeconds,
        this.repairElapsed + deltaSeconds,
      );
      if (this.repairElapsed >= RENDEZVOUS_TIMING.repairSeconds) {
        this.doorRepaired = true;
        this.phase = 'exit';
      }
    }

    return this.snapshot();
  }

  snapshot(): RendezvousMissionSnapshot {
    return {
      phase: this.phase,
      oxygenCollected: this.oxygenCollected,
      tetherCollected: this.tetherCollected,
      shipLoaded: this.shipLoaded,
      targetProgress: this.targetClock / RENDEZVOUS_TIMING.targetCycleSeconds,
      targetTimeToIntercept: this.timeToIntercept(),
      launchAttempts: this.launchAttempts,
      flightProgress: clamp01(
        this.flightElapsed / RENDEZVOUS_TIMING.shipFlightSeconds,
      ),
      captureRemaining: this.captureRemaining,
      returnProgress: clamp01(this.returnElapsed / RENDEZVOUS_TIMING.returnSeconds),
      lastOutcome: this.lastOutcome,
      timingDeltaSeconds: this.timingDeltaSeconds,
      engineerRescued: this.engineerRescued,
      repairProgress: clamp01(this.repairElapsed / RENDEZVOUS_TIMING.repairSeconds),
      doorRepaired: this.doorRepaired,
      completed: this.completed,
      stars: starsForPerformance(this.launchAttempts, this.timingDeltaSeconds),
    };
  }

  private advanceTarget(deltaSeconds: number): void {
    this.targetClock = (
      this.targetClock + deltaSeconds
    ) % RENDEZVOUS_TIMING.targetCycleSeconds;
  }

  private timeToIntercept(): number {
    const remaining = RENDEZVOUS_TIMING.targetCycleSeconds - this.targetClock;
    return remaining <= 0.000_001
      ? RENDEZVOUS_TIMING.targetCycleSeconds
      : remaining;
  }

  private resolveArrival(): void {
    const delta = this.timingDeltaSeconds ?? 0;
    if (delta > RENDEZVOUS_TIMING.interceptToleranceSeconds) {
      this.lastOutcome = 'early';
      this.beginReturn();
      return;
    }
    if (delta < -RENDEZVOUS_TIMING.interceptToleranceSeconds) {
      this.lastOutcome = 'late';
      this.beginReturn();
      return;
    }

    this.captureRemaining = RENDEZVOUS_TIMING.captureWindowSeconds;
    this.phase = 'capture';
  }

  private beginReturn(): void {
    this.returnElapsed = 0;
    this.phase = 'return';
  }

  private success(): RendezvousActionResult {
    return { status: 'success', state: this.snapshot() };
  }

  private failure(reason: RendezvousFailureReason): RendezvousActionResult {
    return { status: 'failure', reason, state: this.snapshot() };
  }
}
