export interface OrbitVector {
  x: number;
  y: number;
}

export type OrbitFlightStatus =
  | 'ready'
  | 'flight'
  | 'stable'
  | 'impact'
  | 'escape'
  | 'stranded';

export interface OrbitInsertionConfig {
  gravitationalParameter: number;
  planetRadius: number;
  atmosphereRadius: number;
  maximumSafeApoapsisRadius?: number;
  escapeRadius: number;
  startPosition: OrbitVector;
  startVelocity: OrbitVector;
  initialOrientationRadians: number;
  thrustAcceleration: number;
  turnRateRadiansPerSecond: number;
  fuelCapacity: number;
  fuelBurnRate: number;
  launchGraceSeconds?: number;
  stableHoldSeconds: number;
  maximumFlightSeconds: number;
}

export interface OrbitControlInput {
  turn: -1 | 0 | 1;
  thrust: boolean;
}

export interface OrbitTelemetry {
  radius: number;
  altitude: number;
  speed: number;
  radialSpeed: number;
  tangentialSpeed: number;
  gravityAcceleration: number;
  periapsisRadius: number | null;
  apoapsisRadius: number | null;
  eccentricity: number | null;
  specificEnergy: number;
  closedOrbit: boolean;
  safeOrbit: boolean;
}

export interface OrbitInsertionSnapshot {
  position: OrbitVector;
  velocity: OrbitVector;
  orientationRadians: number;
  fuel: number;
  elapsedSeconds: number;
  stableSeconds: number;
  thrusting: boolean;
  status: OrbitFlightStatus;
  telemetry: OrbitTelemetry;
}

const copyVector = (vector: OrbitVector): OrbitVector => ({ x: vector.x, y: vector.y });

const magnitude = (vector: OrbitVector): number => Math.hypot(vector.x, vector.y);

export const calculateOrbitTelemetry = (
  position: OrbitVector,
  velocity: OrbitVector,
  config: Pick<
    OrbitInsertionConfig,
    'gravitationalParameter'
    | 'planetRadius'
    | 'atmosphereRadius'
    | 'maximumSafeApoapsisRadius'
  >,
): OrbitTelemetry => {
  const radius = Math.max(0.000_001, magnitude(position));
  const speed = magnitude(velocity);
  const radialSpeed = (position.x * velocity.x + position.y * velocity.y) / radius;
  const angularMomentum = position.x * velocity.y - position.y * velocity.x;
  const tangentialSpeed = Math.abs(angularMomentum) / radius;
  const specificEnergy = (speed * speed) / 2 - config.gravitationalParameter / radius;
  const gravityAcceleration = config.gravitationalParameter / (radius * radius);

  if (specificEnergy >= 0 || Math.abs(angularMomentum) < 0.000_001) {
    return {
      radius,
      altitude: radius - config.planetRadius,
      speed,
      radialSpeed,
      tangentialSpeed,
      gravityAcceleration,
      periapsisRadius: null,
      apoapsisRadius: null,
      eccentricity: null,
      specificEnergy,
      closedOrbit: false,
      safeOrbit: false,
    };
  }

  const semiMajorAxis = -config.gravitationalParameter / (2 * specificEnergy);
  const eccentricitySquared = Math.max(
    0,
    1
      + (
        2
        * specificEnergy
        * angularMomentum
        * angularMomentum
      ) / (config.gravitationalParameter * config.gravitationalParameter),
  );
  const eccentricity = Math.sqrt(eccentricitySquared);
  const periapsisRadius = semiMajorAxis * (1 - eccentricity);
  const apoapsisRadius = semiMajorAxis * (1 + eccentricity);
  const closedOrbit = eccentricity < 1;
  const safeOrbit = closedOrbit
    && periapsisRadius >= config.atmosphereRadius
    && apoapsisRadius <= (config.maximumSafeApoapsisRadius ?? Number.POSITIVE_INFINITY);

  return {
    radius,
    altitude: radius - config.planetRadius,
    speed,
    radialSpeed,
    tangentialSpeed,
    gravityAcceleration,
    periapsisRadius,
    apoapsisRadius,
    eccentricity,
    specificEnergy,
    closedOrbit,
    safeOrbit,
  };
};

export const predictCoastPath = (
  snapshot: Pick<OrbitInsertionSnapshot, 'position' | 'velocity'>,
  config: Pick<OrbitInsertionConfig, 'gravitationalParameter' | 'planetRadius' | 'escapeRadius'>,
  steps = 520,
  stepSeconds = 0.018,
): OrbitVector[] => {
  const position = copyVector(snapshot.position);
  const velocity = copyVector(snapshot.velocity);
  const points: OrbitVector[] = [copyVector(position)];

  for (let index = 0; index < steps; index += 1) {
    const radius = Math.max(0.000_001, magnitude(position));
    const gravityScale = -config.gravitationalParameter / (radius * radius * radius);
    velocity.x += position.x * gravityScale * stepSeconds;
    velocity.y += position.y * gravityScale * stepSeconds;
    position.x += velocity.x * stepSeconds;
    position.y += velocity.y * stepSeconds;

    if (index % 4 === 0) points.push(copyVector(position));
    const nextRadius = magnitude(position);
    if (nextRadius <= config.planetRadius || nextRadius >= config.escapeRadius) break;
  }

  return points;
};

