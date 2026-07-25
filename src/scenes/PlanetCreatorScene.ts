import * as Phaser from 'phaser';
import {
  evaluatePlanetOrbit,
  PlanetForgeController,
  type ForgeResource,
  type MomentumModule,
  type OrbitDistance,
  type PlanetOrbitOutcome,
  type PlanetOrbitResult,
} from '../game/planet/PlanetOrbitController';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { addStarBadge } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const FLOOR_Y = 620;
const PLAYER_Y = 590;
const FORGE_X = 690;
const GATE_X = 1_185;
const SUN_CENTER = { x: 410, y: 370 };
const RESOURCE_ORDER: ForgeResource[] = ['rock', 'water', 'atmosphere'];
const DISTANCE_ORDER: OrbitDistance[] = ['near', 'middle', 'far'];
const MOMENTUM_ORDER: MomentumModule[] = ['weak', 'medium', 'strong'];

type CreatorPhase = 'collect' | 'forge' | 'setup' | 'flight' | 'century' | 'exit' | 'complete';
type SetupStep = 'distance' | 'momentum' | 'ready';

interface PlanetCreatorDebug {
  phase: CreatorPhase;
  setupStep: SetupStep;
  installedResources: number;
  carriedResource: ForgeResource | null;
  forged: boolean;
  distance: OrbitDistance | null;
  momentum: MomentumModule | null;
  attempts: number;
  outcome: PlanetOrbitOutcome | null;
  years: number;
  gateOpen: boolean;
}

const RESOURCE_INFO: Record<ForgeResource, { x: number; label: string; frame: number; color: number }> = {
  rock: { x: 145, label: '岩石星核', frame: 0, color: 0xd59a62 },
  water: { x: 310, label: '水资源', frame: 1, color: 0x62cbea },
  atmosphere: { x: 475, label: '大气资源', frame: 2, color: 0xa98bea },
};

const DISTANCE_LABELS: Record<OrbitDistance, string> = {
  near: '近轨',
  middle: '中轨',
  far: '远轨',
};

const MOMENTUM_LABELS: Record<MomentumModule, string> = {
  weak: '低速',
  medium: '中速',
  strong: '高速',
};

export class PlanetCreatorScene extends Phaser.Scene {
  private phase: CreatorPhase = 'collect';
  private setupStep: SetupStep = 'distance';
  private forge = new PlanetForgeController();
  private carriedResource: ForgeResource | null = null;
  private forged = false;
  private selectedDistance: OrbitDistance | null = 'middle';
  private selectedMomentum: MomentumModule | null = 'medium';
  private attempts = 0;
  private lastResult: PlanetOrbitResult | null = null;
  private years = 0;
  private gateOpen = false;

