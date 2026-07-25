import * as Phaser from 'phaser';
import { CELESTIAL_BODIES, type CelestialBodyId, TARGET_HEIGHT } from '../game/celestialBodies';
import { GravityJumpController } from '../game/GravityJumpController';
import { ProgressStore } from '../services/ProgressStore';
import { SettingsStore } from '../services/SettingsStore';
import { addAmbientStarfield, addCelebrationBurst, addLivingBackground } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

export class MoonJumpScene extends Phaser.Scene {
  private selectedBody: CelestialBodyId = 'earth';
  private controller!: GravityJumpController;
  private astronaut!: Phaser.GameObjects.Rectangle;
  private planet!: Phaser.GameObjects.Image;
  private gravityText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private earthHintShown = false;
  private showHints = true;
  private completed = false;
  private readonly floorY = 615;

  constructor() {
    super({ key: 'MoonJumpScene' });
  }

  create(): void {
    this.showHints = new SettingsStore(window.localStorage).load().showHints;
    addLivingBackground(this, 'background', { alpha: 0.68, overscan: 32 });
    addAmbientStarfield(this, { count: 26, depth: -8, minY: 80, maxY: 610 });
    this.add.rectangle(0, 0, this.scale.width, 78, 0x06101f, 0.86).setOrigin(0);
    this.add.text(56, 22, '第一章 · 1-1', { color: '#9ecdf4', fontFamily: 'Arial, sans-serif', fontSize: '18px' });
    this.add.text(56, 43, '月球跳高', { color: '#ffe5a3', fontFamily: 'Arial, sans-serif', fontSize: '30px', fontStyle: 'bold' });
    addButton(this, 1170, 40, '返回地图', () => this.scene.start('MenuScene'), 148, 42);

    this.add.text(74, 122, '任务：用同样的起跳力度，越过目标高度。', {
      color: '#fff4ca',
      fontFamily: 'Arial, sans-serif',
      fontSize: '23px',
    });

    const targetY = this.floorY - TARGET_HEIGHT;
    this.add.line(0, targetY, 105, 0, 1120, 0, 0xffd966, 0.95).setLineWidth(3);
    this.add.text(1128, targetY - 10, '目标高度', { color: '#ffe784', fontFamily: 'Arial, sans-serif', fontSize: '18px' }).setOrigin(0, 1);

    this.add.rectangle(this.scale.width / 2, this.floorY + 30, 330, 38, 0x34485a).setStrokeStyle(3, 0xffd76a);
    this.add.rectangle(this.scale.width / 2, this.floorY + 7, 160, 18, 0x6d8497).setStrokeStyle(2, 0xe8c66c);
    this.add.text(this.scale.width / 2, this.floorY + 88, '统一启动台', { color: '#c7dceb', fontFamily: 'Arial, sans-serif', fontSize: '19px' }).setOrigin(0.5);

    this.planet = this.add.image(this.scale.width / 2, 470, 'level-map');
    this.astronaut = this.add.rectangle(this.scale.width / 2, this.floorY - 28, 36, 56, 0xf5f1dd).setStrokeStyle(4, 0x152335);
    this.add.circle(this.scale.width / 2, this.floorY - 45, 11, 0x24364d);

    this.gravityText = this.add.text(1000, 115, '', { color: '#fff4ca', fontFamily: 'Arial, sans-serif', fontSize: '20px', align: 'center' }).setOrigin(0.5);
    this.add.text(1000, 155, '选择星体', { color: '#9ecdf4', fontFamily: 'Arial, sans-serif', fontSize: '18px' }).setOrigin(0.5);
    this.addBodyControls();
    this.hintText = this.add.text(this.scale.width / 2, 690, this.showHints ? '点击画面或按 空格 跳跃' : '', { color: '#fff2bd', fontFamily: 'Arial, sans-serif', fontSize: '22px' }).setOrigin(0.5);

    this.controller = new GravityJumpController({ floorY: this.floorY - 28, targetY: targetY + 28, gravity: CELESTIAL_BODIES.earth.gravity });
    this.updateBody();
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (objects.length === 0) this.requestJump();
    });
    this.input.keyboard?.on('keydown-SPACE', this.requestJump, this);
    this.input.keyboard?.on('keydown-UP', this.requestJump, this);
  }

  update(_time: number, delta: number): void {
    if (this.completed) return;
    const snapshot = this.controller.step(Math.min(delta, 34) / 1000, this.time.now);
    this.astronaut.y = snapshot.y;
    if (this.showHints && snapshot.apexReached && this.selectedBody === 'earth' && !this.earthHintShown) {
      this.earthHintShown = true;
      this.hintText.setText('地球的引力太强了，跳不到那么高。要不要换个星体试试？').setColor('#ffd67d');
    }
    if (snapshot.targetReachedThisFrame && this.selectedBody === 'moon') {
      this.completeLevel();
    }
  }

  private addBodyControls(): void {
    (Object.keys(CELESTIAL_BODIES) as CelestialBodyId[]).forEach((id, index) => {
      addButton(this, 1000 + (index - 1) * 92, 195, CELESTIAL_BODIES[id].name, () => this.selectBody(id), 84, 42);
    });
  }

  private selectBody(id: CelestialBodyId): void {
    if (!this.controller.snapshot().grounded || this.completed) return;
    this.selectedBody = id;
    this.controller.setGravity(CELESTIAL_BODIES[id].gravity);
    this.updateBody();
    this.hintText.setText(this.showHints ? '点击画面或按 空格 跳跃' : '').setColor('#fff2bd');
  }

  private updateBody(): void {
    const body = CELESTIAL_BODIES[this.selectedBody];
    const crops: Record<CelestialBodyId, [number, number, number, number]> = {
      earth: [650, 260, 310, 260],
      moon: [80, 230, 250, 250],
      mars: [960, 250, 300, 270],
    };
    this.planet.setCrop(...crops[this.selectedBody]).setScale(1);
    this.gravityText.setText(`星体：${body.name}\n重力加速度：${body.gravityLabel}`);
  }

  private requestJump(): void {
    if (!this.completed) this.controller.requestJump(this.time.now);
  }

  private completeLevel(): void {
    this.completed = true;
    new ProgressStore(window.localStorage).completeMoonJump();
    this.hintText.setText('成功！同样的力气，在月球可以跳得更高。').setColor('#9effbe');
    addCelebrationBurst(this, this.astronaut.x, this.astronaut.y - 54, 20);
    this.cameras.main.flash(360, 255, 226, 120, false);
    this.time.delayedCall(1_350, () => this.scene.start('KnowledgeScene', { mode: 'completion' }));
  }
}
