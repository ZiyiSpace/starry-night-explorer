import * as Phaser from 'phaser';
import { BallisticController, type Vector2 } from '../game/ballistic/BallisticController';
import { findDescendingPlatformCrossing, segmentIntersectsCircle, type Platform } from '../game/ballistic/BallisticGeometry';
import { classifyBallisticOutcome, type BallisticFailureReason } from '../game/ballistic/BallisticOutcomeClassifier';
import { LevelRouter, type LevelCompletionResult } from '../map/LevelRouter';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { ProgressStore } from '../services/ProgressStore';
import { addButton } from '../ui/SceneUi';

type RepairPhase = 'earth' | 'moon';
type AttemptState = 'aiming' | 'flight' | 'result' | 'complete';

interface CollectibleView {
  id: string;
  target: Vector2 & { radius: number };
  view: Phaser.GameObjects.Container;
}

const BODY_RADIUS = 16;
const LAUNCH_SPEED = 390;
const EARTH_GRAVITY = 980;
const MOON_GRAVITY = 162;
const MIN_ANGLE = Phaser.Math.DegToRad(25);
const MAX_ANGLE = Phaser.Math.DegToRad(75);

export class MoonRepairScene extends Phaser.Scene {
  private readonly start: Vector2 = { x: 205, y: 569 };
  private readonly earthTarget: Platform = { left: 335, right: 485, top: 585 };
  private readonly moonTarget: Platform = { left: 985, right: 1_180, top: 520 };
  private controller!: BallisticController;
  private astronaut!: Phaser.GameObjects.Container;
  private aimGraphics!: Phaser.GameObjects.Graphics;
  private currentTrailGraphics!: Phaser.GameObjects.Graphics;
  private historyTrailGraphics!: Phaser.GameObjects.Graphics;
  private stageGraphics!: Phaser.GameObjects.Graphics;
  private statusText!: Phaser.GameObjects.Text;
  private attemptText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private angleText!: Phaser.GameObjects.Text;
  private actionText!: Phaser.GameObjects.Text;
  private collectibles: CollectibleView[] = [];
  private collectedIds = new Set<string>();
  private attemptPath: Vector2[] = [];
  private previousAttemptPath: Vector2[] = [];
  private phase: RepairPhase = 'earth';
  private attemptState: AttemptState = 'aiming';
  private angleRadians = Phaser.Math.DegToRad(45);
  private attempts = 0;
  private aiming = false;
  private maximumHeightY = this.start.y;
  private mapCompletion?: LevelCompletionResult;

  constructor() {
    super({ key: 'MoonRepairScene' });
  }

  create(): void {
    this.createBackground();
    this.stageGraphics = this.add.graphics();
    this.historyTrailGraphics = this.add.graphics();
    this.currentTrailGraphics = this.add.graphics();
    this.aimGraphics = this.add.graphics();
    this.createHud();
    this.astronaut = this.createAstronaut();

    this.controller = new BallisticController({
      start: this.start,
      launchSpeed: LAUNCH_SPEED,
      gravity: EARTH_GRAVITY,
    });

    this.drawPhase();
    this.resetAttempt(false);
    this.bindInput();
  }

  update(_time: number, delta: number): void {
    if (this.attemptState !== 'flight') return;

    const snapshot = this.controller.step(Math.min(delta, 24) / 1_000);
    this.astronaut.setPosition(snapshot.position.x, snapshot.position.y);
    this.maximumHeightY = Math.min(this.maximumHeightY, snapshot.position.y);
    this.attemptPath.push({ ...snapshot.position });
    this.drawCurrentTrail();
    this.collectCrossedModules(snapshot.previousPosition, snapshot.position);

    const target = this.phase === 'earth' ? this.earthTarget : this.moonTarget;
    const crossing = findDescendingPlatformCrossing(
      snapshot.previousPosition,
      snapshot.position,
      snapshot.velocity.y,
      target,
      BODY_RADIUS,
    );

    if (crossing) {
      this.astronaut.setPosition(crossing.x, target.top - BODY_RADIUS);
      this.controller.stop();
      this.finishAttempt(true, crossing.x, crossing.verticalSpeed);
      return;
    }

    if (snapshot.position.y > 675 || snapshot.position.x > 1_275 || snapshot.position.x < -40) {
      this.controller.stop();
      this.finishAttempt(false, snapshot.position.x);
    }
  }

