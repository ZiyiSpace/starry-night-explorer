import type * as Phaser from 'phaser';
import { SettingsStore } from './SettingsStore';

export const UI_SOUND_KEYS = {
  hover: 'ui-hover',
  confirm: 'ui-confirm',
} as const;

type SoundScene = Pick<Phaser.Scene, 'sound'>;

const play = (
  scene: SoundScene,
  key: typeof UI_SOUND_KEYS[keyof typeof UI_SOUND_KEYS],
  baseVolume: number,
): void => {
  const settings = new SettingsStore(window.localStorage).load();
  if (!settings.audioEnabled || settings.effectsVolume <= 0) return;

  scene.sound.play(key, {
    volume: settings.effectsVolume * baseVolume,
  });
};

export const playUiHover = (scene: SoundScene): void => {
  play(scene, UI_SOUND_KEYS.hover, 0.6);
};

export const playUiConfirm = (scene: SoundScene): void => {
  play(scene, UI_SOUND_KEYS.confirm, 0.7);
};
