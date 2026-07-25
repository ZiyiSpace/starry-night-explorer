export interface GravityJumpConfig {
  floorY: number;
  targetY: number;
  gravity: number;
  jumpSpeed?: number;
  inputBufferMs?: number;
  coyoteTimeMs?: number;
}

export interface JumpSnapshot {
  y: number;
  velocityY: number;
  grounded: boolean;
  landed: boolean;
  apexReached: boolean;
  reachedTarget: boolean;
  targetReachedThisFrame: boolean;
}

export class GravityJumpController {
  private readonly floorY: number;
  private readonly targetY: number;
  private readonly jumpSpeed: number;
  private readonly inputBufferMs: number;
  private readonly coyoteTimeMs: number;
  private gravity: number;
  private y: number;
  private velocityY = 0;
  private grounded = true;
  private jumpedSinceGrounded = false;
  private lastGroundedAt = 0;
  private bufferedUntil: number | null = null;
  private reachedTarget = false;
  private targetReachedThisFrame = false;

  constructor(config: GravityJumpConfig) {
    this.floorY = config.floorY;
    this.targetY = config.targetY;
    this.gravity = config.gravity;
    this.jumpSpeed = config.jumpSpeed ?? 400;
    this.inputBufferMs = config.inputBufferMs ?? 100;
    this.coyoteTimeMs = config.coyoteTimeMs ?? 50;
    this.y = config.floorY;
  }

  setGravity(gravity: number): void {
    this.gravity = gravity;
  }

  requestJump(nowMs: number): void {
    if (this.canJump(nowMs)) {
      this.startJump();
      return;
    }

    this.bufferedUntil = nowMs + this.inputBufferMs;
  }

  step(deltaSeconds: number, nowMs: number): JumpSnapshot {
    let landed = false;
    let apexReached = false;
    this.targetReachedThisFrame = false;

    if (this.grounded && this.bufferedUntil !== null && nowMs <= this.bufferedUntil) {
      this.startJump();
    }

    if (!this.grounded) {
      const previousY = this.y;
      const previousVelocity = this.velocityY;
      this.velocityY += this.gravity * deltaSeconds;
      this.y += this.velocityY * deltaSeconds;

      apexReached = previousVelocity < 0 && this.velocityY >= 0;
      if (!this.reachedTarget && previousY > this.targetY && this.y <= this.targetY) {
        this.reachedTarget = true;
        this.targetReachedThisFrame = true;
      }

      if (this.y >= this.floorY && this.velocityY > 0) {
        this.y = this.floorY;
        this.velocityY = 0;
        this.grounded = true;
        this.jumpedSinceGrounded = false;
        this.lastGroundedAt = nowMs;
        landed = true;

        if (this.bufferedUntil !== null && nowMs <= this.bufferedUntil) {
          this.startJump();
        }
      }
    }

    if (this.bufferedUntil !== null && nowMs > this.bufferedUntil) {
      this.bufferedUntil = null;
    }

    return this.createSnapshot(landed, apexReached);
  }

  snapshot(): JumpSnapshot {
    return this.createSnapshot(false, false);
  }

  private canJump(nowMs: number): boolean {
    return this.grounded || (!this.jumpedSinceGrounded && nowMs - this.lastGroundedAt <= this.coyoteTimeMs);
  }

  private startJump(): void {
    this.grounded = false;
    this.jumpedSinceGrounded = true;
    this.velocityY = -this.jumpSpeed;
    this.bufferedUntil = null;
  }

  private createSnapshot(landed: boolean, apexReached: boolean): JumpSnapshot {
    return {
      y: this.y,
      velocityY: this.velocityY,
      grounded: this.grounded,
      landed,
      apexReached,
      reachedTarget: this.reachedTarget,
      targetReachedThisFrame: this.targetReachedThisFrame,
    };
  }
}
