import * as Phaser from 'phaser';
import { MusicDirector } from '../services/MusicDirector';
import { addAmbientStarfield, addLivingBackground } from '../ui/SceneEffects';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create(): void {
    MusicDirector.stop(this.sound);
    addLivingBackground(this, 'home', { overscan: 34 });
    addAmbientStarfield(this, { count: 24, depth: -8, maxY: 510 });

    const promptGlow = this.add.rectangle(this.scale.width / 2, 654, 420, 66, 0x06152b, 0.82)
      .setStrokeStyle(2, 0xffdf75, 0.9);
    const prompt = this.add.text(this.scale.width / 2, 654, '点击任意位置  /  按任意键开始', {
      color: '#fff0ad',
      fontFamily: 'Arial, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.tweens.add({
      targets: [promptGlow, prompt],
      alpha: 0.62,
      duration: 1_050,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });

    this.input.once('pointerdown', this.openMenu, this);
    this.input.keyboard?.once('keydown', this.openMenu, this);
  }

  private openMenu(): void {
    MusicDirector.startTitleIntro(this.sound);
    this.scene.start('MainMenuScene');
  }
}
