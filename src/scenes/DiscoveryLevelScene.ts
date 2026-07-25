import * as Phaser from 'phaser';
import type { DiscoveryChoice, DiscoveryLevelDefinition } from '../levels/DiscoveryLevels';
import { starsForAttempts } from '../levels/DiscoveryLevels';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { addButton } from '../ui/SceneUi';

export class DiscoveryLevelScene extends Phaser.Scene {
  private readonly definition: DiscoveryLevelDefinition;
  private attempts = 0;
  private readonly exploredChoices = new Set<string>();
  private resultTitle!: Phaser.GameObjects.Text;
  private resultDetail!: Phaser.GameObjects.Text;
  private stage!: Phaser.GameObjects.Graphics;
  private conditionButtons: Phaser.GameObjects.Container[] = [];
  private predictionButtons: Phaser.GameObjects.Container[] = [];
  private stageSprites: Phaser.GameObjects.GameObject[] = [];
  private continueButton!: Phaser.GameObjects.Container;
  private selectedChoice: DiscoveryChoice | undefined;
  private learningPhase: 'condition' | 'prediction' | 'observation' = 'condition';
  private completed = false;
  private hasLevelArtwork = false;

  constructor(definition: DiscoveryLevelDefinition) {
    super({ key: definition.sceneKey });
    this.definition = definition;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x071426);
    this.hasLevelArtwork = this.createLevelBackground();
    if (!this.hasLevelArtwork) this.drawStarfield();
    this.createHeader();
    this.createStage();
    this.createChoices();

