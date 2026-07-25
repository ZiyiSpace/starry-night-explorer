import type { LevelId, LevelStarProgress } from './MapNode';
import { getMapNodeDefinition } from './MapNode';
import { SaveManager } from './SaveManager';

export interface StarAwardResult {
  levelId: LevelId;
  previousStars: number;
  awardedStars: number;
  currentStars: number;
  improved: boolean;
}

export class StarManager {
  constructor(private readonly saves: SaveManager) {}

  getProgress(): LevelStarProgress {
    return this.saves.load();
  }

  getStars(levelId: LevelId): number {
    const maxStars = getMapNodeDefinition(levelId)?.maxStars ?? 3;
    return Math.min(maxStars, this.saves.getStars(levelId));
  }

  awardStars(levelId: LevelId, earnedStars: number): StarAwardResult {
    const definition = getMapNodeDefinition(levelId);
    if (!definition) {
      throw new Error(`Unknown level: ${levelId}`);
    }

    const normalizedStars = Number.isFinite(earnedStars) ? earnedStars : 0;
    const awardedStars = Math.max(0, Math.min(definition.maxStars, Math.floor(normalizedStars)));
    const previousStars = this.getStars(levelId);
    const currentStars = Math.max(previousStars, awardedStars);

    if (currentStars !== previousStars) {
      this.saves.setStars(levelId, currentStars);
    }

    return {
      levelId,
      previousStars,
      awardedStars,
      currentStars,
      improved: currentStars > previousStars,
    };
  }

  getTotalStars(): number {
    return Object.keys(this.getProgress()).reduce((total, id) => (
      total + this.getStars(id as LevelId)
    ), 0);
  }

  formatStars(levelId: LevelId): string {
    const definition = getMapNodeDefinition(levelId);
    if (!definition) return '';
    const stars = this.getStars(levelId);
    return `${'★'.repeat(stars)}${'☆'.repeat(definition.maxStars - stars)}`;
  }
}
