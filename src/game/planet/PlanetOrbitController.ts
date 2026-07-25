export type ForgeResource = 'rock' | 'water' | 'atmosphere';
export type OrbitDistance = 'near' | 'middle' | 'far';
export type MomentumModule = 'weak' | 'medium' | 'strong';
export type PlanetOrbitOutcome = 'fall' | 'danger' | 'stable' | 'escape';

export interface PlanetOrbitResult {
  distance: OrbitDistance;
  momentum: MomentumModule;
  outcome: PlanetOrbitOutcome;
  yearsStable: number;
  requiredMomentum: MomentumModule;
  explanation: string;
}

const MOMENTUM_RANK: Record<MomentumModule, number> = {
  weak: 1,
  medium: 2,
  strong: 3,
};

export const REQUIRED_MOMENTUM: Record<OrbitDistance, MomentumModule> = {
  near: 'strong',
  middle: 'medium',
  far: 'weak',
};

export const evaluatePlanetOrbit = (
  distance: OrbitDistance,
  momentum: MomentumModule,
): PlanetOrbitResult => {
  const requiredMomentum = REQUIRED_MOMENTUM[distance];
  const difference = MOMENTUM_RANK[momentum] - MOMENTUM_RANK[requiredMomentum];

  if (difference === 0) {
    return {
      distance,
      momentum,
      outcome: 'stable',
      yearsStable: 100,
      requiredMomentum,
      explanation: '这个距离和横向速度匹配，轨道闭合并避开危险带。',
    };
  }

  if (difference < 0) {
    return {
      distance,
      momentum,
      outcome: difference <= -2 ? 'fall' : 'danger',
      yearsStable: 0,
      requiredMomentum,
      explanation: difference <= -2
        ? '横向速度太小，轨迹迅速向太阳内弯。'
        : '横向速度偏小，椭圆轨道会穿过太阳危险带。',
    };
  }

  return {
    distance,
    momentum,
    outcome: difference >= 2 ? 'escape' : 'danger',
    yearsStable: 0,
    requiredMomentum,
    explanation: difference >= 2
      ? '横向速度远超这里的需要，轨迹张开并逃离系统。'
      : '横向速度偏大，椭圆轨道会越过安全边界。',
  };
};

export class PlanetForgeController {
  private readonly collected = new Set<ForgeResource>();
  private readonly installed = new Set<ForgeResource>();

  collect(resource: ForgeResource): void {
    this.collected.add(resource);
  }

  install(resource: ForgeResource): boolean {
    if (!this.collected.has(resource)) return false;
    this.installed.add(resource);
    return true;
  }

  hasCollected(resource: ForgeResource): boolean {
    return this.collected.has(resource);
  }

  hasInstalled(resource: ForgeResource): boolean {
    return this.installed.has(resource);
  }

  canForge(): boolean {
    return (['rock', 'water', 'atmosphere'] as ForgeResource[])
      .every((resource) => this.installed.has(resource));
  }

  installedCount(): number {
    return this.installed.size;
  }
}
