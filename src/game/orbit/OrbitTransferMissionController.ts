export type TransferMissionPhase =
  | 'assembly'
  | 'low-orbit'
  | 'transfer'
  | 'failure'
  | 'high-orbit'
  | 'docked'
  | 'complete';

export type TransferFailure = 'one-burn' | 'early-burn' | 'late-burn';
export type TransferOrbitKind =
  | 'low-circle'
  | 'transfer-ellipse'
  | 'early-eccentric'
  | 'late-eccentric'
  | 'high-circle';

export interface TransferPoint {
  x: number;
  y: number;
}

export interface TransferMissionSnapshot {
  phase: TransferMissionPhase;
  propellant: number;
  tugInstalled: boolean;
  attempts: number;
  transferProgress: number;
  orbitAngle: number;
  burnCount: number;
  inApogeeWindow: boolean;
  failure: TransferFailure | null;
  orbitKind: TransferOrbitKind;
}

export type InteractionResult =
  | 'collected'
  | 'already-full'
  | 'tug-installed'
  | 'already-installed'
  | 'not-ready'
  | 'launched'
  | 'first-burn'
  | 'second-burn-success'
  | 'second-burn-early'
  | 'second-burn-late'
  | 'unavailable';

const TWO_PI = Math.PI * 2;
const TRANSFER_SECONDS = 10;
const APOGEE_WINDOW_START = 0.43;
const APOGEE_WINDOW_END = 0.57;

const normalizeAngle = (angle: number): number => (
  ((angle % TWO_PI) + TWO_PI) % TWO_PI
);

const pointOnFocusedEllipse = (
  angle: number,
  periapsis: number,
  apoapsis: number,
  rotation = 0,
): TransferPoint => {
  const eccentricity = (apoapsis - periapsis) / (apoapsis + periapsis);
  const semiLatusRectum = periapsis * (1 + eccentricity);
  const radius = semiLatusRectum / (1 + eccentricity * Math.cos(angle));
  const rotated = angle + rotation;
  return {
    x: radius * Math.cos(rotated),
    y: radius * Math.sin(rotated),
  };
};

export const pointOnTransferOrbit = (
  kind: TransferOrbitKind,
  angle: number,
): TransferPoint => {
  if (kind === 'low-circle') {
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }
  if (kind === 'high-circle') {
    return { x: 1.6 * Math.cos(angle), y: 1.6 * Math.sin(angle) };
  }
  if (kind === 'early-eccentric') {
    return pointOnFocusedEllipse(angle, 1.12, 1.73, -0.2);
  }
  if (kind === 'late-eccentric') {
    return pointOnFocusedEllipse(angle, 0.88, 1.62, 0.22);
  }
  return pointOnFocusedEllipse(angle, 1, 1.6);
};

export const sampleTransferOrbit = (
  kind: TransferOrbitKind,
  sampleCount = 96,
): TransferPoint[] => {
  const safeCount = Math.max(12, Math.floor(sampleCount));
  return Array.from({ length: safeCount + 1 }, (_, index) => (
    pointOnTransferOrbit(kind, (index / safeCount) * TWO_PI)
  ));
};

export class OrbitTransferMissionController {
  private phase: TransferMissionPhase = 'assembly';
  private propellant = 0;
  private tugInstalled = false;
  private attempts = 0;
  private transferProgress = 0;
  private orbitAngle = 0;
  private burnCount = 0;
  private failure: TransferFailure | null = null;
  private highOrbitElapsed = 0;

  collectPropellant(): InteractionResult {
    if (this.phase !== 'assembly') return 'unavailable';
    if (this.propellant >= 2) return 'already-full';
    this.propellant += 1;
    return 'collected';
  }

  installTug(): InteractionResult {
    if (this.phase !== 'assembly') return 'unavailable';
    if (this.tugInstalled) return 'already-installed';
    this.tugInstalled = true;
    return 'tug-installed';
  }

