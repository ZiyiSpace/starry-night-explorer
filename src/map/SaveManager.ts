import type { LevelId, LevelStarProgress } from './MapNode';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SAVE_KEY = 'starfield-explorer-map-progress-v1';

export class SaveManager {
  constructor(
    private readonly storage: StorageLike,
    private readonly storageKey = SAVE_KEY,
  ) {}

  load(): LevelStarProgress {
    let raw: string | null;
    try {
      raw = this.storage.getItem(this.storageKey);
    } catch {
      return {};
    }

    if (!raw) return {};

    try {
      const parsed: unknown = JSON.parse(raw);
      return this.isLevelStarProgress(parsed) ? { ...parsed } : {};
    } catch {
      return {};
    }
  }

  save(progress: LevelStarProgress): LevelStarProgress {
    const sanitized = this.sanitize(progress);
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(sanitized));
    } catch {
      // 游戏仍可继续运行；浏览器禁止或写满 localStorage 时只失去持久化。
    }
    return sanitized;
  }

  getStars(levelId: LevelId): number {
    return this.load()[levelId] ?? 0;
  }

  setStars(levelId: LevelId, stars: number): LevelStarProgress {
    const normalizedStars = Number.isFinite(stars) ? Math.max(0, Math.floor(stars)) : 0;
    return this.save({
      ...this.load(),
      [levelId]: normalizedStars,
    });
  }

  private sanitize(progress: LevelStarProgress): LevelStarProgress {
    return Object.fromEntries(
      Object.entries(progress)
        .filter((entry): entry is [LevelId, number] => (
          this.isLevelId(entry[0])
          && typeof entry[1] === 'number'
          && Number.isFinite(entry[1])
          && entry[1] >= 0
        ))
        .map(([id, stars]) => [id, Math.floor(stars)]),
    ) as LevelStarProgress;
  }

  private isLevelStarProgress(value: unknown): value is LevelStarProgress {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return false;
    }

    return Object.entries(value).every(([id, stars]) => (
      this.isLevelId(id)
      && typeof stars === 'number'
      && Number.isFinite(stars)
      && stars >= 0
    ));
  }

  private isLevelId(value: string): value is LevelId {
    return /^(1-[12]|2-[123]|3-[12])$/.test(value);
  }
}
