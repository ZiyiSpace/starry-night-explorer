import * as Phaser from 'phaser';
import { playUiConfirm, playUiHover } from '../services/UiSound';

export const addFullscreenImage = (scene: Phaser.Scene, texture: string): Phaser.GameObjects.Image => {
  return scene.add.image(scene.scale.width / 2, scene.scale.height / 2, texture)
    .setDisplaySize(scene.scale.width, scene.scale.height);
};

export const addButton = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onPress: () => void,
  width = 240,
  height = 56,
): Phaser.GameObjects.Container => {
  const useSecondaryStyle = height <= 44;
  const background = scene.add.sprite(
    0,
    0,
    useSecondaryStyle ? 'ui-secondary-button' : 'ui-primary-button',
    0,
  ).setDisplaySize(width, height);
  const text = scene.add.text(0, 0, label, {
    color: '#fff5ca',
    fontFamily: 'Arial, sans-serif',
    fontSize: `${height <= 44 ? 20 : 23}px`,
    fontStyle: 'bold',
  }).setOrigin(0.5);
  const button = scene.add.container(x, y, [background, text])
    .setSize(width, height)
    .setInteractive({ useHandCursor: true });

  button.on('pointerover', () => {
    playUiHover(scene);
    background.setFrame(1);
    scene.tweens.add({ targets: button, scale: 1.045, duration: 120, ease: 'Sine.Out' });
  });
  button.on('pointerout', () => {
    background.setFrame(0);
    scene.tweens.add({ targets: button, scale: 1, duration: 120, ease: 'Sine.Out' });
  });
  button.on('pointerdown', () => {
    playUiConfirm(scene);
    background.setFrame(2);
    if (!scene.anims.exists('ui-click-gold-burst')) {
      scene.anims.create({
        key: 'ui-click-gold-burst',
        frames: scene.anims.generateFrameNumbers('vfx-click-gold', { start: 0, end: 5 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    const clickBurst = scene.add.sprite(x, y, 'vfx-click-gold', 0)
      .setDepth(button.depth + 1)
      .setScale(Math.max(1, height / 48));
    clickBurst.play('ui-click-gold-burst');
    clickBurst.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => clickBurst.destroy());
    onPress();
  });
  button.on('pointerup', () => background.setFrame(1));

  return button;
};
