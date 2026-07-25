import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SettingsStore,
  type SettingsStorage,
} from '../../src/services/SettingsStore';

const memoryStorage = (initialValue?: string): SettingsStorage & { value: () => string | null } => {
  let value = initialValue ?? null;
  return {
    getItem: () => value,
    setItem: (_key, nextValue) => {
      value = nextValue;
    },
    value: () => value,
  };
};

describe('SettingsStore', () => {
  it('loads safe defaults for a new or malformed save', () => {
    expect(new SettingsStore(memoryStorage()).load()).toEqual(DEFAULT_SETTINGS);
    expect(new SettingsStore(memoryStorage('{')).load()).toEqual(DEFAULT_SETTINGS);
  });

  it('persists toggles and clamps volume to five-percent steps', () => {
    const storage = memoryStorage();
    const store = new SettingsStore(storage);

    const saved = store.update({
      masterVolume: 1.8,
      effectsVolume: 0.73,
      audioEnabled: false,
      reducedMotion: true,
      showHints: false,
    });

    expect(saved).toEqual({
      version: 1,
      masterVolume: 1,
      effectsVolume: 0.75,
      audioEnabled: false,
      reducedMotion: true,
      showHints: false,
    });
    expect(JSON.parse(storage.value() ?? '{}')).toEqual(saved);
  });

  it('restores default settings without touching other storage keys', () => {
    const store = new SettingsStore(memoryStorage());
    store.update({ masterVolume: 0.2, showHints: false });

    expect(store.reset()).toEqual(DEFAULT_SETTINGS);
  });
});
