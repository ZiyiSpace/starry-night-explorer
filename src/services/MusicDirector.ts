import type * as Phaser from 'phaser';

export const MUSIC_KEYS = {
  titleIntro: 'bgm-space-quest-intro',
  menuLoop: 'bgm-space-quest-loop',
} as const;

const MUSIC_VOLUME = 0.24;

type SoundManager = Pick<
  Phaser.Sound.BaseSoundManager,
  'add' | 'getAll' | 'isPlaying' | 'stopByKey' | 'removeByKey'
>;

const removeMusic = (sound: SoundManager, key: string): void => {
  sound.stopByKey(key);
  sound.removeByKey(key);
};

/**
 * 全局音乐由 Phaser 的 Sound Manager 持有，因此切换场景时不会重新起播。
 * 浏览器需要用户手势才能播放声音：标题页的第一次点击会启动前奏，
 * 前奏结束后自动衔接到可循环的菜单/地图音乐。
 */
export class MusicDirector {
  static startTitleIntro(sound: SoundManager): void {
    removeMusic(sound, MUSIC_KEYS.menuLoop);
    if (sound.isPlaying(MUSIC_KEYS.titleIntro)) return;

    removeMusic(sound, MUSIC_KEYS.titleIntro);
    const intro = sound.add(MUSIC_KEYS.titleIntro, { volume: MUSIC_VOLUME });
    intro.once('complete', () => {
      sound.removeByKey(MUSIC_KEYS.titleIntro);
      MusicDirector.ensureMenuLoop(sound);
    });
    intro.play();
  }

  static ensureMenuLoop(sound: SoundManager): void {
    if (
      sound.isPlaying(MUSIC_KEYS.titleIntro)
      || sound.isPlaying(MUSIC_KEYS.menuLoop)
    ) {
      return;
    }

    removeMusic(sound, MUSIC_KEYS.menuLoop);
    sound.add(MUSIC_KEYS.menuLoop, {
      loop: true,
      volume: MUSIC_VOLUME,
    }).play();
  }

  static stop(sound: SoundManager): void {
    removeMusic(sound, MUSIC_KEYS.titleIntro);
    removeMusic(sound, MUSIC_KEYS.menuLoop);
  }
}
