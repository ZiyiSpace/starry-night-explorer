import {
  calculateOrbitTelemetry,
  type OrbitTelemetry,
  type OrbitVector,
} from './OrbitInsertionController';

export type RelayDirection = 'radial' | 'tangential';
export type RelaySpeed = 'low' | 'orbital' | 'escape';
export type RelayOutcome = 'impact' | 'return' | 'stable' | 'escape';

export interface RelayLaunchConfiguration {
  direction: RelayDirection;
  speed: RelaySpeed;
}

export interface RelayLaunchPlan {
  configuration: RelayLaunchConfiguration;
  outcome: RelayOutcome;
  path: OrbitVector[];
  telemetry: OrbitTelemetry;
  speedKilometersPerSecond: number;
}

export const RELAY_MODEL = {
  gravitationalParameter: 1,
  planetRadius: 1,
  atmosphereRadius: 1.1,
  maximumSafeApoapsisRadius: 2.15,
  escapeRadius: 3.25,
  startRadius: 1.58,
} as const;

export const RELAY_SPEEDS: Record<RelaySpeed, {
  label: string;
  kilometersPerSecond: number;
  circularSpeedMultiplier: number;
}> = {
  low: {
    label: '4.6 km/s',
    kilometersPerSecond: 4.6,
    circularSpeedMultiplier: 0.58,
  },
  orbital: {
    label: '7.9 km/s',
    kilometersPerSecond: 7.9,
    circularSpeedMultiplier: 1,
  },
  escape: {
    label: '11.9 km/s',
    kilometersPerSecond: 11.9,
    circularSpeedMultiplier: 1.5,
  },
};

const copyVector = (vector: OrbitVector): OrbitVector => ({ x: vector.x, y: vector.y });

const radiusOf = (vector: OrbitVector): number => Math.hypot(vector.x, vector.y);

const launchVelocity = ({ direction, speed }: RelayLaunchConfiguration): OrbitVector => {
  const circularSpeed = Math.sqrt(
    RELAY_MODEL.gravitationalParameter / RELAY_MODEL.startRadius,
  );
  const magnitude = circularSpeed * RELAY_SPEEDS[speed].circularSpeedMultiplier;

  return direction === 'tangential'
    ? { x: magnitude, y: 0 }
    : { x: 0, y: -magnitude };
};

const classifyLaunch = (
  configuration: RelayLaunchConfiguration,
  telemetry: OrbitTelemetry,
): RelayOutcome => {
  if (configuration.direction === 'radial') return 'return';
  if (telemetry.specificEnergy >= 0) return 'escape';
  return telemetry.safeOrbit ? 'stable' : 'impact';
};

const simulatePath = (
  configuration: RelayLaunchConfiguration,
  expectedOutcome: RelayOutcome,
): OrbitVector[] => {
  const position: OrbitVector = { x: 0, y: -RELAY_MODEL.startRadius };
  const velocity = launchVelocity(configuration);
  const points: OrbitVector[] = [copyVector(position)];
  const stepSeconds = 0.012;
  let accumulatedAngle = 0;
  let previousAngle = Math.atan2(position.y, position.x);

  for (let index = 0; index < 2_400; index += 1) {
    const radius = Math.max(0.000_001, radiusOf(position));
    const gravityScale = -RELAY_MODEL.gravitationalParameter / (radius * radius * radius);
    velocity.x += position.x * gravityScale * stepSeconds;
    velocity.y += position.y * gravityScale * stepSeconds;
    position.x += velocity.x * stepSeconds;
    position.y += velocity.y * stepSeconds;

    const angle = Math.atan2(position.y, position.x);
    let angleDelta = angle - previousAngle;
    if (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
    if (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
    accumulatedAngle += angleDelta;
    previousAngle = angle;

    if (index % 4 === 0) points.push(copyVector(position));

    const nextRadius = radiusOf(position);
    if (
      (expectedOutcome === 'impact' || expectedOutcome === 'return')
      && nextRadius <= RELAY_MODEL.atmosphereRadius
    ) {
      points.push(copyVector(position));
      break;
    }
    if (expectedOutcome === 'escape' && nextRadius >= RELAY_MODEL.escapeRadius) {
      points.push(copyVector(position));
      break;
    }
    if (expectedOutcome === 'stable' && Math.abs(accumulatedAngle) >= Math.PI * 2) {
      points.push(copyVector(position));
      break;
    }
  }

  return points;
};

export const createRelayLaunchPlan = (
  configuration: RelayLaunchConfiguration,
): RelayLaunchPlan => {
  const position = { x: 0, y: -RELAY_MODEL.startRadius };
  const velocity = launchVelocity(configuration);
  const telemetry = calculateOrbitTelemetry(position, velocity, RELAY_MODEL);
  const outcome = classifyLaunch(configuration, telemetry);

  return {
    configuration: { ...configuration },
    outcome,
    path: simulatePath(configuration, outcome),
    telemetry,
    speedKilometersPerSecond: RELAY_SPEEDS[configuration.speed].kilometersPerSecond,
  };
};
