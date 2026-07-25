export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface GameSettings {
  version: 1;
  masterVolume: number;
  effectsVolume: number;
  audioEnabled: boolean;
  reducedMotion: boolean;
  showHints: boolean;
}

export const SETTINGS_STORAGE_KEY = 'starfield-explorer-settings-v1';

export const DEFAULT_SETTINGS: GameSettings = {
  version: 1,
  masterVolume: 0.8,
  effectsVolume: 0.75,
  audioEnabled: true,
  reducedMotion: false,
  showHints: true,
};

const clampVolume = (value: number): number => (
  Math.max(0, Math.min(1, Math.round(value * 20) / 20))
);

export class SettingsStore {
  constructor(
    private readonly storage: SettingsStorage,
    private readonly storageKey = SETTINGS_STORAGE_KEY,
  ) {}

  load(): GameSettings {
    let raw: string | null;
    try {
      raw = this.storage.getItem(this.storageKey);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }

    if (!raw) return { ...DEFAULT_SETTINGS };

    try {
      const parsed: unknown = JSON.parse(raw);
      return this.isSettings(parsed) ? this.sanitize(parsed) : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  save(settings: GameSettings): GameSettings {
    const sanitized = this.sanitize(settings);
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(sanitized));
    } catch {
      // 设置仍然在当前场景内生效；浏览器禁止存储时只失去持久化。
    }
    return sanitized;
  }

  update(patch: Partial<Omit<GameSettings, 'version'>>): GameSettings {
    return this.save({
      ...this.load(),
      ...patch,
      version: 1,
    });
  }

  reset(): GameSettings {
    return this.save({ ...DEFAULT_SETTINGS });
  }

  private sanitize(settings: GameSettings): GameSettings {
    return {
      version: 1,
      masterVolume: clampVolume(settings.masterVolume),
      effectsVolume: clampVolume(settings.effectsVolume),
      audioEnabled: settings.audioEnabled,
      reducedMotion: settings.reducedMotion,
      showHints: settings.showHints,
    };
  }

  private isSettings(value: unknown): value is GameSettings {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as Partial<GameSettings>;
    return candidate.version === 1
      && typeof candidate.masterVolume === 'number'
      && Number.isFinite(candidate.masterVolume)
      && typeof candidate.effectsVolume === 'number'
      && Number.isFinite(candidate.effectsVolume)
      && typeof candidate.audioEnabled === 'boolean'
      && typeof candidate.reducedMotion === 'boolean'
      && typeof candidate.showHints === 'boolean';
  }
}
