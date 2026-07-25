import * as Phaser from 'phaser';
import {
  RENDEZVOUS_TIMING,
  RendezvousMissionController,
  type RendezvousMissionSnapshot,
  type RendezvousPhase,
} from '../game/rendezvous/RendezvousMissionController';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const FLOOR_Y = 610;
const PLAYER_Y = FLOOR_Y - 32;
const PLAYER_SPEED = 220;
const OXYGEN_X = 205;
const TETHER_X = 365;
const SHIP_BASE = { x: 590, y: 552 };
const LAUNCH_CONSOLE_X = 760;
const DOOR_X = 1_175;
const ORBIT_CENTER = { x: 900, y: 270 };
const ORBIT_RADIUS = { x: 190, y: 88 };
const INTERCEPT = {
  x: ORBIT_CENTER.x + ORBIT_RADIUS.x,
  y: ORBIT_CENTER.y,
};

interface RescueDebugState {
  phase: RendezvousPhase;
  snapshot: RendezvousMissionSnapshot;
  playerX: number;
}

export class MoonRescueScene extends Phaser.Scene {
  private controller = new RendezvousMissionController();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.GameObjects.Sprite;
  private playerX = 92;
  private ship!: Phaser.GameObjects.Sprite;
  private targetCraft!: Phaser.GameObjects.Container;
  private targetCapsuleParts: Array<Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc> = [];
  private engineer!: Phaser.GameObjects.Sprite;
  private oxygenPickup!: Phaser.GameObjects.Container;
  private tetherPickup!: Phaser.GameObjects.Container;
  private consoleLamp!: Phaser.GameObjects.Rectangle;
  private doorPanel!: Phaser.GameObjects.Rectangle;
  private doorFault!: Phaser.GameObjects.Text;
  private orbitGraphics!: Phaser.GameObjects.Graphics;
  private flightTrail!: Phaser.GameObjects.Graphics;
  private timingGhost!: Phaser.GameObjects.Graphics;
  private tetherLine!: Phaser.GameObjects.Graphics;
  private objectiveText!: Phaser.GameObjects.Text;
  private inventoryText!: Phaser.GameObjects.Text;
  private timingText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private actionLabel!: Phaser.GameObjects.Text;
  private completionShown = false;

  constructor() {
    super({ key: 'MoonRescueScene' });
  }

  create(): void {
    this.controller = new RendezvousMissionController();
    this.playerX = 92;
    this.completionShown = false;

    this.createAnimations();
    this.createBackground();
    this.createOrbitStage();
    this.createMoonBase();
    this.createHud();
    this.bindInput();
    this.syncViews(this.controller.snapshot());
    this.setStatus('救援目标仍在绕行。先带上氧气包和拖缆卷筒，再装入救援船。', '#dcecff');
    this.publishDebugState();
  }

  update(_time: number, delta: number): void {
    const deltaSeconds = Math.min(delta, 40) / 1_000;
    const beforeAdvance = this.controller.snapshot().phase;
    const state = this.controller.advance(deltaSeconds);
    if (state.phase !== beforeAdvance) {
      this.handlePhaseTransition(beforeAdvance, state);
    }

    this.updatePlayer(deltaSeconds, state);
    this.updateTarget(state);
    this.updateShip(state);
    this.drawDynamicGuides(state);

    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.handleInteraction();
    }

