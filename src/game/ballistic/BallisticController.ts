export interface Vector2 {
  x: number;
  y: number;
}

export interface BallisticConfig {
  start: Vector2;
  launchSpeed: number;
  gravity: number;
}

export interface BallisticSnapshot {
  previousPosition: Vector2;
  position: Vector2;
  velocity: Vector2;
  elapsedSeconds: number;
  active: boolean;
}

const copyVector = (vector: Vector2): Vector2 => ({ x: vector.x, y: vector.y });

export class BallisticController {
  private start: Vector2;
  private launchSpeed: number;
  private gravity: number;
  private launchVelocity: Vector2 = { x: 0, y: 0 };
  private previousPosition: Vector2;
  private position: Vector2;
  private elapsedSeconds = 0;
  private active = false;

  constructor(config: BallisticConfig) {
    this.start = copyVector(config.start);
    this.launchSpeed = config.launchSpeed;
    this.gravity = config.gravity;
    this.previousPosition = copyVector(config.start);
    this.position = copyVector(config.start);
  }

  launch(angleRadians: number): BallisticSnapshot {
    this.elapsedSeconds = 0;
    this.active = true;
    this.previousPosition = copyVector(this.start);
    this.position = copyVector(this.start);
    this.launchVelocity = {
      x: Math.cos(angleRadians) * this.launchSpeed,
      y: -Math.sin(angleRadians) * this.launchSpeed,
    };
    return this.snapshot();
  }

  step(deltaSeconds: number): BallisticSnapshot {
    if (!this.active) return this.snapshot();

    this.previousPosition = copyVector(this.position);
    this.elapsedSeconds += Math.max(0, deltaSeconds);
    const time = this.elapsedSeconds;
    this.position = {
      x: this.start.x + this.launchVelocity.x * time,
      y: this.start.y + this.launchVelocity.y * time + 0.5 * this.gravity * time * time,
    };

    return this.snapshot();
  }

  reset(config?: Partial<BallisticConfig>): BallisticSnapshot {
    if (config?.start) this.start = copyVector(config.start);
    if (config?.launchSpeed !== undefined) this.launchSpeed = config.launchSpeed;
    if (config?.gravity !== undefined) this.gravity = config.gravity;

    this.elapsedSeconds = 0;
    this.active = false;
    this.launchVelocity = { x: 0, y: 0 };
    this.previousPosition = copyVector(this.start);
    this.position = copyVector(this.start);
    return this.snapshot();
  }

  stop(): BallisticSnapshot {
    this.active = false;
    return this.snapshot();
  }

  snapshot(): BallisticSnapshot {
    return {
      previousPosition: copyVector(this.previousPosition),
      position: copyVector(this.position),
      velocity: {
        x: this.launchVelocity.x,
        y: this.launchVelocity.y + this.gravity * this.elapsedSeconds,
      },
      elapsedSeconds: this.elapsedSeconds,
      active: this.active,
    };
  }
}
