import { describe, expect, it, vi } from 'vitest';
import { MUSIC_KEYS, MusicDirector } from '../../src/services/MusicDirector';

const createSoundManager = (playingKeys: string[] = []) => {
  let onComplete: (() => void) | undefined;
  const sound = {
    play: vi.fn(),
    once: vi.fn((_event: string, callback: () => void) => {
      onComplete = callback;
      return sound;
    }),
  };
  const manager = {
    add: vi.fn(() => sound),
    getAll: vi.fn(() => []),
    isPlaying: vi.fn((key: string) => playingKeys.includes(key)),
    stopByKey: vi.fn(),
    removeByKey: vi.fn(),
  };

  return {
    manager,
    sound,
    completeIntro: () => onComplete?.(),
  };
};

describe('MusicDirector', () => {
  it('plays the user-gesture intro and hands off to the looping track', () => {
    const music = createSoundManager();

    MusicDirector.startTitleIntro(music.manager as never);

    expect(music.manager.add).toHaveBeenCalledWith(MUSIC_KEYS.titleIntro, { volume: 0.24 });
    expect(music.sound.play).toHaveBeenCalledOnce();

    music.completeIntro();

    expect(music.manager.add).toHaveBeenLastCalledWith(MUSIC_KEYS.menuLoop, {
      loop: true,
      volume: 0.24,
    });
  });

  it('does not layer a menu loop over an active intro or loop', () => {
    const introMusic = createSoundManager([MUSIC_KEYS.titleIntro]);
    MusicDirector.ensureMenuLoop(introMusic.manager as never);
    expect(introMusic.manager.add).not.toHaveBeenCalled();

    const loopMusic = createSoundManager([MUSIC_KEYS.menuLoop]);
    MusicDirector.ensureMenuLoop(loopMusic.manager as never);
    expect(loopMusic.manager.add).not.toHaveBeenCalled();
  });
});
