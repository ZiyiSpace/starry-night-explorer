import type { Vector2 } from './BallisticController';

export interface CircleTarget extends Vector2 {
  radius: number;
}

export interface Platform {
  left: number;
  right: number;
  top: number;
}

export interface PlatformCrossing {
  x: number;
  verticalSpeed: number;
}

export const segmentIntersectsCircle = (
  from: Vector2,
  to: Vector2,
  target: CircleTarget,
): boolean => {
  const segmentX = to.x - from.x;
  const segmentY = to.y - from.y;
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;

  if (lengthSquared === 0) {
    return Math.hypot(from.x - target.x, from.y - target.y) <= target.radius;
  }

  const projection = Math.max(0, Math.min(1, (
    (target.x - from.x) * segmentX + (target.y - from.y) * segmentY
  ) / lengthSquared));
  const closestX = from.x + segmentX * projection;
  const closestY = from.y + segmentY * projection;
  return Math.hypot(closestX - target.x, closestY - target.y) <= target.radius;
};

export const findDescendingPlatformCrossing = (
  from: Vector2,
  to: Vector2,
  verticalSpeed: number,
  platform: Platform,
  bodyRadius: number,
): PlatformCrossing | null => {
  if (verticalSpeed <= 0) return null;

  const surfaceY = platform.top - bodyRadius;
  if (from.y > surfaceY || to.y < surfaceY || to.y === from.y) return null;

  const ratio = (surfaceY - from.y) / (to.y - from.y);
  const crossingX = from.x + (to.x - from.x) * ratio;
  if (crossingX < platform.left || crossingX > platform.right) return null;

  return { x: crossingX, verticalSpeed };
};