  launch(): InteractionResult {
    if (this.phase !== 'assembly') return 'unavailable';
    if (this.propellant < 2 || !this.tugInstalled) return 'not-ready';
    this.phase = 'low-orbit';
    this.orbitAngle = 0;
    return 'launched';
  }

  ignite(): InteractionResult {
    if (this.phase === 'low-orbit' && this.propellant === 2) {
      this.attempts += 1;
      this.propellant -= 1;
      this.burnCount = 1;
      this.transferProgress = 0;
      this.orbitAngle = 0;
      this.failure = null;
      this.phase = 'transfer';
      return 'first-burn';
    }

    if (this.phase !== 'transfer' || this.propellant < 1) return 'unavailable';

    this.propellant -= 1;
    this.burnCount = 2;
    if (this.transferProgress < APOGEE_WINDOW_START) {
      this.enterFailure('early-burn');
      return 'second-burn-early';
    }
    if (this.transferProgress > APOGEE_WINDOW_END) {
      this.enterFailure('late-burn');
      return 'second-burn-late';
    }

    this.phase = 'high-orbit';
    this.orbitAngle = Math.PI;
    this.highOrbitElapsed = 0;
    return 'second-burn-success';
  }

  step(deltaSeconds: number): TransferMissionSnapshot {
    const safeDelta = Math.max(0, Math.min(deltaSeconds, 0.25));

    if (this.phase === 'low-orbit') {
      this.orbitAngle = normalizeAngle(this.orbitAngle + safeDelta * 0.72);
    } else if (this.phase === 'transfer') {
      this.transferProgress += safeDelta / TRANSFER_SECONDS;
      this.orbitAngle = Math.min(TWO_PI, this.transferProgress * TWO_PI);
      if (this.transferProgress >= 0.96) this.enterFailure('one-burn');
    } else if (this.phase === 'failure') {
      this.orbitAngle = normalizeAngle(this.orbitAngle + safeDelta * 0.56);
    } else if (this.phase === 'high-orbit') {
      this.highOrbitElapsed += safeDelta;
      this.orbitAngle = normalizeAngle(this.orbitAngle + safeDelta * 0.45);
      if (this.highOrbitElapsed >= 3.2) this.phase = 'docked';
    }

    return this.snapshot();
  }

  retryFromLowOrbit(): boolean {
    if (this.phase !== 'failure') return false;
    this.phase = 'low-orbit';
    this.propellant = 2;
    this.transferProgress = 0;
    this.orbitAngle = 0;
    this.burnCount = 0;
    this.failure = null;
    return true;
  }

  completeMission(): boolean {
    if (this.phase !== 'docked') return false;
    this.phase = 'complete';
    return true;
  }

  snapshot(): TransferMissionSnapshot {
    const inApogeeWindow = this.phase === 'transfer'
      && this.transferProgress >= APOGEE_WINDOW_START
      && this.transferProgress <= APOGEE_WINDOW_END;
    return {
      phase: this.phase,
      propellant: this.propellant,
      tugInstalled: this.tugInstalled,
      attempts: this.attempts,
      transferProgress: this.transferProgress,
      orbitAngle: this.orbitAngle,
      burnCount: this.burnCount,
      inApogeeWindow,
      failure: this.failure,
      orbitKind: this.orbitKind(),
    };
  }

  private enterFailure(failure: TransferFailure): void {
    this.phase = 'failure';
    this.failure = failure;
    this.orbitAngle = this.transferProgress * TWO_PI;
  }

  private orbitKind(): TransferOrbitKind {
    if (this.phase === 'assembly' || this.phase === 'low-orbit') return 'low-circle';
    if (this.phase === 'high-orbit' || this.phase === 'docked' || this.phase === 'complete') {
      return 'high-circle';
    }
    if (this.failure === 'early-burn') return 'early-eccentric';
    if (this.failure === 'late-burn') return 'late-eccentric';
    return 'transfer-ellipse';
  }
}
