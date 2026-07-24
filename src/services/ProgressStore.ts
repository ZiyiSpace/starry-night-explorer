export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PlayerProgress {
  moonJumpCompleted: boolean;
  unlockedKnowledgeIds: string[];
}

const STORAGE_KEY = 'starfield-explorer-progress';
const DEFAULT_PROGRESS: PlayerProgress = {
  moonJumpCompleted: false,
  unlockedKnowledgeIds: [],
};

export class ProgressStore {
  constructor(private readonly storage: StorageAdapter) {}

  load(): PlayerProgress {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (!raw) {
      return this.defaultProgress();
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      return this.isProgress(parsed) ? parsed : this.defaultProgress();
    } catch {
      return this.defaultProgress();
    }
  }

  completeMoonJump(): PlayerProgress {
    const progress = this.load();
    const unlockedKnowledgeIds = progress.unlockedKnowledgeIds.includes('gravity-difference')
      ? progress.unlockedKnowledgeIds
      : [...progress.unlockedKnowledgeIds, 'gravity-difference'];
    const nextProgress: PlayerProgress = {
      moonJumpCompleted: true,
      unlockedKnowledgeIds,
    };

    this.storage.setItem(STORAGE_KEY, JSON.stringify(nextProgress));
    return nextProgress;
  }

  private defaultProgress(): PlayerProgress {
    return { ...DEFAULT_PROGRESS, unlockedKnowledgeIds: [] };
  }

  private isProgress(value: unknown): value is PlayerProgress {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const candidate = value as Partial<PlayerProgress>;
    return typeof candidate.moonJumpCompleted === 'boolean'
      && Array.isArray(candidate.unlockedKnowledgeIds)
      && candidate.unlockedKnowledgeIds.every((id) => typeof id === 'string');
  }
}