  private createBackground(): void {
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x071426).setOrigin(0);
    for (let index = 0; index < 54; index += 1) {
      const x = 26 + ((index * 173) % 1_220);
      const y = 90 + ((index * 97) % 430);
      const radius = index % 9 === 0 ? 2 : 1;
      const color = index % 7 === 0 ? 0xf7d96b : 0x8bc8ef;
      const star = this.add.circle(x, y, radius, color, 0.55 + (index % 3) * 0.15);
      if (index % 4 === 0) {
        this.tweens.add({
          targets: star,
          alpha: 0.2,
          scale: 1.7,
          duration: 800 + (index % 6) * 170,
          delay: (index % 5) * 130,
          ease: 'Sine.InOut',
          yoyo: true,
          repeat: -1,
        });
      }
    }
    this.add.rectangle(0, 0, this.scale.width, 84, 0x050c17, 0.94).setOrigin(0);
    this.add.rectangle(0, 620, this.scale.width, 100, 0x050c17, 0.92).setOrigin(0);
  }

  private createHud(): void {
    this.add.text(44, 18, 'L01 · 月面维修', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '29px',
      fontStyle: 'bold',
    });
    this.add.text(44, 51, '同一次起跳，收集两个电源模块并安全落到天线平台', {
      color: '#d5e9f8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
    });
    addButton(this, 1_176, 39, '返回地图', () => this.scene.start('MenuScene'), 150, 44);

    this.phaseText = this.add.text(44, 103, '', {
      color: '#77d9ea',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
    });
    this.attemptText = this.add.text(1_235, 104, '', {
      color: '#f4df9b',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
    }).setOrigin(1, 0);
    this.statusText = this.add.text(44, 644, '', {
      color: '#fff1bf',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      wordWrap: { width: 670 },
    });
    this.angleText = this.add.text(760, 653, '', {
      color: '#91d8ed',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
    }).setOrigin(0.5);

    addButton(this, 900, 670, '重置', () => this.resetAttempt(), 120, 48);
    const action = addButton(this, 1_090, 670, '', () => this.handlePrimaryAction(), 180, 52);
    this.actionText = action.getAt(1) as Phaser.GameObjects.Text;
  }

  private createAstronaut(): Phaser.GameObjects.Container {
    const body = this.add.rectangle(0, 4, 25, 30, 0xf2efe2).setStrokeStyle(3, 0x20344a);
    const visor = this.add.circle(0, -13, 11, 0x6fa8c7).setStrokeStyle(3, 0xe9e5d6);
    const pack = this.add.rectangle(-15, 5, 7, 19, 0xb8c6c9).setStrokeStyle(2, 0x20344a);
    return this.add.container(this.start.x, this.start.y, [pack, body, visor]).setDepth(10);
  }

  private bindInput(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.attemptState !== 'aiming' || pointer.y > 615) return;
      this.aiming = true;
      this.updateAim(pointer.worldX, pointer.worldY);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.aiming && this.attemptState === 'aiming') {
        this.updateAim(pointer.worldX, pointer.worldY);
      }
    });
    this.input.on('pointerup', () => {
      this.aiming = false;
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.handlePrimaryAction());
    this.input.keyboard?.on('keydown-R', () => this.resetAttempt());
  }

  private updateAim(pointerX: number, pointerY: number): void {
    const rawAngle = Math.atan2(this.start.y - pointerY, pointerX - this.start.x);
    this.angleRadians = Phaser.Math.Clamp(rawAngle, MIN_ANGLE, MAX_ANGLE);
    this.drawAimArrow();
  }

  private handlePrimaryAction(): void {
    if (this.attemptState === 'aiming') {
      this.launch();
      return;
    }
    if (this.attemptState === 'result') {
      this.resetAttempt();
      return;
    }
    if (this.attemptState === 'complete') {
      this.scene.start('MenuScene');
    }
  }

  private launch(): void {
    this.attempts += 1;
    this.attemptState = 'flight';
    this.aiming = false;
    this.collectedIds.clear();
    this.maximumHeightY = this.start.y;
    this.attemptPath = [{ ...this.start }];
    this.currentTrailGraphics.clear();
    this.aimGraphics.clear();
    this.setCollectiblesCollectedState();
    this.controller.launch(this.angleRadians);
    this.actionText.setText('飞行中');
    this.statusText.setText('观察轨迹：高度、停留时间和落点都会受到重力影响。').setColor('#d7ebf7');
    this.updateAttemptText();
  }

  private resetAttempt(preserveHistory = true): void {
    if (this.attemptState === 'complete') return;
    if (preserveHistory && this.attemptPath.length > 1) {
      this.previousAttemptPath = this.attemptPath.map((point) => ({ ...point }));
    }
    this.attemptPath = [];
    this.collectedIds.clear();
    this.currentTrailGraphics.clear();
    this.controller.reset({
      start: this.start,
      gravity: this.phase === 'earth' ? EARTH_GRAVITY : MOON_GRAVITY,
      launchSpeed: LAUNCH_SPEED,
    });
    this.astronaut.setPosition(this.start.x, this.start.y);
    this.attemptState = 'aiming';
    this.actionText.setText('起跳');
    this.statusText.setText(
      this.phase === 'earth'
        ? '地球校准：拖动宇航员选择方向，再点击起跳。'
        : '月面任务：让同一条轨迹穿过两个模块，最后落到天线平台。',
    ).setColor('#fff1bf');
    this.setCollectiblesCollectedState();
    this.drawHistoryTrail();
    this.drawAimArrow();
    this.updateAttemptText();
  }

  private finishAttempt(
    landedOnTarget: boolean,
    finalX: number,
    landingVerticalSpeed?: number,
  ): void {
    const target = this.phase === 'earth' ? this.earthTarget : this.moonTarget;
    const outcome = classifyBallisticOutcome({
      collectedCount: this.collectedIds.size,
      requiredCollectibleCount: this.phase === 'earth' ? 0 : this.collectibles.length,
      landedOnTarget,
      landingVerticalSpeed,
      safeLandingSpeed: this.phase === 'earth' ? 500 : 285,
      maximumHeightY: this.maximumHeightY,
      requiredHeightY: this.phase === 'earth' ? 500 : 345,
      finalX,
      targetLeft: target.left,
      targetRight: target.right,
    });

    if (outcome.status === 'success') {
      if (this.phase === 'earth') {
        this.attemptState = 'result';
        this.actionText.setText('校准完成');
        this.statusText.setText('校准完成。同样的助推器到了月球，轨迹会发生什么变化？').setColor('#83e6a6');
        this.time.delayedCall(850, () => this.enterMoonPhase());
      } else {
        this.completeLevel();
      }
      return;
    }

    this.attemptState = 'result';
    this.actionText.setText('重试');
    this.statusText.setText(this.failureMessage(outcome.reason)).setColor('#ffaf91');
    this.previousAttemptPath = this.attemptPath.map((point) => ({ ...point }));
    this.drawHistoryTrail(0xff765f);
  }

  private enterMoonPhase(): void {
    this.phase = 'moon';
    this.angleRadians = Phaser.Math.DegToRad(35);
    this.previousAttemptPath = [];
    this.attemptPath = [];
    this.controller.reset({ start: this.start, gravity: MOON_GRAVITY, launchSpeed: LAUNCH_SPEED });
    this.drawPhase();
    this.resetAttempt(false);
    console.info('[MoonRepair] phase=moon');
  }

  private completeLevel(): void {
    this.attemptState = 'complete';
    this.actionText.setText('完成');
    this.statusText.setText('任务完成：两个模块已经安装，月面天线恢复工作。').setColor('#83e6a6');
    this.drawHistoryTrail(0x77d28a);
    new ProgressStore(window.localStorage).completeMoonJump();
    this.mapCompletion = new LevelRouter(
      this.scene,
      new StarManager(new SaveManager(window.localStorage)),
    ).completeLevel('1-1', 3);
    console.info('[MoonRepair] status=complete');

    this.add.rectangle(640, 360, 1_280, 720, 0x020811, 0.58).setDepth(29);
    this.add.rectangle(640, 330, 700, 390, 0x0c2036, 0.98)
      .setStrokeStyle(3, 0xf5d36c)
      .setDepth(30);
    this.addPixelStarCelebration();
    this.add.text(640, 276, '月面维修完成', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(31);
    this.add.text(640, 338, '获得「重力探索」通关星章', {
      color: '#8fe8ff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(31);
    this.add.text(640, 390, '我发现：重力越弱，同样一次起跳飞得越高、停留越久，落点也会更远。', {
      color: '#e4f2f8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      align: 'center',
      wordWrap: { width: 590 },
    }).setOrigin(0.5).setDepth(31);
    addButton(this, 545, 480, '再试一次', () => this.scene.restart(), 150, 46).setDepth(31);
    addButton(this, 735, 480, '返回地图', () => this.scene.start('MenuScene', {
      completedLevelId: '1-1',
      stars: this.mapCompletion?.award.currentStars ?? 3,
      newlyUnlockedIds: this.mapCompletion?.newlyUnlockedIds ?? [],
    }), 150, 46).setDepth(31);
  }

  private addPixelStarCelebration(): void {
    const texture = this.textures.get('map-assets');
    if (!texture.has('star-filled')) {
      texture.add('star-filled', 0, 240, 710, 125, 125);
    }
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

    const star = this.add.image(640, 205, 'map-assets', 'star-filled')
      .setDisplaySize(86, 86)
      .setDepth(36);
    const targetScaleX = star.scaleX;
    const targetScaleY = star.scaleY;
    star.setScale(0).setAlpha(0);
    this.tweens.add({
      targets: star,
      scaleX: targetScaleX,
      scaleY: targetScaleY,
      alpha: 1,
      angle: 360,
      duration: 520,
      ease: 'Stepped',
    });
    this.tweens.add({
      targets: star,
      scaleX: targetScaleX * 1.08,
      scaleY: targetScaleY * 1.08,
      duration: 720,
      delay: 560,
      ease: 'Stepped',
      yoyo: true,
      repeat: -1,
    });

    const colors = [0xffd84f, 0xfff1a0, 0x67d6ef];
    for (let index = 0; index < 16; index += 1) {
      const angle = (Math.PI * 2 * index) / 16;
      const distance = 66 + (index % 4) * 13;
      const spark = this.add.rectangle(640, 205, index % 3 === 0 ? 6 : 4, index % 3 === 0 ? 6 : 4, colors[index % colors.length])
        .setDepth(35);
      this.tweens.add({
        targets: spark,
        x: 640 + Math.cos(angle) * distance,
        y: 205 + Math.sin(angle) * distance,
        alpha: 0,
        duration: 450 + (index % 4) * 70,
        delay: index * 22,
        ease: 'Stepped',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private drawPhase(): void {
    this.stageGraphics.clear();
    this.destroyCollectibles();

    if (this.phase === 'earth') {
      this.stageGraphics.fillStyle(0x183b5c, 1);
      this.stageGraphics.fillRect(0, 585, 1_280, 35);
      this.stageGraphics.fillStyle(0x3b8157, 1);
      this.stageGraphics.fillRect(0, 578, 1_280, 7);
      this.stageGraphics.fillStyle(0x101d2b, 1);
      this.stageGraphics.fillRect(260, 585, 75, 35);
      this.stageGraphics.lineStyle(3, 0xf5d36c, 1);
      this.stageGraphics.strokeRect(
        this.earthTarget.left,
        this.earthTarget.top - 8,
        this.earthTarget.right - this.earthTarget.left,
        43,
      );
      this.phaseText.setText('阶段 A · 地球校准　重力 9.8 m/s²');
    } else {
      this.stageGraphics.fillStyle(0x3f4954, 1);
      this.stageGraphics.fillRect(0, 585, 280, 35);
      this.stageGraphics.fillStyle(0x87929c, 1);
      this.stageGraphics.fillRect(0, 577, 280, 8);
      this.stageGraphics.fillStyle(0x29313a, 1);
      this.stageGraphics.fillRect(280, 585, 705, 35);
      this.stageGraphics.fillStyle(0x58636d, 1);
      this.stageGraphics.fillRect(
        this.moonTarget.left,
        this.moonTarget.top,
        this.moonTarget.right - this.moonTarget.left,
        100,
      );
      this.stageGraphics.fillStyle(0x9aa3aa, 1);
      this.stageGraphics.fillRect(
        this.moonTarget.left,
        this.moonTarget.top - 8,
        this.moonTarget.right - this.moonTarget.left,
        8,
      );
      this.stageGraphics.lineStyle(3, 0xf5d36c, 1);
      this.stageGraphics.strokeRect(
        this.moonTarget.left,
        this.moonTarget.top - 8,
        this.moonTarget.right - this.moonTarget.left,
        108,
      );
      this.drawAntenna();
      this.createCollectibles();
      this.phaseText.setText('阶段 B · 月面维修　重力 1.62 m/s²');
    }
  }

  private drawAntenna(): void {
    this.stageGraphics.lineStyle(4, 0xdce8ee, 1);
    this.stageGraphics.lineBetween(1_115, 512, 1_115, 425);
    this.stageGraphics.strokeCircle(1_115, 425, 27);
    this.stageGraphics.lineBetween(1_098, 442, 1_132, 408);
    this.add.text(1_082, 532, '天线平台', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
    });
  }

  private createCollectibles(): void {
    const definitions = [
      { id: 'module-a', x: 495, y: 350, label: 'A' },
      { id: 'module-b', x: 808, y: 332, label: 'B' },
    ];
    this.collectibles = definitions.map((definition) => {
      const glow = this.add.circle(0, 0, 22, 0xf5d36c, 0.2).setStrokeStyle(2, 0xf5d36c);
      const core = this.add.rectangle(0, 0, 24, 24, 0x58d5e8).setStrokeStyle(3, 0xf1e2b8);
      const label = this.add.text(0, 0, definition.label, {
        color: '#071426',
        fontFamily: 'Arial, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
      }).setOrigin(0.5);
      return {
        id: definition.id,
        target: { x: definition.x, y: definition.y, radius: 26 },
        view: this.add.container(definition.x, definition.y, [glow, core, label]).setDepth(5),
      };
    });
  }

  private destroyCollectibles(): void {
    this.collectibles.forEach((collectible) => collectible.view.destroy());
    this.collectibles = [];
  }

  private collectCrossedModules(from: Vector2, to: Vector2): void {
    this.collectibles.forEach((collectible) => {
      if (
        !this.collectedIds.has(collectible.id)
        && segmentIntersectsCircle(from, to, collectible.target)
      ) {
        this.collectedIds.add(collectible.id);
        collectible.view.setAlpha(0.35).setScale(1.25);
        this.statusText.setText(`已收集 ${this.collectedIds.size}/${this.collectibles.length} 个电源模块。`).setColor('#83e6a6');
        this.updateAttemptText();
      }
    });
  }

  private setCollectiblesCollectedState(): void {
    this.collectibles.forEach((collectible) => collectible.view.setAlpha(1).setScale(1));
  }

  private drawAimArrow(): void {
    this.aimGraphics.clear();
    if (this.attemptState !== 'aiming') return;

    const length = 112;
    const endX = this.start.x + Math.cos(this.angleRadians) * length;
    const endY = this.start.y - Math.sin(this.angleRadians) * length;
    this.aimGraphics.lineStyle(5, 0x58d5e8, 1);
    this.aimGraphics.lineBetween(this.start.x, this.start.y, endX, endY);
    this.aimGraphics.fillStyle(0x58d5e8, 1);
    this.aimGraphics.fillCircle(endX, endY, 7);
    this.aimGraphics.lineStyle(2, 0xf5d36c, 0.8);
    this.aimGraphics.strokeCircle(this.start.x, this.start.y, 42);
    this.angleText.setText(`起跳方向 ${Math.round(Phaser.Math.RadToDeg(this.angleRadians))}°`);
  }

  private drawCurrentTrail(): void {
    this.drawPath(this.currentTrailGraphics, this.attemptPath, 0x58d5e8, 0.95, 3);
  }

  private drawHistoryTrail(color = 0x95b4c8): void {
    const path = this.previousAttemptPath.length > 1 ? this.previousAttemptPath : this.attemptPath;
    this.drawPath(this.historyTrailGraphics, path, color, 0.45, 2);
  }

  private drawPath(
    graphics: Phaser.GameObjects.Graphics,
    path: Vector2[],
    color: number,
    alpha: number,
    width: number,
  ): void {
    graphics.clear();
    if (path.length < 2) return;
    graphics.lineStyle(width, color, alpha);
    graphics.beginPath();
    graphics.moveTo(path[0].x, path[0].y);
    for (let index = 1; index < path.length; index += 1) {
      graphics.lineTo(path[index].x, path[index].y);
    }
    graphics.strokePath();
  }

  private failureMessage(reason: BallisticFailureReason): string {
    const messages: Record<BallisticFailureReason, string> = {
      height_too_low: '最高点还差一点。把起跳方向再抬高一些。',
      landed_short: '落点太近了。试试把方向压低一些，让向前的速度更多。',
      overshot: '飞过头了。月球上会停留很久，把方向再抬高一些会缩短水平距离。',
      missing_collectible: '落点正确，但还有模块没收集。让轨迹同时穿过 A 和 B。',
      hard_landing: '到达平台时速度太快。换一个更高的弧线，让落点更平缓。',
    };
    return `${messages[reason]}　点击“重试”保留上一条轨迹。`;
  }

  private updateAttemptText(): void {
    this.attemptText.setText(`尝试 ${this.attempts}　模块 ${this.collectedIds.size}/${this.collectibles.length}`);
  }
}