    this.input.keyboard?.on('keydown-ONE', () => this.handleNumberKey(0));
    this.input.keyboard?.on('keydown-TWO', () => this.handleNumberKey(1));
    this.input.keyboard?.on('keydown-THREE', () => this.handleNumberKey(2));
    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private createHeader(): void {
    this.add.rectangle(0, 0, 1_280, 88, 0x050c17, 0.96).setOrigin(0);
    this.add.text(42, 18, this.definition.title, {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '29px',
      fontStyle: 'bold',
    });
    this.add.text(42, 53, this.definition.task, {
      color: '#d5e9f8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
    });
    if (!this.anims.exists('stardust-normal-loop')) {
      this.anims.create({
        key: 'stardust-normal-loop',
        frames: this.anims.generateFrameNumbers('stardust-companion', { start: 0, end: 3 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    const stardust = this.add.sprite(1_055, 44, 'stardust-companion', 0)
      .setScale(1.2)
      .play('stardust-normal-loop');
    this.tweens.add({
      targets: stardust,
      y: 39,
      duration: 1_100,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
    addButton(this, 1_176, 42, '返回地图', () => this.scene.start('MenuScene'), 150, 44);
  }

  private createStage(): void {
    this.add.rectangle(640, 335, 1_160, 430, 0x07182a, this.hasLevelArtwork ? 0.74 : 0.9);
    this.add.nineslice(
      640,
      335,
      'ui-panel-nine-slice',
      0,
      1_160,
      430,
      18,
      18,
      18,
      18,
    );
    this.stage = this.add.graphics();
    this.drawVisual(undefined);

    this.resultTitle = this.add.text(640, 492, '步骤 1/4 · 选择一个实验条件', {
      color: '#ffe9a8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '23px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.resultDetail = this.add.text(640, 528, '选好后先记录预测；预测不计分，也不会扣星。', {
      color: '#b8d6e7',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      align: 'center',
      lineSpacing: 6,
      wordWrap: { width: 940 },
    }).setOrigin(0.5);
  }

  private createChoices(): void {
    this.add.text(72, 576, this.definition.parameterLabel, {
      color: '#8ed6ea',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
    });
    const centers = [300, 640, 980];
    this.conditionButtons = this.definition.choices.map((choice, index) => (
      addButton(this, centers[index], 636, `${index + 1}  ${choice.label}`, () => this.selectCondition(index), 270, 56)
    ));
    this.predictionButtons = this.definition.choices.map((choice, index) => (
      addButton(this, centers[index], 636, `${index + 1}  ${choice.predictionLabel}`, () => this.recordPrediction(index), 270, 56)
    ));
    this.setButtonGroupVisible(this.predictionButtons, false);

    this.continueButton = addButton(this, 640, 636, '继续实验', () => this.prepareNextExperiment(), 220, 56);
    this.setButtonVisible(this.continueButton, false);
  }

  private handleNumberKey(index: number): void {
    if (this.completed) return;
    if (this.learningPhase === 'prediction') {
      this.recordPrediction(index);
    } else if (this.learningPhase === 'condition') {
      this.selectCondition(index);
    }
  }

  private selectCondition(index: number): void {
    if (this.completed || this.learningPhase !== 'condition') return;
    const choice = this.definition.choices[index];
    if (!choice) return;

    this.selectedChoice = choice;
    this.learningPhase = 'prediction';
    this.setButtonGroupVisible(this.conditionButtons, false);
    this.setButtonGroupVisible(this.predictionButtons, true);
    this.resultTitle.setText(`步骤 2/4 · 先预测：${choice.label}`);
    this.resultDetail.setText(`${this.definition.predictionPrompt}\n预测只用于和结果比较，不判对错。`);
  }

  private recordPrediction(index: number): void {
    if (this.completed || this.learningPhase !== 'prediction' || !this.selectedChoice) return;
    const prediction = this.definition.choices[index];
    if (!prediction) return;
    const choice = this.selectedChoice;
    this.selectedChoice = undefined;
    this.learningPhase = 'observation';

    this.attempts += 1;
    this.exploredChoices.add(choice.id);
    this.drawVisual(choice);
    const comparison = prediction.id === choice.id ? '预测与观察一致' : '预测与观察不同';
    this.resultTitle.setText(`步骤 3/4 · 观察：${choice.resultTitle}`);
    this.resultDetail.setText(
      `我的预测：${prediction.predictionLabel}（${comparison}）\n步骤 4/4 · 解释：${choice.resultDetail}`,
    );
    this.setButtonGroupVisible(this.predictionButtons, false);

    const shouldComplete = this.definition.completionMode === 'observe-all'
      ? this.exploredChoices.size === this.definition.choices.length
      : choice.outcome === 'success';

    if (shouldComplete) {
      this.time.delayedCall(650, () => this.completeLevel());
    } else {
      this.setButtonVisible(this.continueButton, true);
    }
  }

  private prepareNextExperiment(): void {
    if (this.completed || this.learningPhase !== 'observation') return;
    this.learningPhase = 'condition';
    this.setButtonVisible(this.continueButton, false);
    this.setButtonGroupVisible(this.conditionButtons, true);
    this.resultTitle.setText('步骤 1/4 · 选择下一个实验条件');
    this.resultDetail.setText('保留刚才的轨迹作为证据，再改变一个条件继续比较。');
  }

  private setButtonGroupVisible(buttons: readonly Phaser.GameObjects.Container[], visible: boolean): void {
    buttons.forEach((button) => this.setButtonVisible(button, visible));
  }

  private setButtonVisible(button: Phaser.GameObjects.Container, visible: boolean): void {
    button.setVisible(visible);
    if (visible) {
      button.setInteractive({ useHandCursor: true });
    } else {
      button.disableInteractive();
    }
  }

  private completeLevel(): void {
    if (this.completed) return;
    this.completed = true;
    this.setButtonGroupVisible(this.conditionButtons, false);
    this.setButtonGroupVisible(this.predictionButtons, false);
    this.setButtonVisible(this.continueButton, false);
    const earnedStars = starsForAttempts(
      this.attempts,
      this.exploredChoices.size,
      this.definition.choices.length,
    );
    new StarManager(new SaveManager(window.localStorage)).awardStars(this.definition.id, earnedStars);

    this.add.image(640, 350, 'ui-result-star-panel')
      .setScale(2.1)
      .setDepth(20);
    this.add.text(640, 108, '任务完成', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(21);
    if (!this.anims.exists('result-star-reveal')) {
      this.anims.create({
        key: 'result-star-reveal',
        frames: this.anims.generateFrameNumbers('map-star-slot', { start: 0, end: 5 }),
        frameRate: 11,
        repeat: 0,
      });
    }
    [451, 640, 829].forEach((x, index) => {
      const filled = index < earnedStars;
      const star = this.add.sprite(x, 288, 'map-star-slot', filled ? 5 : 0)
        .setScale(1.55)
        .setDepth(22);
      if (filled) {
        this.time.delayedCall(160 + index * 190, () => {
          if (star.active) star.play('result-star-reveal');
        });
      }
    });
    this.add.text(640, 354, `我发现：${this.definition.discovery}`, {
      color: '#e9f5f8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 680 },
    }).setOrigin(0.5).setDepth(21);
    this.add.text(640, 421, this.definition.why, {
      color: '#a9d5e7',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      align: 'center',
      wordWrap: { width: 660 },
    }).setOrigin(0.5).setDepth(21);
    const nextLevel = getNextMapNodeDefinition(this.definition.id);
    addButton(this, 435, 505, '再来一次', () => this.scene.restart(), 170, 48).setDepth(22);
    addButton(this, 640, 505, '返回地图', () => this.scene.start('MenuScene'), 170, 48).setDepth(22);
    addButton(this, 845, 505, nextLevel ? '下一关' : '完成旅程', () => {
      if (nextLevel?.sceneKey) {
        this.scene.start(nextLevel.sceneKey, { levelId: nextLevel.id });
      } else {
        this.scene.start('MenuScene', { journeyCompleted: true });
      }
    }, 170, 48).setDepth(22);
  }

  private drawVisual(choice: DiscoveryChoice | undefined): void {
    this.stageSprites.forEach((sprite) => sprite.destroy());
    this.stageSprites = [];
    this.stage.clear();
    switch (this.definition.visual) {
      case 'gravity':
        this.drawGravity(choice);
        break;
      case 'orbit':
        this.drawOrbit(choice);
        break;
      case 'altitude':
        this.drawAltitude(choice);
        break;
      case 'rendezvous':
        this.drawRendezvous(choice);
        break;
      case 'system':
        this.drawSystem(choice);
        break;
      case 'creator':
        this.drawCreator(choice);
        break;
    }
  }

  private drawGravity(choice: DiscoveryChoice | undefined): void {
    const floorY = 438;
    this.stage.fillStyle(0x52616d, 1).fillRect(145, floorY, 990, 24);
    this.stage.lineStyle(3, 0xffd86a, 0.9).lineBetween(260, floorY, 260, floorY - 300);
    for (let step = 0; step <= 6; step += 1) {
      this.stage.lineBetween(250, floorY - step * 50, 270, floorY - step * 50);
    }
    if (!choice) {
      this.stage.fillStyle(0xf2efe2, 1).fillRect(622, floorY - 52, 36, 52);
      this.stage.fillStyle(0x6fa8c7, 1).fillCircle(640, floorY - 60, 15);
      return;
    }
    const height = 80 + choice.visualValue * 225;
    this.stage.fillStyle(0xf2efe2, 1).fillRect(622, floorY - height, 36, 52);
    this.stage.fillStyle(0x6fa8c7, 1).fillCircle(640, floorY - height - 8, 15);
    this.stage.lineStyle(3, 0x61d8ef, 0.8);
    this.stage.beginPath();
    this.stage.moveTo(640, floorY - 10);
    this.stage.lineTo(640, floorY - height);
    this.stage.strokePath();
  }

  private drawOrbit(choice: DiscoveryChoice | undefined): void {
    ['body', 'clouds', 'highlight'].forEach((layer) => {
      const earthLayer = this.add.image(640, 302, `l03-earth-${layer}`).setScale(0.8);
      this.stageSprites.push(earthLayer);
    });
    if (choice?.id === 'slow') {
      const dangerLayer = this.add.image(640, 302, 'l03-earth-atmosphere-danger')
        .setScale(0.8)
        .setAlpha(0.82);
      this.stageSprites.push(dangerLayer);
    }
    const satelliteStart = choice?.id === 'slow'
      ? 8
      : choice?.id === 'fast' ? 4 : 0;
    const satelliteAnimation = `l03-satellite-${satelliteStart}`;
    this.ensureLoopAnimation(
      satelliteAnimation,
      'l03-communication-satellite',
      satelliteStart,
      satelliteStart + 3,
      8,
    );
    const satellite = this.add.sprite(850, 292, 'l03-communication-satellite', satelliteStart)
      .setScale(1.35)
      .play(satelliteAnimation);
    this.stageSprites.push(satellite);
    if (!choice) return;
    this.stage.lineStyle(3, choice.outcome === 'failure' ? 0xff7966 : 0x63e5a5, 0.95);
    if (choice.id === 'stable') {
      this.stage.strokeEllipse(640, 302, 420, 260);
    } else if (choice.id === 'slow') {
      this.stage.beginPath().moveTo(840, 250).lineTo(755, 290).lineTo(720, 325).strokePath();
    } else {
      this.stage.beginPath().moveTo(840, 250).lineTo(940, 190).lineTo(1_080, 150).strokePath();
    }
  }

  private drawAltitude(choice: DiscoveryChoice | undefined): void {
    this.stage.lineStyle(2, 0x4d8ca8, 0.65).strokeCircle(640, 315, 135);
    this.stage.lineStyle(3, 0xffd86a, 0.7).strokeCircle(640, 315, 205);
    ['body', 'clouds', 'highlight'].forEach((layer) => {
      const earthLayer = this.add.image(640, 315, `l03-earth-${layer}`).setScale(0.62);
      this.stageSprites.push(earthLayer);
    });
    const clipStart = choice?.id === 'apogee-burn' ? 8 : choice ? 4 : 0;
    const animationKey = `l04-transfer-${clipStart}`;
    this.ensureLoopAnimation(animationKey, 'l04-transfer-satellite', clipStart, clipStart + 3, 8);
    const satellite = this.add.sprite(845, 304, 'l04-transfer-satellite', clipStart)
      .setScale(1.35)
      .play(animationKey);
    this.stageSprites.push(satellite);
    const windowFrame = choice?.id === 'apogee-burn' ? 5 : choice ? 3 : 0;
    const window = this.add.sprite(640, 162, 'l04-apogee-window', windowFrame).setScale(1.25);
    this.stageSprites.push(window);
    if (!choice) return;
    const success = choice.id === 'apogee-burn';
    this.stage.lineStyle(4, success ? 0x63e5a5 : 0xff7966, 0.95);
    if (choice.id === 'one-burn') {
      this.stage.strokeEllipse(640, 315, 400, 270);
    } else if (choice.id === 'early-burn') {
      this.stage.strokeEllipse(680, 290, 380, 300);
    } else {
      this.stage.strokeCircle(640, 315, 205);
    }
  }

  private drawRendezvous(choice: DiscoveryChoice | undefined): void {
    this.stage.lineStyle(3, 0x61d8ef, 0.8);
    this.stage.beginPath().moveTo(340, 315).lineTo(610, 170).lineTo(900, 230).strokePath();
    const offset = choice?.visualValue ?? 0;
    const targetX = choice ? 900 + offset * 115 : 1_005;
    this.stage.lineStyle(2, 0xffd86a, 0.8).strokeRect(866, 202, 70, 70);
    const shipStart = choice?.outcome === 'success'
      ? 8
      : choice ? 12 : 0;
    const shipAnimation = `l05-rescue-${shipStart}`;
    this.ensureLoopAnimation(shipAnimation, 'l05-rescue-ship', shipStart, shipStart + 3, 8);
    const shipX = choice?.outcome === 'success'
      ? 825
      : choice ? targetX - 180 : 700;
    const ship = this.add.sprite(shipX, 250, 'l05-rescue-ship', shipStart)
      .setScale(1.25)
      .play(shipAnimation);
    this.stageSprites.push(ship);

    const astronautStart = choice?.outcome === 'success' ? 10 : choice ? 6 : 0;
    const astronautEnd = choice?.outcome === 'success' ? 13 : choice ? 9 : 5;
    const astronautAnimation = `l05-astronaut-${astronautStart}`;
    this.ensureLoopAnimation(
      astronautAnimation,
      'l05-stranded-astronaut',
      astronautStart,
      astronautEnd,
      7,
    );
    const astronaut = this.add.sprite(910, 235, 'l05-stranded-astronaut', astronautStart)
      .setScale(1.25)
      .play(astronautAnimation);
    this.stageSprites.push(astronaut);
  }

  private drawSystem(choice: DiscoveryChoice | undefined): void {
    const danger = choice?.outcome === 'failure';
    this.stage.lineStyle(3, danger ? 0xff7966 : 0x63e5a5, 0.9);
    if (choice?.id === 'old-speed') {
      this.stage.beginPath().moveTo(850, 280).lineTo(770, 300).lineTo(730, 315).strokePath();
    } else if (choice?.id === 'excess-speed') {
      this.stage.beginPath().moveTo(850, 280).lineTo(980, 210).lineTo(1_080, 180).strokePath();
    } else {
      this.stage.strokeEllipse(640, 310, 430, 250);
    }
    const bodyFrame = choice ? 2 : 1;
    const centralBody = this.add.sprite(640, 310, 'l06-central-bodies', bodyFrame).setScale(1.05);
    this.stageSprites.push(centralBody);

    const satelliteStart = choice?.id === 'matched-speed'
      ? 4
      : choice?.id === 'excess-speed' ? 8 : 0;
    const satelliteAnimation = `l06-satellite-${satelliteStart}`;
    this.ensureLoopAnimation(
      satelliteAnimation,
      'l06-satellites',
      satelliteStart,
      satelliteStart + 3,
      8,
    );
    const satellite = this.add.sprite(850, 280, 'l06-satellites', satelliteStart)
      .setScale(1.35)
      .play(satelliteAnimation);
    this.stageSprites.push(satellite);
  }

  private drawCreator(choice: DiscoveryChoice | undefined): void {
    this.stage.lineStyle(3, choice?.outcome === 'failure' ? 0xff7966 : 0x63e5a5, 0.9);
    if (choice?.id === 'near-slow') {
      this.stage.beginPath().moveTo(890, 235).lineTo(700, 265).lineTo(505, 305).strokePath();
    } else if (choice?.id === 'far-fast') {
      this.stage.beginPath().moveTo(850, 225).lineTo(1_000, 175).lineTo(1_120, 145).strokePath();
    } else {
      this.stage.strokeEllipse(650, 310, 620, 310);
    }
    ['body', 'corona', 'flare'].forEach((layer) => {
      const animationKey = `l07-sun-${layer}-loop`;
      this.ensureLoopAnimation(animationKey, `l07-sun-${layer}`, 0, 7, 8);
      const sunLayer = this.add.sprite(420, 310, `l07-sun-${layer}`, 0)
        .setScale(0.72)
        .play(animationKey);
      this.stageSprites.push(sunLayer);
    });

    const planetStart = choice?.id === 'near-slow'
      ? 0
      : choice?.id === 'far-fast' ? 16 : 8;
    const planetAnimation = `l07-planet-${planetStart}`;
    this.ensureLoopAnimation(planetAnimation, 'l07-planets', planetStart, planetStart + 7, 8);
    const planet = this.add.sprite(875, 235, 'l07-planets', planetStart)
      .setScale(0.92)
      .play(planetAnimation);
    this.stageSprites.push(planet);

    const generatorAnimation = 'l07-generator-loop';
    this.ensureLoopAnimation(generatorAnimation, 'l07-planet-generator', 0, 5, 7);
    const generator = this.add.sprite(700, 190, 'l07-planet-generator', 0)
      .setScale(0.62)
      .play(generatorAnimation);
    this.stageSprites.push(generator);
  }

  private drawStarfield(): void {
    for (let index = 0; index < 46; index += 1) {
      const x = 20 + ((index * 179) % 1_240);
      const y = 96 + ((index * 103) % 560);
      this.add.circle(x, y, index % 9 === 0 ? 2 : 1, index % 6 === 0 ? 0xffd86a : 0x86cce9, 0.55);
    }
  }

  private createLevelBackground(): boolean {
    const layers = this.definition.id === '2-1'
      ? ['far', 'mid', 'near', 'fx-mask']
      : this.definition.id === '2-2'
      ? ['far', 'mid', 'near', 'fx-mask']
      : this.definition.id === '2-3'
        ? ['far', 'earth', 'moon', 'near', 'fx-mask']
        : this.definition.id === '3-1'
          ? ['far', 'mid', 'near', 'fx-mask']
          : this.definition.id === '3-2'
            ? ['far', 'mid', 'near']
          : null;
    if (!layers) return false;

    const prefix = this.definition.id === '2-1'
      ? 'l03'
      : this.definition.id === '2-2'
        ? 'l04'
      : this.definition.id === '2-3'
        ? 'l05'
        : this.definition.id === '3-1' ? 'l06' : 'l07';
    layers.forEach((layer, index) => {
      const image = this.add.image(640, 360, `${prefix}-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-10 + index)
        .setAlpha(layer === 'fx-mask' ? 0.55 : 1);
      if (layer !== 'far') {
        this.tweens.add({
          targets: image,
          x: 640 + (index % 2 === 0 ? 4 : -4),
          y: 360 + (index % 2 === 0 ? -2 : 2),
          duration: 11_000 + index * 1_100,
          ease: 'Sine.InOut',
          yoyo: true,
          repeat: -1,
        });
      }
    });
    return true;
  }

  private ensureLoopAnimation(
    key: string,
    texture: string,
    start: number,
    end: number,
    frameRate: number,
  ): void {
    if (this.anims.exists(key)) return;
    this.anims.create({
      key,
      frames: this.anims.generateFrameNumbers(texture, { start, end }),
      frameRate,
      repeat: -1,
    });
  }
}