export class OrbitInsertionController {
  private readonly config: OrbitInsertionConfig;
  private position: OrbitVector;
  private velocity: OrbitVector;
  private orientationRadians: number;
  private fuel: number;
  private elapsedSeconds = 0;
  private stableSeconds = 0;
  private thrusting = false;
  private status: OrbitFlightStatus = 'ready';

  constructor(config: OrbitInsertionConfig) {
    this.config = {
      ...config,
      startPosition: copyVector(config.startPosition),
      startVelocity: copyVector(config.startVelocity),
    };
    this.position = copyVector(config.startPosition);
    this.velocity = copyVector(config.startVelocity);
    this.orientationRadians = config.initialOrientationRadians;
    this.fuel = config.fuelCapacity;
  }

  step(deltaSeconds: number, input: OrbitControlInput): OrbitInsertionSnapshot {
    if (this.isTerminal()) return this.snapshot();

    const safeDelta = Math.max(0, Math.min(deltaSeconds, 0.05));
    this.orientationRadians += input.turn * this.config.turnRateRadiansPerSecond * safeDelta;
    this.orientationRadians = Math.atan2(
      Math.sin(this.orientationRadians),
      Math.cos(this.orientationRadians),
    );

    const canThrust = input.thrust && this.fuel > 0;
    if (this.status === 'ready' && !canThrust) return this.snapshot();
    if (this.status === 'ready') this.status = 'flight';

    this.elapsedSeconds += safeDelta;
    const radius = Math.max(0.000_001, magnitude(this.position));
    const gravityScale = -this.config.gravitationalParameter / (radius * radius * radius);
    let accelerationX = this.position.x * gravityScale;
    let accelerationY = this.position.y * gravityScale;

    this.thrusting = canThrust;
    if (canThrust) {
      accelerationX += Math.cos(this.orientationRadians) * this.config.thrustAcceleration;
      accelerationY += Math.sin(this.orientationRadians) * this.config.thrustAcceleration;
      this.fuel = Math.max(0, this.fuel - this.config.fuelBurnRate * safeDelta);
    }

    this.velocity.x += accelerationX * safeDelta;
    this.velocity.y += accelerationY * safeDelta;
    this.position.x += this.velocity.x * safeDelta;
    this.position.y += this.velocity.y * safeDelta;

    let telemetry = this.telemetry();
    const withinLaunchGuide = telemetry.radius <= this.config.planetRadius
      && this.elapsedSeconds < (this.config.launchGraceSeconds ?? 0);
    if (withinLaunchGuide) {
      const radius = Math.max(0.000_001, telemetry.radius);
      const outward = {
        x: this.position.x / radius,
        y: this.position.y / radius,
      };
      this.position.x = outward.x * (this.config.planetRadius + 0.002);
      this.position.y = outward.y * (this.config.planetRadius + 0.002);
      const inwardRadialSpeed = Math.min(
        0,
        this.velocity.x * outward.x + this.velocity.y * outward.y,
      );
      this.velocity.x -= outward.x * inwardRadialSpeed;
      this.velocity.y -= outward.y * inwardRadialSpeed;
      telemetry = this.telemetry();
    }

    if (telemetry.radius <= this.config.planetRadius) {
      this.status = 'impact';
      this.thrusting = false;
    } else if (
      telemetry.specificEnergy >= 0
      && telemetry.radius >= this.config.atmosphereRadius * 1.9
      && telemetry.radialSpeed > 0
    ) {
      this.status = 'escape';
      this.thrusting = false;
    } else if (telemetry.safeOrbit && !this.thrusting) {
      this.stableSeconds += safeDelta;
      if (this.stableSeconds >= this.config.stableHoldSeconds) {
        this.status = 'stable';
        this.thrusting = false;
      }
    } else {
      this.stableSeconds = 0;
    }

    if (
      this.status === 'flight'
      && this.elapsedSeconds >= this.config.maximumFlightSeconds
    ) {
      this.status = 'stranded';
      this.thrusting = false;
    }

    return this.snapshot();
  }

  reset(): OrbitInsertionSnapshot {
    this.position = copyVector(this.config.startPosition);
    this.velocity = copyVector(this.config.startVelocity);
    this.orientationRadians = this.config.initialOrientationRadians;
    this.fuel = this.config.fuelCapacity;
    this.elapsedSeconds = 0;
    this.stableSeconds = 0;
    this.thrusting = false;
    this.status = 'ready';
    return this.snapshot();
  }

  snapshot(): OrbitInsertionSnapshot {
    return {
      position: copyVector(this.position),
      velocity: copyVector(this.velocity),
      orientationRadians: this.orientationRadians,
      fuel: this.fuel,
      elapsedSeconds: this.elapsedSeconds,
      stableSeconds: this.stableSeconds,
      thrusting: this.thrusting,
      status: this.status,
      telemetry: this.telemetry(),
    };
  }

  private telemetry(): OrbitTelemetry {
    return calculateOrbitTelemetry(this.position, this.velocity, this.config);
  }

  private isTerminal(): boolean {
    return this.status === 'stable'
      || this.status === 'impact'
      || this.status === 'escape'
      || this.status === 'stranded';
  }
}