  private workshopLayer!: Phaser.GameObjects.Container;
  private orbitLayer!: Phaser.GameObjects.Container;
  private gateLayer!: Phaser.GameObjects.Container;
  private resourceViews = new Map<ForgeResource, Phaser.GameObjects.Container>();
  private forgeSprite!: Phaser.GameObjects.Sprite;
  private forgeSockets: Phaser.GameObjects.Arc[] = [];
  private astronaut!: Phaser.GameObjects.Sprite;
  private carriedSprite!: Phaser.GameObjects.Sprite;
  private playerX = 55;
  private gateSprite!: Phaser.GameObjects.Sprite;
  private gateGlow!: Phaser.GameObjects.Arc;
  private planet!: Phaser.GameObjects.Sprite;
  private orbitGraphics!: Phaser.GameObjects.Graphics;
  private trailGraphics!: Phaser.GameObjects.Graphics;
  private setupHeadline!: Phaser.GameObjects.Text;
  private setupInstruction!: Phaser.GameObjects.Text;
  private selectionText!: Phaser.GameObjects.Text;
  private yearText!: Phaser.GameObjects.Text;
  private yearProgress!: Phaser.GameObjects.Graphics;
  private objectiveText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private attemptsText!: Phaser.GameObjects.Text;
  private flightElapsed = 0;
  private centuryElapsed = 0;
  private orbitAngle = 0;
  private trailPoints: Phaser.Math.Vector2[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'PlanetCreatorScene' });
  }

  create(): void {
    this.resetState();
    this.createAnimations();
    this.createBackdrop();
    this.workshopLayer = this.add.container(0, 0);
    this.orbitLayer = this.add.container(0, 0).setVisible(false);
    this.gateLayer = this.add.container(0, 0).setVisible(false);
    this.createWorkshop();
    this.createOrbitStage();
    this.createHud();
    this.createPlayer();
    this.createInput();
    this.refreshWorkshop();
    this.setStatus('把岩石、水和大气逐个送进星球铸造炉。');
    this.publishDebug();
  }

  update(_time: number, deltaMilliseconds: number): void {
    const delta = Math.min(deltaMilliseconds / 1_000, 0.05);
    if (this.phase === 'flight') {
      this.updateFlight(delta);
      this.publishDebug();
      return;
    }
    if (this.phase === 'century') {
      this.updateStableOrbit(delta);
      this.updateCentury(delta);
      this.publishDebug();
      return;
    }
    if (this.phase === 'setup') {
      this.updateSetupInput();
      this.publishDebug();
      return;
    }
    if (this.phase === 'complete' || this.phase === 'forge') return;
    this.updatePlayer(delta);
    this.updateWorkshopPrompt();
    if (Phaser.Input.Keyboard.JustDown(this.keyE)) this.tryWorkshopInteraction();
    if (this.phase === 'exit' && this.playerX >= GATE_X - 10) this.completeLevel();
    this.publishDebug();
  }

  private resetState(): void {
    this.phase = 'collect';
    this.setupStep = 'distance';
    this.forge = new PlanetForgeController();
    this.carriedResource = null;
    this.forged = false;
    this.selectedDistance = 'middle';
    this.selectedMomentum = 'medium';
    this.attempts = 0;
    this.lastResult = null;
    this.years = 0;
    this.gateOpen = false;
    this.playerX = 55;
    this.flightElapsed = 0;
    this.centuryElapsed = 0;
    this.orbitAngle = 0;
    this.trailPoints = [];
    this.resourceViews.clear();
    this.forgeSockets = [];
  }

  private createAnimations(): void {
    const clips = [
      { key: 'creator-idle', texture: 'astronaut-actions', start: 0, end: 3, rate: 6 },
      { key: 'creator-walk', texture: 'astronaut-actions', start: 4, end: 11, rate: 10 },
      { key: 'creator-forge', texture: 'l07-planet-generator', start: 0, end: 5, rate: 8 },
      { key: 'creator-planet', texture: 'l07-planets', start: 8, end: 15, rate: 8 },
      { key: 'creator-gate-open', texture: 'l02-exit-door', start: 0, end: 8, rate: 10 },
    ];
    clips.forEach(({ key, texture, start, end, rate }) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: rate,
        repeat: key === 'creator-forge' ? 0 : -1,
      });
    });
  }

  private createBackdrop(): void {
    this.cameras.main.setBackgroundColor(0x030813);
    ['far', 'mid', 'near'].forEach((layer, index) => {
      const image = this.add.image(640, 360, `l07-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setAlpha(layer === 'near' ? 0.7 : 1)
        .setDepth(-30 + index);
      if (layer !== 'far') {
        this.tweens.add({
          targets: image,
          x: image.x + (index % 2 ? -5 : 5),
          duration: 13_000 + index * 1_200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut',
        });
      }
    });
    this.add.rectangle(0, 0, 1_280, 720, 0x020812, 0.17).setOrigin(0).setDepth(-10);
  }

  private createWorkshop(): void {
    const shade = this.add.rectangle(0, 88, 1_280, 532, 0x03101a, 0.33).setOrigin(0);
    const floor = this.add.rectangle(0, FLOOR_Y, 1_095, 100, 0x081722, 0.98).setOrigin(0);
    const edge = this.add.rectangle(0, FLOOR_Y, 1_095, 7, 0x3c7488).setOrigin(0);
    this.workshopLayer.add([shade, floor, edge]);

    RESOURCE_ORDER.forEach((resource) => {
      const info = RESOURCE_INFO[resource];
      const glow = this.add.circle(0, -15, 53, info.color, 0.08)
        .setStrokeStyle(2, info.color, 0.5);
      const pedestal = this.add.rectangle(0, 23, 100, 42, 0x0e2837)
        .setStrokeStyle(3, 0x436f80, 0.9);
      const pod = this.add.sprite(0, -16, 'l07-resource-canisters', info.frame).setScale(0.88);
      const label = this.add.text(0, 62, info.label, {
        color: '#c8e4ec',
        fontFamily: 'monospace',
        fontSize: '13px',
      }).setOrigin(0.5);
      const root = this.add.container(info.x, 540, [glow, pedestal, pod, label])
        .setSize(125, 135)
        .setInteractive({ useHandCursor: true });
      root.on('pointerdown', () => this.collectResource(resource));
      this.resourceViews.set(resource, root);
      this.workshopLayer.add(root);
      this.tweens.add({
        targets: pod,
        y: -21,
        duration: 950 + info.x,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
    });

    const forgeHalo = this.add.circle(FORGE_X, 350, 185, 0x69d5ec, 0.06)
      .setStrokeStyle(4, 0x3e7789, 0.75);
    const forgeRing = this.add.circle(FORGE_X, 350, 133, 0x071521, 0.96)
      .setStrokeStyle(5, 0x5b8796, 0.82);
    this.forgeSprite = this.add.sprite(FORGE_X, 350, 'l07-planet-generator', 0)
      .setScale(1.35);
    const forgeTitle = this.add.text(FORGE_X, 190, '星球铸造炉', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '23px',
      fontStyle: 'bold',
      letterSpacing: 3,
    }).setOrigin(0.5);
    const forgePrompt = this.add.text(FORGE_X, 520, '把材料送到这里', {
      color: '#a8cbd6',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(0.5);
    this.workshopLayer.add([forgeHalo, forgeRing, this.forgeSprite, forgeTitle, forgePrompt]);

    RESOURCE_ORDER.forEach((_resource, index) => {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / 3;
      const socket = this.add.circle(
        FORGE_X + Math.cos(angle) * 112,
        350 + Math.sin(angle) * 112,
        12,
        0x173342,
      ).setStrokeStyle(2, 0x688894, 0.9);
      this.forgeSockets.push(socket);
      this.workshopLayer.add(socket);
    });

    this.createGate();
  }

  private createGate(): void {
    this.gateGlow = this.add.circle(GATE_X, 470, 120, 0x5c6d79, 0.04)
      .setStrokeStyle(3, 0x4c6e7a, 0.45);
    this.gateSprite = this.add.sprite(GATE_X, 470, 'l02-exit-door', 0).setScale(1.7);
    this.gateLayer.add([
      this.gateGlow,
      this.gateSprite,
    ]);
  }

  private createOrbitStage(): void {
    const shade = this.add.rectangle(0, 88, 1_280, 632, 0x010713, 0.78).setOrigin(0);
    this.orbitGraphics = this.add.graphics();
    this.trailGraphics = this.add.graphics();

    ['body', 'corona', 'flare'].forEach((layer) => {
      const animation = `creator-sun-${layer}`;
      if (!this.anims.exists(animation)) {
        this.anims.create({
          key: animation,
          frames: this.anims.generateFrameNumbers(`l07-sun-${layer}`, { start: 0, end: 7 }),
          frameRate: 8,
          repeat: -1,
        });
      }
      const sun = this.add.sprite(SUN_CENTER.x, SUN_CENTER.y, `l07-sun-${layer}`, 0)
        .setScale(0.92)
        .play(animation);
      this.orbitLayer.add(sun);
    });

    this.planet = this.add.sprite(0, 0, 'l07-planets', 8)
      .setScale(1.05)
      .setDepth(7)
      .play('creator-planet');
    this.setupHeadline = this.add.text(640, 112, '', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5, 0);
    this.setupInstruction = this.add.text(640, 154, '', {
      color: '#b8dce7',
      fontFamily: 'monospace',
      fontSize: '15px',
      align: 'center',
    }).setOrigin(0.5, 0);
    this.selectionText = this.add.text(930, 365, '', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '24px',
      fontStyle: 'bold',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5);
    this.yearText = this.add.text(930, 355, '', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '32px',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5).setVisible(false);
    this.yearProgress = this.add.graphics();
    this.orbitLayer.add([
      shade,
      this.orbitGraphics,
      this.trailGraphics,
      this.planet,
      this.setupHeadline,
      this.setupInstruction,
      this.selectionText,
      this.yearProgress,
      this.yearText,
    ]);
  }

  private createHud(): void {
    this.add.rectangle(0, 0, 1_280, 88, 0x030914, 0.96).setOrigin(0).setDepth(30);
    this.add.text(30, 12, '3-2 · 新生世界', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
    }).setDepth(31);
    this.objectiveText = this.add.text(30, 49, '收集三种材料，铸造一颗新星球', {
      color: '#d3eaf2',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(31);
    this.attemptsText = this.add.text(970, 50, '', {
      color: '#86a8b4',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setDepth(31);
    addButton(this, 1_192, 41, '返回地图', () => this.scene.start('MenuScene'), 138, 44)
      .setDepth(32);
    this.statusText = this.add.text(640, 105, '', {
      color: '#cde8f2',
      fontFamily: 'monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 980 },
    }).setOrigin(0.5, 0).setDepth(31);
    this.promptText = this.add.text(640, 694, 'A / D 移动 · E 互动', {
      color: '#8fbac9',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(31);
  }

  private createPlayer(): void {
    this.astronaut = this.add.sprite(this.playerX, PLAYER_Y, 'astronaut-actions', 0)
      .setScale(1.45).setDepth(20).play('creator-idle');
    this.carriedSprite = this.add.sprite(this.playerX, PLAYER_Y - 48, 'l07-resource-canisters', 0)
      .setScale(0.42).setDepth(21).setVisible(false);
  }

  private createInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyE = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E);
  }

  private updatePlayer(delta: number): void {
    const left = this.cursors.left.isDown || this.keyA.isDown;
    const right = this.cursors.right.isDown || this.keyD.isDown;
    const direction = Number(right) - Number(left);
    const maxX = this.phase === 'exit' ? 1_250 : 1_050;
    this.playerX = Phaser.Math.Clamp(this.playerX + direction * 230 * delta, 28, maxX);
    this.astronaut.setX(this.playerX);
    this.carriedSprite.setPosition(this.playerX, PLAYER_Y - 50);
    if (direction !== 0) this.astronaut.setFlipX(direction < 0);
    const animation = direction === 0 ? 'creator-idle' : 'creator-walk';
    if (this.astronaut.anims.currentAnim?.key !== animation) this.astronaut.play(animation);
  }

  private tryWorkshopInteraction(): void {
    if (this.phase === 'exit') {
      if (Math.abs(this.playerX - GATE_X) < 80) this.completeLevel();
      return;
    }
    if (this.carriedResource && Math.abs(this.playerX - FORGE_X) < 100) {
      this.installCarriedResource();
      return;
    }
    for (const resource of RESOURCE_ORDER) {
      if (Math.abs(this.playerX - RESOURCE_INFO[resource].x) < 64) {
        this.collectResource(resource);
        return;
      }
    }
  }

  private collectResource(resource: ForgeResource): void {
    if (this.phase !== 'collect') return;
    if (this.forge.hasInstalled(resource) || this.carriedResource === resource) return;
    if (this.carriedResource) {
      this.setStatus('一次只能搬运一种材料，先送到铸造炉。', '#ffbd8c');
      return;
    }
    this.forge.collect(resource);
    this.carriedResource = resource;
    this.resourceViews.get(resource)?.setVisible(false);
    this.carriedSprite.setFrame(RESOURCE_INFO[resource].frame).setVisible(true);
    this.setStatus(`拿到${RESOURCE_INFO[resource].label}，送进中央铸造炉。`, '#ffe39a');
  }

  private installCarriedResource(): void {
    if (!this.carriedResource) return;
    const resource = this.carriedResource;
    if (!this.forge.install(resource)) return;
    this.carriedResource = null;
    this.carriedSprite.setVisible(false);
    const count = this.forge.installedCount();
    this.forgeSockets[count - 1]?.setFillStyle(RESOURCE_INFO[resource].color);
    this.forgeSprite.setFrame(Math.min(4, count));
    this.tweens.add({
      targets: this.forgeSprite,
      scaleX: 1.52,
      scaleY: 1.52,
      duration: 180,
      yoyo: true,
      ease: 'Back.Out',
    });
    if (this.forge.canForge()) {
      this.startForging();
    } else {
      this.setStatus(`${RESOURCE_INFO[resource].label}已融合 · ${count}/3`, '#8ff0b0');
    }
    this.refreshWorkshop();
  }

  private startForging(): void {
    this.phase = 'forge';
    this.objectiveText.setText('三种材料正在融合成一颗新星球');
    this.setStatus('岩石构成主体，水与大气改变它的表面环境。', '#9cefc0');
    this.forgeSprite.play('creator-forge');
    this.tweens.add({
      targets: this.forgeSprite,
      angle: 360,
      duration: 1_150,
      ease: 'Cubic.InOut',
    });
    this.time.delayedCall(1_250, () => {
      this.forged = true;
      this.forgeSprite.stop().setFrame(5).setAngle(0);
      this.enterOrbitSetup();
    });
  }

  private enterOrbitSetup(): void {
    this.phase = 'setup';
    this.setupStep = 'distance';
    this.workshopLayer.setVisible(false);
    this.orbitLayer.setVisible(true);
    this.astronaut.setVisible(false);
    this.carriedSprite.setVisible(false);
    this.yearText.setVisible(false);
    this.yearProgress.clear();
    this.attemptsText.setText(this.attempts ? `尝试 ${this.attempts}` : '');
    this.statusText.setText('');
    this.selectionText.setVisible(true);
    this.objectiveText.setText('亲手为新星球选择轨道距离和横向速度');
    this.refreshSetupStage();
  }

  private updateSetupInput(): void {
    const left = Phaser.Input.Keyboard.JustDown(this.cursors.left)
      || Phaser.Input.Keyboard.JustDown(this.keyA);
    const right = Phaser.Input.Keyboard.JustDown(this.cursors.right)
      || Phaser.Input.Keyboard.JustDown(this.keyD);
    if (left || right) {
      const direction = right ? 1 : -1;
      if (this.setupStep === 'distance') {
        const current = this.selectedDistance ?? 'middle';
        const index = DISTANCE_ORDER.indexOf(current);
        this.selectedDistance = DISTANCE_ORDER[
          (index + direction + DISTANCE_ORDER.length) % DISTANCE_ORDER.length
        ];
      } else if (this.setupStep === 'momentum') {
        const current = this.selectedMomentum ?? 'medium';
        const index = MOMENTUM_ORDER.indexOf(current);
        this.selectedMomentum = MOMENTUM_ORDER[
          (index + direction + MOMENTUM_ORDER.length) % MOMENTUM_ORDER.length
        ];
      } else {
        this.setupStep = 'distance';
      }
      this.refreshSetupStage();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      if (this.setupStep === 'distance') this.setupStep = 'momentum';
      else if (this.setupStep === 'momentum') this.setupStep = 'ready';
      else this.tryLaunch();
      this.refreshSetupStage();
    }
  }

  private refreshSetupStage(): void {
    if (!this.selectedDistance || !this.selectedMomentum) return;
    this.orbitGraphics.clear();
    DISTANCE_ORDER.forEach((distance) => {
      const radius = this.radiusForDistance(distance);
      const active = distance === this.selectedDistance;
      this.orbitGraphics.lineStyle(active ? 4 : 1, active ? 0x63d8ee : 0x315d6b, active ? 0.72 : 0.2)
        .strokeEllipse(SUN_CENTER.x, SUN_CENTER.y, radius * 2, radius * 1.08);
    });
    const radius = this.radiusForDistance(this.selectedDistance);
    this.planet.setPosition(SUN_CENTER.x + radius, SUN_CENTER.y).setVisible(true).setAlpha(1);
    this.trailGraphics.clear();

    if (this.setupStep === 'distance') {
      this.setupHeadline.setText('第一步 · 放置轨道');
      this.setupInstruction.setText('A / D 改变距离 · E 确认');
      this.selectionText
        .setText(`${DISTANCE_LABELS[this.selectedDistance]}\n↔`)
        .setColor('#8fe8ff');
      this.promptText.setText('改变距离时，留意太阳引力强弱');
    } else if (this.setupStep === 'momentum') {
      this.setupHeadline.setText('第二步 · 推动星球横向运动');
      this.setupInstruction.setText('A / D 改变速度 · E 确认');
      const arrows = this.selectedMomentum === 'weak' ? '→' : this.selectedMomentum === 'medium' ? '→→' : '→→→';
      this.selectionText
        .setText(`${MOMENTUM_LABELS[this.selectedMomentum]}\n${arrows}`)
        .setColor(this.selectedMomentum === 'strong' ? '#ffba6e' : '#8fe8ff');
      this.promptText.setText('速度太小会内坠，太大可能逃逸');
    } else {
      this.setupHeadline.setText('配置完成');
      this.setupInstruction.setText('E 发射验证 · A / D 返回调整');
      this.selectionText
        .setText(`${DISTANCE_LABELS[this.selectedDistance]}  +  ${MOMENTUM_LABELS[this.selectedMomentum]}`)
        .setColor('#ffe39a');
      this.promptText.setText('按 E，让轨迹给出答案');
    }
  }

  private tryLaunch(): void {
    if (!this.selectedDistance || !this.selectedMomentum) return;
    this.attempts += 1;
    this.attemptsText.setText(`尝试 ${this.attempts}`);
    this.lastResult = evaluatePlanetOrbit(this.selectedDistance, this.selectedMomentum);
    this.phase = 'flight';
    this.flightElapsed = 0;
    this.orbitAngle = 0;
    this.trailPoints = [];
    this.setupHeadline.setText(`${DISTANCE_LABELS[this.selectedDistance]} · ${MOMENTUM_LABELS[this.selectedMomentum]}`);
    this.setupInstruction.setText('观察新星球的真实轨迹');
    this.selectionText.setText('');
    this.promptText.setText('');
    this.objectiveText.setText('验证轨道：它会内坠、逃逸，还是稳定闭合？');
    this.trailGraphics.clear();
  }

  private updateFlight(delta: number): void {
    if (!this.lastResult) return;
    this.flightElapsed += delta;
    const progress = Phaser.Math.Clamp(this.flightElapsed / 3.4, 0, 1);
    const radius = this.radiusForDistance(this.lastResult.distance);
    const outcome = this.lastResult.outcome;
    let x = SUN_CENTER.x + radius;
    let y = SUN_CENTER.y;
    if (outcome === 'stable') {
      const angle = progress * Math.PI * 4;
      x = SUN_CENTER.x + Math.cos(angle) * radius;
      y = SUN_CENTER.y + Math.sin(angle) * radius * 0.54;
    } else if (outcome === 'fall') {
      const angle = progress * Math.PI * 2.5;
      const shrinking = radius * (1 - progress * 0.87);
      x = SUN_CENTER.x + Math.cos(angle) * shrinking;
      y = SUN_CENTER.y + Math.sin(angle) * shrinking * 0.54;
    } else if (outcome === 'escape') {
      x = SUN_CENTER.x + radius + progress * 560;
      y = SUN_CENTER.y - progress * 210;
    } else {
      const angle = progress * Math.PI * 3.2;
      const stretch = radius * (1 + Math.sin(progress * Math.PI) * 0.52);
      x = SUN_CENTER.x + Math.cos(angle) * stretch;
      y = SUN_CENTER.y + Math.sin(angle) * radius * 0.38;
    }
    this.planet.setPosition(x, y);
    this.trailPoints.push(new Phaser.Math.Vector2(x, y));
    this.drawTrail(outcome);
    if (progress >= 1) this.resolveFlight();
  }

  private drawTrail(outcome: PlanetOrbitOutcome): void {
    const color = outcome === 'stable' ? 0x66e69d : outcome === 'escape' ? 0xffc05d : 0xff766d;
    this.trailGraphics.clear().lineStyle(4, color, 0.82);
    if (this.trailPoints.length < 2) return;
    this.trailGraphics.beginPath();
    this.trailGraphics.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);
    this.trailPoints.slice(1).forEach((point) => this.trailGraphics.lineTo(point.x, point.y));
    this.trailGraphics.strokePath();
  }

  private resolveFlight(): void {
    if (!this.lastResult || this.phase !== 'flight') return;
    if (this.lastResult.outcome === 'stable') {
      this.phase = 'century';
      this.centuryElapsed = 0;
      this.years = 0;
      this.setupHeadline.setText('轨道闭合');
      this.setupInstruction.setText('让时间加速，验证它能否长期稳定运行');
      this.selectionText.setVisible(false);
      this.promptText.setText('时间正在加速 · 观察轨道是否持续闭合');
      this.objectiveText.setText('稳定不是停住，而是持续以匹配速度运动');
      this.yearText.setVisible(true);
      this.updateYearDisplay();
      return;
    }
    this.setupHeadline.setText(
      this.lastResult.outcome === 'escape'
        ? '速度过大：星球逃逸'
        : this.lastResult.outcome === 'fall'
          ? '速度过小：星球内坠'
          : '速度与距离不匹配',
    );
    this.setupInstruction.setText(this.lastResult.explanation);
    this.time.delayedCall(1_850, () => {
      this.phase = 'setup';
      this.setupStep = 'distance';
      this.planet.setVisible(true).setAlpha(1);
      this.refreshSetupStage();
    });
  }

  private updateStableOrbit(delta: number): void {
    if (!this.lastResult) return;
    this.orbitAngle += delta * 1.6;
    const radius = this.radiusForDistance(this.lastResult.distance);
    this.planet.setPosition(
      SUN_CENTER.x + Math.cos(this.orbitAngle) * radius,
      SUN_CENTER.y + Math.sin(this.orbitAngle) * radius * 0.54,
    );
  }

  private updateCentury(delta: number): void {
    this.centuryElapsed += delta;
    this.years = Math.min(100, Math.floor((this.centuryElapsed / 4.8) * 100));
    this.updateYearDisplay();
    if (this.years >= 100) this.openGate();
  }

  private updateYearDisplay(): void {
    this.yearText.setText(`${String(this.years).padStart(3, '0')} 年`);
    this.yearProgress.clear();
    this.yearProgress.lineStyle(12, 0x173849, 0.78).strokeCircle(930, 365, 104);
    this.yearProgress.lineStyle(12, this.years >= 100 ? 0x76eda4 : 0x63d8ee, 0.95);
    this.yearProgress.beginPath();
    this.yearProgress.arc(
      930,
      365,
      104,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * (this.years / 100),
    );
    this.yearProgress.strokePath();
  }

  private openGate(): void {
    if (this.gateOpen) return;
    this.gateOpen = true;
    this.phase = 'exit';
    this.orbitLayer.setVisible(false);
    this.workshopLayer.setVisible(true);
    this.gateLayer.setVisible(true);
    this.astronaut.setVisible(true);
    this.playerX = 910;
    this.astronaut.setX(this.playerX);
    this.gateGlow.setFillStyle(0x42e398, 0.16).setStrokeStyle(4, 0x74f0aa, 0.95);
    this.gateSprite.play('creator-gate-open');
    this.objectiveText.setText('100 年稳定验证完成 · 进入星门');
    this.setStatus('距离越远，引力越弱，需要匹配的圆轨道速度也越低。', '#8ff0b0');
    this.promptText.setText('向右进入已经开启的星门');
  }

  private updateWorkshopPrompt(): void {
    if (this.phase === 'exit') {
      this.promptText.setText('向右进入已经开启的星门');
      return;
    }
    let prompt = 'A / D 或方向键移动 · E 互动';
    if (this.carriedResource && Math.abs(this.playerX - FORGE_X) < 105) {
      prompt = `[E] 把${RESOURCE_INFO[this.carriedResource].label}送进铸造炉`;
    } else {
      for (const resource of RESOURCE_ORDER) {
        if (Math.abs(this.playerX - RESOURCE_INFO[resource].x) < 67
          && this.resourceViews.get(resource)?.visible) {
          prompt = `[E] 搬起${RESOURCE_INFO[resource].label}`;
        }
      }
    }
    this.promptText.setText(prompt);
  }

  private refreshWorkshop(): void {
    this.forgeSockets.forEach((socket, index) => {
      const resource = RESOURCE_ORDER[index];
      if (this.forge.hasInstalled(resource)) socket.setFillStyle(RESOURCE_INFO[resource].color);
    });
  }

  private radiusForDistance(distance: OrbitDistance): number {
    return distance === 'near' ? 190 : distance === 'middle' ? 270 : 350;
  }

  private completeLevel(): void {
    if (!this.gateOpen || this.phase === 'complete') return;
    this.phase = 'complete';
    const stars = this.attempts === 1 ? 3 : this.attempts <= 3 ? 2 : 1;
    new StarManager(new SaveManager(window.localStorage)).awardStars('3-2', stars);
    this.add.rectangle(640, 360, 1_280, 720, 0x010713, 0.84).setDepth(45);
    this.add.rectangle(640, 350, 810, 460, 0x061521, 0.99)
      .setStrokeStyle(4, 0x62d99a, 1).setDepth(50);
    this.add.text(640, 175, '新世界 · 稳定运行', {
      color: '#a7ffd0',
      fontFamily: 'monospace',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(51);
    for (let index = 0; index < 3; index += 1) {
      const badge = addStarBadge(this, 580 + index * 60, 235, 22, index < stars, 51)
        .setScale(0.15).setAlpha(0);
      this.tweens.add({
        targets: badge,
        scale: 1,
        alpha: 1,
        duration: 360,
        delay: index * 120,
        ease: 'Back.Out',
      });
    }
    this.add.text(640, 320, '我不是在面板上背答案，\n而是亲手放置距离、赋予速度，再从轨迹看见结果。', {
      color: '#d9eef4',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(640, 405, '距离越远，引力越弱，需要的圆轨道速度越低。', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '19px',
    }).setOrigin(0.5).setDepth(51);
    this.add.text(640, 448, `尝试 ${this.attempts} 次 · 稳定运行 100 年`, {
      color: '#9db9c4',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(51);
    addButton(this, 505, 525, '返回地图', () => {
      this.scene.start('MenuScene', { journeyCompleted: true });
    }, 230, 56).setDepth(52);
    addButton(this, 775, 525, '再造一个', () => this.scene.restart(), 230, 56).setDepth(52);
    this.publishDebug();
  }

  private setStatus(message: string, color = '#cde8f2'): void {
    this.statusText.setText(message).setColor(color);
  }

  private publishDebug(): void {
    if (typeof window === 'undefined') return;
    (window as typeof window & { __planetCreatorDebug?: PlanetCreatorDebug })
      .__planetCreatorDebug = {
        phase: this.phase,
        setupStep: this.setupStep,
        installedResources: this.forge.installedCount(),
        carriedResource: this.carriedResource,
        forged: this.forged,
        distance: this.selectedDistance,
        momentum: this.selectedMomentum,
        attempts: this.attempts,
        outcome: this.lastResult?.outcome ?? null,
        years: this.years,
        gateOpen: this.gateOpen,
      };
  }
}