    const current = this.controller.snapshot();
    this.syncViews(current);
    this.publishDebugState(current);
  }

  private createAnimations(): void {
    const clips = [
      { key: 'l05-player-idle', texture: 'astronaut-actions', start: 0, end: 3, rate: 6 },
      { key: 'l05-player-walk', texture: 'astronaut-actions', start: 4, end: 11, rate: 10 },
      { key: 'l05-ship-idle', texture: 'l05-rescue-ship', start: 0, end: 3, rate: 7 },
      { key: 'l05-ship-flight', texture: 'l05-rescue-ship', start: 4, end: 7, rate: 10 },
      { key: 'l05-ship-captured', texture: 'l05-rescue-ship', start: 8, end: 11, rate: 8 },
      { key: 'l05-ship-error', texture: 'l05-rescue-ship', start: 12, end: 15, rate: 9 },
      { key: 'l05-engineer-drift', texture: 'l05-stranded-astronaut', start: 0, end: 5, rate: 7 },
      { key: 'l05-engineer-distress', texture: 'l05-stranded-astronaut', start: 6, end: 9, rate: 7 },
      { key: 'l05-engineer-safe', texture: 'l05-stranded-astronaut', start: 10, end: 13, rate: 7 },
      { key: 'l05-capture-wave', texture: 'vfx-communication-wave', start: 0, end: 7, rate: 16 },
    ] as const;

    clips.forEach((clip) => {
      if (this.anims.exists(clip.key)) return;
      this.anims.create({
        key: clip.key,
        frames: this.anims.generateFrameNumbers(clip.texture, {
          start: clip.start,
          end: clip.end,
        }),
        frameRate: clip.rate,
        repeat: clip.key === 'l05-capture-wave' ? 0 : -1,
      });
    });
  }

  private createBackground(): void {
    ['far', 'earth', 'moon', 'near', 'fx-mask'].forEach((layer, index) => {
      const image = this.add.image(640, 360, `l05-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-20 + index)
        .setAlpha(layer === 'fx-mask' ? 0.54 : 1);
      if (layer === 'near' || layer === 'fx-mask') {
        this.tweens.add({
          targets: image,
          x: 640 + (layer === 'near' ? 4 : -4),
          duration: layer === 'near' ? 12_000 : 9_000,
          ease: 'Sine.InOut',
          yoyo: true,
          repeat: -1,
        });
      }
    });
    this.add.rectangle(0, 0, 1_280, 720, 0x04101e, 0.18)
      .setOrigin(0)
      .setDepth(-10);
  }

  private createOrbitStage(): void {
    this.orbitGraphics = this.add.graphics().setDepth(2);
    this.flightTrail = this.add.graphics().setDepth(5);
    this.timingGhost = this.add.graphics().setDepth(8);
    this.tetherLine = this.add.graphics().setDepth(10);

    this.orbitGraphics.lineStyle(3, 0x4e9bb8, 0.64);
    this.orbitGraphics.strokeEllipse(
      ORBIT_CENTER.x,
      ORBIT_CENTER.y,
      ORBIT_RADIUS.x * 2,
      ORBIT_RADIUS.y * 2,
    );
    for (let index = 0; index < 12; index += 1) {
      const angle = index * Math.PI / 6;
      const x = ORBIT_CENTER.x + Math.cos(angle) * ORBIT_RADIUS.x;
      const y = ORBIT_CENTER.y + Math.sin(angle) * ORBIT_RADIUS.y;
      this.orbitGraphics.fillStyle(index === 0 ? 0xffd970 : 0x73bdd2, index === 0 ? 1 : 0.65);
      this.orbitGraphics.fillRect(x - 3, y - 3, 6, 6);
    }
    this.orbitGraphics.lineStyle(3, 0xffd970, 0.95);
    this.orbitGraphics.strokeRect(INTERCEPT.x - 34, INTERCEPT.y - 34, 68, 68);

    const marker = this.add.image(INTERCEPT.x, INTERCEPT.y, 'l05-rendezvous-kit')
      .setCrop(0, 0, 82, 82)
      .setDisplaySize(76, 76)
      .setDepth(3)
      .setAlpha(0.86);
    this.tweens.add({
      targets: marker,
      alpha: 0.42,
      scale: 1.08,
      duration: 900,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });

    const capsuleBody = this.add.rectangle(0, 0, 70, 46, 0x183d58, 0.96)
      .setStrokeStyle(3, 0x83d8e8);
    const capsuleWindow = this.add.circle(18, -4, 12, 0x4aa6c3)
      .setStrokeStyle(2, 0xd9fbff);
    const capsuleAntenna = this.add.rectangle(-25, -29, 4, 18, 0xffd56b);
    const capsuleRing = this.add.circle(0, 0, 42, 0x000000, 0)
      .setStrokeStyle(2, 0xff7d70, 0.66);
    this.engineer = this.add.sprite(-8, 3, 'l05-stranded-astronaut', 6)
      .setScale(0.66)
      .play('l05-engineer-distress');
    this.targetCapsuleParts = [capsuleBody, capsuleWindow, capsuleAntenna, capsuleRing];
    this.targetCraft = this.add.container(0, 0, [
      capsuleRing,
      capsuleBody,
      capsuleWindow,
      capsuleAntenna,
      this.engineer,
    ]).setDepth(7);
  }

  private createMoonBase(): void {
    this.add.rectangle(0, FLOOR_Y, 1_280, 110, 0x08121e, 0.96)
      .setOrigin(0)
      .setDepth(11);
    this.add.rectangle(0, FLOOR_Y, 1_280, 7, 0x6b8fa0, 1)
      .setOrigin(0)
      .setDepth(12);
    for (let x = 0; x < 1_280; x += 64) {
      this.add.rectangle(x + 4, FLOOR_Y + 21, 54, 7, 0x1d3443, 1)
        .setOrigin(0)
        .setDepth(12);
    }

    this.oxygenPickup = this.createOxygenPickup(OXYGEN_X, 558);
    this.tetherPickup = this.createTetherPickup(TETHER_X, 558);
    this.ship = this.add.sprite(SHIP_BASE.x, SHIP_BASE.y, 'l05-rescue-ship', 0)
      .setDepth(15)
      .setScale(1.03)
      .play('l05-ship-idle');

    this.createLaunchConsole(LAUNCH_CONSOLE_X, 560);
    this.createDoor(DOOR_X, 548);

    this.player = this.add.sprite(this.playerX, PLAYER_Y, 'astronaut-actions', 0)
      .setDepth(18)
      .play('l05-player-idle');
  }

  private createOxygenPickup(x: number, y: number): Phaser.GameObjects.Container {
    const sprite = this.add.sprite(0, 0, 'l05-rescue-supplies', 0);
    const label = this.add.text(0, 39, '氧气包', {
      color: '#c9f7ff',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(x, y, [sprite, label]).setDepth(15);
  }

  private createTetherPickup(x: number, y: number): Phaser.GameObjects.Container {
    const sprite = this.add.sprite(0, 0, 'l05-rescue-supplies', 1);
    const label = this.add.text(0, 39, '拖缆卷筒', {
      color: '#ffe79d',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(x, y, [sprite, label]).setDepth(15);
  }

  private createLaunchConsole(x: number, y: number): Phaser.GameObjects.Container {
    const body = this.add.rectangle(0, 5, 72, 84, 0x132d42)
      .setStrokeStyle(3, 0x5689a2);
    const screen = this.add.rectangle(0, -10, 49, 27, 0x071722)
      .setStrokeStyle(2, 0x72d5e6);
    this.consoleLamp = this.add.rectangle(0, -10, 31, 9, 0xff7568);
    const lever = this.add.rectangle(23, -44, 6, 25, 0xe5c565).setAngle(18);
    const label = this.add.text(0, 55, '发射台', {
      color: '#bdd9e6',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(x, y, [body, screen, this.consoleLamp, lever, label]).setDepth(15);
  }

  private createDoor(x: number, y: number): Phaser.GameObjects.Container {
    const frame = this.add.rectangle(0, 0, 108, 134, 0x132f45)
      .setStrokeStyle(5, 0x6d94a8);
    this.doorPanel = this.add.rectangle(0, 8, 70, 104, 0x091724)
      .setStrokeStyle(3, 0xf17168);
    const seam = this.add.rectangle(0, 8, 4, 100, 0x8b3136);
    this.doorFault = this.add.text(0, -72, '舱门故障', {
      color: '#ff8a7f',
      fontFamily: 'monospace',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const sparks = this.add.text(34, -37, '✦', {
      color: '#ffd968',
      fontFamily: 'monospace',
      fontSize: '22px',
    }).setOrigin(0.5);
    this.tweens.add({
      targets: sparks,
      alpha: 0.2,
      scale: 1.35,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });
    return this.add.container(x, y, [frame, this.doorPanel, seam, this.doorFault, sparks])
      .setDepth(14);
  }

  private createHud(): void {
    this.add.rectangle(0, 0, 1_280, 88, 0x030a14, 0.96)
      .setOrigin(0)
      .setDepth(30);
    this.add.text(28, 14, 'L05 · 月球救援', {
      color: '#ffe29a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
    }).setDepth(31);
    this.objectiveText = this.add.text(28, 51, '', {
      color: '#cce5ef',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(31);
    this.inventoryText = this.add.text(650, 18, '', {
      color: '#8ce4ed',
      fontFamily: 'monospace',
      fontSize: '15px',
      align: 'right',
    }).setOrigin(1, 0).setDepth(31);
    this.timingText = this.add.text(925, 17, '', {
      color: '#ffe48d',
      fontFamily: 'monospace',
      fontSize: '15px',
      lineSpacing: 4,
    }).setOrigin(0.5, 0).setDepth(31);
    addButton(this, 1_197, 42, '返回地图', () => this.scene.start('MenuScene'), 132, 44)
      .setDepth(31);

    this.add.rectangle(0, 632, 1_280, 88, 0x030a14, 0.97)
      .setOrigin(0)
      .setDepth(30);
    this.statusText = this.add.text(26, 646, '', {
      color: '#e7f5fa',
      fontFamily: 'monospace',
      fontSize: '16px',
      lineSpacing: 5,
      wordWrap: { width: 790 },
    }).setDepth(31);
    this.promptText = this.add.text(865, 650, 'A/D 移动 · E 交互', {
      color: '#88bccc',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(0.5, 0).setDepth(31);
    const action = addButton(this, 1_090, 680, 'E 交互', () => this.handleInteraction(), 188, 52)
      .setDepth(31);
    this.actionLabel = action.getAt(1) as Phaser.GameObjects.Text;
  }

  private bindInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    this.cursors = keyboard.createCursorKeys();
    this.keyA = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyE = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
  }

  private updatePlayer(deltaSeconds: number, state: RendezvousMissionSnapshot): void {
    const canWalk = (
      state.phase === 'preparation'
      || state.phase === 'waiting'
      || state.phase === 'escort'
      || state.phase === 'exit'
    );
    if (!canWalk || !this.player.visible) return;

    const goLeft = this.cursors?.left.isDown || this.keyA?.isDown;
    const goRight = this.cursors?.right.isDown || this.keyD?.isDown;
    const direction = Number(Boolean(goRight)) - Number(Boolean(goLeft));
    this.playerX = Phaser.Math.Clamp(
      this.playerX + direction * PLAYER_SPEED * deltaSeconds,
      35,
      1_245,
    );
    this.player.setPosition(this.playerX, PLAYER_Y);
    this.player.setFlipX(direction < 0);
    const animation = direction === 0 ? 'l05-player-idle' : 'l05-player-walk';
    if (this.player.anims.currentAnim?.key !== animation) {
      this.player.play(animation);
    }

    if (state.phase === 'escort' || state.phase === 'exit') {
      const desiredX = Math.max(SHIP_BASE.x + 72, this.playerX - 56);
      this.targetCraft.x = Phaser.Math.Linear(this.targetCraft.x, desiredX, 0.1);
      this.targetCraft.y = PLAYER_Y;
      this.engineer.setFlipX(direction < 0);
      if (state.phase === 'exit' && this.playerX >= 1_205 && this.targetCraft.x >= 1_105) {
        const before = state.phase;
        const result = this.controller.completeExit();
        if (result.status === 'success') {
          this.handlePhaseTransition(before, result.state);
        }
      }
    }
  }

  private updateTarget(state: RendezvousMissionSnapshot): void {
    if (state.engineerRescued) {
      if (state.phase === 'return' || state.phase === 'flight' || state.phase === 'capture') {
        this.targetCraft.setVisible(false);
      }
      return;
    }

    const angle = state.targetProgress * Math.PI * 2;
    this.targetCraft
      .setVisible(true)
      .setPosition(
        ORBIT_CENTER.x + Math.cos(angle) * ORBIT_RADIUS.x,
        ORBIT_CENTER.y + Math.sin(angle) * ORBIT_RADIUS.y,
      );
    this.targetCraft.rotation = Math.atan2(
      Math.cos(angle) * ORBIT_RADIUS.y,
      -Math.sin(angle) * ORBIT_RADIUS.x,
    ) * 0.12;
  }

  private updateShip(state: RendezvousMissionSnapshot): void {
    if (state.phase === 'flight') {
      const point = this.flightPoint(state.flightProgress);
      this.ship.setPosition(point.x, point.y).setVisible(true).setAngle(-12);
      this.ensureShipAnimation('l05-ship-flight');
      return;
    }

    if (state.phase === 'capture') {
      this.ship.setPosition(INTERCEPT.x - 74, INTERCEPT.y + 8).setVisible(true).setAngle(0);
      this.ensureShipAnimation('l05-ship-captured');
      return;
    }

    if (state.phase === 'return') {
      const point = this.flightPoint(1 - state.returnProgress);
      this.ship.setPosition(point.x, point.y).setVisible(true).setAngle(168);
      this.ensureShipAnimation(
        state.lastOutcome === 'captured' ? 'l05-ship-captured' : 'l05-ship-error',
      );
      return;
    }

    this.ship.setPosition(SHIP_BASE.x, SHIP_BASE.y).setVisible(true).setAngle(0);
    this.ensureShipAnimation('l05-ship-idle');
  }

  private flightPoint(progress: number): Phaser.Math.Vector2 {
    const t = Phaser.Math.Clamp(progress, 0, 1);
    const inverse = 1 - t;
    const control = { x: 760, y: 292 };
    return new Phaser.Math.Vector2(
      inverse * inverse * SHIP_BASE.x
        + 2 * inverse * t * control.x
        + t * t * (INTERCEPT.x - 74),
      inverse * inverse * SHIP_BASE.y
        + 2 * inverse * t * control.y
        + t * t * (INTERCEPT.y + 8),
    );
  }

  private drawDynamicGuides(state: RendezvousMissionSnapshot): void {
    this.flightTrail.clear();
    if (state.phase === 'flight' || state.phase === 'capture' || state.phase === 'return') {
      const visibleProgress = state.phase === 'flight' ? state.flightProgress : 1;
      this.flightTrail.lineStyle(3, 0x67ddec, 0.82);
      this.flightTrail.beginPath();
      const start = this.flightPoint(0);
      this.flightTrail.moveTo(start.x, start.y);
      for (let step = 1; step <= 28; step += 1) {
        const progress = (step / 28) * visibleProgress;
        const point = this.flightPoint(progress);
        this.flightTrail.lineTo(point.x, point.y);
      }
      this.flightTrail.strokePath();
    }

    this.tetherLine.clear();
    if (state.phase === 'capture') {
      this.tetherLine.lineStyle(4, 0xffdc69, 1);
      this.tetherLine.lineBetween(
        this.ship.x + 42,
        this.ship.y,
        this.targetCraft.x - 32,
        this.targetCraft.y,
      );
    }
  }

  private handleInteraction(): void {
    const before = this.controller.snapshot();
    if (before.phase === 'preparation') {
      if (!before.oxygenCollected && this.near(OXYGEN_X)) {
        this.controller.collectSupply('oxygen');
        this.collectBurst(OXYGEN_X, 558, 0x8beaff);
        this.setStatus('氧气包已取得：获救工程师返航途中需要生命保障。', '#91efff');
      } else if (!before.tetherCollected && this.near(TETHER_X)) {
        this.controller.collectSupply('tether');
        this.collectBurst(TETHER_X, 558, 0xffdf75);
        this.setStatus('拖缆卷筒已取得：相遇后还必须主动捕获，擦肩而过不算救援。', '#ffe492');
      } else if (this.near(SHIP_BASE.x)) {
        const result = this.controller.loadShip();
        if (result.status === 'failure') {
          this.setStatus('救援船还缺物资：氧气包与拖缆卷筒都要带上。', '#ff9d90');
        } else {
          this.handlePhaseTransition(before.phase, result.state);
        }
      } else {
        this.setStatus('靠近氧气包、拖缆卷筒或救援船后按 E。', '#bdd8e4');
      }
      return;
    }

    if (before.phase === 'waiting') {
      if (!this.near(LAUNCH_CONSOLE_X)) {
        this.setStatus('走到发射台再按 E。目标不会停下等你。', '#ffcf84');
        return;
      }
      this.timingGhost.clear();
      const result = this.controller.launch();
      if (result.status === 'success') {
        this.handlePhaseTransition(before.phase, result.state);
      }
      return;
    }

    if (before.phase === 'capture') {
      const result = this.controller.fireTether();
      if (result.status === 'success') {
        this.showCaptureEffect();
        this.handlePhaseTransition(before.phase, result.state);
      }
      return;
    }

    if (before.phase === 'escort') {
      if (!this.near(DOOR_X, 115)) {
        this.setStatus('先带工程师走到右侧故障舱门，再请他开始维修。', '#ffcf84');
        return;
      }
      const result = this.controller.beginDoorRepair();
      if (result.status === 'success') {
        this.handlePhaseTransition(before.phase, result.state);
      }
      return;
    }

    if (before.phase === 'exit') {
      if (!this.near(DOOR_X, 150)) {
        this.setStatus('和工程师一起靠近右侧出口，再按 E 进入气闸。', '#ffcf84');
        return;
      }
      const result = this.controller.completeExit();
      if (result.status === 'success') {
        this.handlePhaseTransition(before.phase, result.state);
      }
      return;
    }

    if (before.phase === 'flight' || before.phase === 'return' || before.phase === 'repair') {
      this.setStatus('当前步骤正在进行，请观察画面中的运动与时间差。', '#a9cedd');
    }
  }

  private handlePhaseTransition(
    previous: RendezvousPhase,
    state: RendezvousMissionSnapshot,
  ): void {
    if (state.phase === 'waiting') {
      this.player.setVisible(true);
      this.playerX = LAUNCH_CONSOLE_X - 68;
      this.player.setPosition(this.playerX, PLAYER_Y);
      if (previous === 'preparation') {
        this.setStatus(
          `装船完成。飞船到交会点固定需要 ${RENDEZVOUS_TIMING.shipFlightSeconds.toFixed(1)} 秒；观察目标运动，自己决定何时发射。`,
          '#8fe9f3',
        );
      } else {
        this.showMissExplanation(state);
      }
    } else if (state.phase === 'flight') {
      this.player.setVisible(false);
      this.setStatus('已发射：救援船按固定航程飞行，目标仍在继续移动。', '#8ce8f2');
    } else if (state.phase === 'capture') {
      this.setStatus('已进入交会范围，导航自动完成小幅修正！现在按 E 发射拖缆。', '#ffe47e');
      const pulse = this.add.sprite(INTERCEPT.x, INTERCEPT.y, 'vfx-communication-wave', 0)
        .setScale(1.6)
        .setDepth(9)
        .play('l05-capture-wave');
      pulse.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => pulse.destroy());
    } else if (state.phase === 'return') {
      if (state.lastOutcome === 'captured') {
        this.setStatus('拖缆锁定，氧气供应接通。救援船正带工程师返回月面基地。', '#8ff0b2');
      } else {
        this.drawTimingMiss(state);
      }
    } else if (state.phase === 'escort') {
      this.player.setVisible(true);
      this.playerX = SHIP_BASE.x + 82;
      this.player.setPosition(this.playerX, PLAYER_Y);
      this.prepareEngineerForBase();
      this.setStatus('工程师已安全返航。带他走到故障舱门，他会完成专业维修。', '#95f0bd');
    } else if (state.phase === 'repair') {
      this.targetCraft.setPosition(DOOR_X - 83, PLAYER_Y).setVisible(true);
      this.engineer.play('l05-engineer-safe');
      this.setStatus('工程师正在修复舱门线路。救援不只要相遇，还要把人带回能发挥作用的地方。', '#ffe18b');
    } else if (state.phase === 'exit') {
      this.openDoor();
      this.setStatus('舱门修复完成。和工程师一起向右走进出口。', '#9affc1');
    } else if (state.phase === 'complete') {
      this.showCompletion(state.stars);
    }
  }

  private syncViews(state: RendezvousMissionSnapshot): void {
    this.oxygenPickup.setVisible(!state.oxygenCollected);
    this.tetherPickup.setVisible(!state.tetherCollected);
    const launchDifference = state.targetTimeToIntercept
      - RENDEZVOUS_TIMING.shipFlightSeconds;
    const inLaunchWindow = state.phase === 'waiting'
      && Math.abs(launchDifference) <= RENDEZVOUS_TIMING.interceptToleranceSeconds;
    this.consoleLamp.setFillStyle(
      inLaunchWindow ? 0x72f0aa
        : state.phase === 'waiting' ? 0xffd664
          : state.phase === 'capture' ? 0x72f0aa
            : 0x4d788c,
      1,
    );
    this.inventoryText.setText(
      `氧气 ${state.oxygenCollected ? '■' : '□'}　拖缆 ${state.tetherCollected ? '■' : '□'}\n发射次数 ${state.launchAttempts}`,
    );
    this.timingText
      .setText(this.timingReadout(state))
      .setColor(inLaunchWindow || state.phase === 'capture' ? '#8ff0b0' : '#ffe083');
    this.objectiveText.setText(this.objectiveLine(state));
    this.promptText.setText(this.promptLine(state));
    this.actionLabel.setText(this.actionLine(state));

    if (state.phase === 'repair') {
      this.doorFault.setText(`维修 ${Math.round(state.repairProgress * 100)}%`);
      this.doorFault.setColor('#ffe187');
    }
  }

  private objectiveLine(state: RendezvousMissionSnapshot): string {
    const supplies = state.shipLoaded ? '✓ 救援物资装船' : '□ 收集氧气与拖缆并装船';
    const rendezvous = state.engineerRescued ? '✓ 交会捕获' : '□ 等待窗口并交会捕获';
    const repair = state.doorRepaired ? '✓ 修复舱门' : '□ 带工程师修门';
    const exit = state.completed ? '✓ 共同撤离' : '□ 一起进入出口';
    return `${supplies}　${rendezvous}　${repair}　${exit}`;
  }

  private timingReadout(state: RendezvousMissionSnapshot): string {
    if (state.phase === 'waiting') {
      const difference = state.targetTimeToIntercept - RENDEZVOUS_TIMING.shipFlightSeconds;
      const readiness = Math.abs(difference) <= RENDEZVOUS_TIMING.interceptToleranceSeconds
        ? '【绿色窗口：现在按 E】'
        : difference > 0
          ? `再等约 ${(difference - RENDEZVOUS_TIMING.interceptToleranceSeconds).toFixed(1)}s`
          : '本圈窗口已过，等下一圈';
      return `飞船航程 ${RENDEZVOUS_TIMING.shipFlightSeconds.toFixed(1)}s\n目标到交会点 ${state.targetTimeToIntercept.toFixed(1)}s　${readiness}`;
    }
    if (state.phase === 'flight') {
      const remaining = RENDEZVOUS_TIMING.shipFlightSeconds
        * (1 - state.flightProgress);
      return `飞行剩余 ${remaining.toFixed(1)}s\n目标仍在移动`;
    }
    if (state.phase === 'capture') {
      return `进入交会范围 · 自动微调完成\n拖缆窗口 ${state.captureRemaining.toFixed(1)}s`;
    }
    if (state.timingDeltaSeconds !== null && state.lastOutcome !== 'captured') {
      const label = state.timingDeltaSeconds > 0 ? '飞船早到' : '目标先过';
      return `${label} ${Math.abs(state.timingDeltaSeconds).toFixed(1)}s\n观察残影间距`;
    }
    return `飞船航程 ${RENDEZVOUS_TIMING.shipFlightSeconds.toFixed(1)}s\n目标持续绕行`;
  }

  private promptLine(state: RendezvousMissionSnapshot): string {
    if (state.phase === 'waiting') {
      return `绿色发射区：目标倒计时 ${(
        RENDEZVOUS_TIMING.shipFlightSeconds + RENDEZVOUS_TIMING.interceptToleranceSeconds
      ).toFixed(1)}—${(
        RENDEZVOUS_TIMING.shipFlightSeconds - RENDEZVOUS_TIMING.interceptToleranceSeconds
      ).toFixed(1)} 秒`;
    }
    if (state.phase === 'capture') return '宽松拖缆窗口正在关闭';
    if (state.phase === 'flight' || state.phase === 'return') return '观察双方抵达顺序';
    if (state.phase === 'repair') return '工程师维修中';
    return 'A/D 或 ←/→ 移动 · E 交互';
  }

  private actionLine(state: RendezvousMissionSnapshot): string {
    if (state.phase === 'waiting') {
      const difference = state.targetTimeToIntercept - RENDEZVOUS_TIMING.shipFlightSeconds;
      return Math.abs(difference) <= RENDEZVOUS_TIMING.interceptToleranceSeconds
        ? 'E 现在发射！'
        : '等待绿色窗口';
    }
    if (state.phase === 'capture') return 'E 发射拖缆';
    if (state.phase === 'escort') return 'E 请工程师修门';
    if (state.phase === 'flight') return '飞行中';
    if (state.phase === 'return') return '返航中';
    if (state.phase === 'repair') return '维修中';
    if (state.phase === 'exit') return '一起进出口';
    return 'E 拾取 / 装船';
  }

  private drawTimingMiss(state: RendezvousMissionSnapshot): void {
    const targetX = this.targetCraft.x;
    const targetY = this.targetCraft.y;
    this.timingGhost.clear();
    this.timingGhost.lineStyle(3, 0xff746c, 0.95);
    this.timingGhost.lineBetween(INTERCEPT.x - 74, INTERCEPT.y + 8, targetX, targetY);
    this.timingGhost.fillStyle(0x6ee6f0, 0.48);
    this.timingGhost.fillCircle(INTERCEPT.x - 74, INTERCEPT.y + 8, 17);
    this.timingGhost.fillStyle(0xff756d, 0.48);
    this.timingGhost.fillCircle(targetX, targetY, 17);

    const seconds = Math.abs(state.timingDeltaSeconds ?? 0).toFixed(1);
    if (state.lastOutcome === 'early') {
      this.setStatus(`飞船早到 ${seconds} 秒：它越过交会点时，目标还没到。残影显示双方没有同时占据同一位置。`, '#ff9b8e');
    } else if (state.lastOutcome === 'late') {
      this.setStatus(`目标早到 ${seconds} 秒：救援船抵达时，它已经通过交会点。等待下一圈再试。`, '#ff9b8e');
    } else {
      this.setStatus('相遇了，但拖缆窗口内没有完成捕获。位置相同只是一瞬间，必须及时连接。', '#ffb184');
    }
  }

  private showMissExplanation(state: RendezvousMissionSnapshot): void {
    if (state.lastOutcome === 'early') {
      this.setStatus('已返航。上次飞船先到；这次再多等一会，让目标先建立领先量。', '#ffd18b');
    } else if (state.lastOutcome === 'late') {
      this.setStatus('已返航。上次目标先通过；等待它绕下一圈，在更早的时刻发射。', '#ffd18b');
    } else if (state.lastOutcome === 'capture-missed') {
      this.setStatus('已返航。上次时间正确但没抓住拖缆窗口；再次交会后立刻按 E。', '#ffd18b');
    }
  }

  private prepareEngineerForBase(): void {
    this.targetCapsuleParts.forEach((part) => part.setVisible(false));
    this.targetCraft
      .setVisible(true)
      .setPosition(SHIP_BASE.x + 28, PLAYER_Y)
      .setRotation(0);
    this.engineer.setPosition(0, 0).setScale(1).play('l05-engineer-safe');
  }

  private openDoor(): void {
    this.doorPanel.setFillStyle(0x174e45, 1).setStrokeStyle(3, 0x78f0b1);
    this.doorFault.setText('舱门已开启').setColor('#8affbd');
    this.tweens.add({
      targets: this.doorPanel,
      scaleX: 0.16,
      duration: 650,
      ease: 'Cubic.InOut',
    });
  }

  private showCaptureEffect(): void {
    this.tetherLine.clear();
    this.tetherLine.lineStyle(5, 0xffe27b, 1);
    this.tetherLine.lineBetween(
      this.ship.x + 42,
      this.ship.y,
      this.targetCraft.x - 28,
      this.targetCraft.y,
    );
    const ring = this.add.circle(this.targetCraft.x, this.targetCraft.y, 32, 0x000000, 0)
      .setStrokeStyle(5, 0x8affbd)
      .setDepth(19);
    this.tweens.add({
      targets: [ring, this.tetherLine],
      alpha: 0,
      duration: 700,
      ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
  }

  private collectBurst(x: number, y: number, color: number): void {
    const ring = this.add.circle(x, y, 20, 0x000000, 0)
      .setStrokeStyle(4, color)
      .setDepth(20);
    this.tweens.add({
      targets: ring,
      scale: 2.8,
      alpha: 0,
      duration: 430,
      ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
  }

  private showCompletion(stars: 1 | 2 | 3): void {
    if (this.completionShown) return;
    this.completionShown = true;
    new StarManager(new SaveManager(window.localStorage)).awardStars('2-3', stars);

    this.add.rectangle(640, 360, 1_280, 720, 0x010711, 0.76).setDepth(40);
    this.add.image(640, 352, 'ui-result-star-panel')
      .setDisplaySize(760, 440)
      .setDepth(41)
      .setAlpha(0.98);
    addCelebrationBurst(this, 640, 184, 44);
    this.add.text(640, 240, '月球救援完成', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '31px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 292, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, {
      color: '#ffd75f',
      fontFamily: 'monospace',
      fontSize: '42px',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 354, '我发现：追赶移动目标，瞄准它现在的位置并没有用。', {
      color: '#eefbff',
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(
      640,
      411,
      `救援船飞行需要 ${RENDEZVOUS_TIMING.shipFlightSeconds.toFixed(1)} 秒，目标在这段时间仍会前进。\n让“我的飞行时间”接近“目标到达交会点的时间”，就能进入交会修正范围。`,
      {
        color: '#afd9e8',
        fontFamily: 'monospace',
        fontSize: '17px',
        align: 'center',
        lineSpacing: 8,
      },
    ).setOrigin(0.5).setDepth(45);

    const next = getNextMapNodeDefinition('2-3');
    addButton(this, 435, 520, '再来一次', () => this.scene.restart(), 166, 48).setDepth(46);
    addButton(this, 640, 520, '返回地图', () => this.scene.start('MenuScene'), 166, 48).setDepth(46);
    addButton(this, 845, 520, '下一关', () => {
      if (next?.sceneKey) {
        this.scene.start(next.sceneKey, { levelId: next.id });
      } else {
        this.scene.start('MenuScene');
      }
    }, 166, 48).setDepth(46);
  }

  private ensureShipAnimation(key: string): void {
    if (this.ship.anims.currentAnim?.key !== key) {
      this.ship.play(key);
    }
  }

  private near(x: number, range = 76): boolean {
    return Math.abs(this.playerX - x) <= range;
  }

  private setStatus(message: string, color: string): void {
    this.statusText?.setText(message).setColor(color);
  }

  private publishDebugState(snapshot = this.controller.snapshot()): void {
    const buildMeta = import.meta as ImportMeta & { env?: { DEV?: boolean } };
    if (!buildMeta.env?.DEV) return;
    const debugGlobal = globalThis as typeof globalThis & {
      __moonRescueDebugState?: RescueDebugState;
    };
    debugGlobal.__moonRescueDebugState = {
      phase: snapshot.phase,
      snapshot,
      playerX: this.playerX,
    };
  }
}
