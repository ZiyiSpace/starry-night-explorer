import * as Phaser from 'phaser';
import {
  MASS_CORE_IDS,
  SystemBalanceController,
  type DriveStrength,
  type MassCoreId,
  type SystemFlightStatus,
} from '../game/system/SystemBalanceController';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const FLOOR_Y = 620;
const PLAYER_Y = 590;
const PLAYER_SPEED = 225;
const CORE_DOCK_X = 620;
const DRIVE_CONSOLE_X = 905;
const LAUNCH_X = 1_055;
const EXIT_X = 1_230;
const ORBIT_CENTER = { x: 640, y: 365 };
const ORBIT_RADIUS = { x: 360, y: 202 };

type ScenePhase = 'growth' | 'demonstration' | 'configure' | 'flight' | 'exit' | 'complete';

const CORE_POSITIONS: Record<MassCoreId, { x: number; color: number; label: string }> = {
  amber: { x: 145, color: 0xffc557, label: 'A' },
  cyan: { x: 285, color: 0x58ddff, label: 'B' },
  violet: { x: 425, color: 0xb98cff, label: 'C' },
};

const DRIVE_ORDER: DriveStrength[] = ['weak', 'matched', 'strong'];
const DRIVE_INFO: Record<DriveStrength, { label: string; speed: string; color: number }> = {
  weak: { label: '旧速度', speed: 'v', color: 0x5bc6ed },
  matched: { label: '双倍速度', speed: '2v', color: 0x76ed9d },
  strong: { label: '三倍速度', speed: '3v', color: 0xffaa61 },
};

interface FlightAnimation {
  kind: Exclude<SystemFlightStatus, 'original'> | 'demonstration';
  elapsed: number;
  angle: number;
  orbitAccumulator: number;
}

interface SystemDesignerDebugState {
  phase: ScenePhase;
  playerX: number;
  animation: FlightAnimation['kind'] | null;
  state: ReturnType<SystemBalanceController['snapshot']>;
}

export class SystemDesignerScene extends Phaser.Scene {
  private controller = new SystemBalanceController();
  private phase: ScenePhase = 'growth';
  private facilityLayer!: Phaser.GameObjects.Container;
  private orbitLayer!: Phaser.GameObjects.Container;
  private configurationLayer!: Phaser.GameObjects.Container;
  private exitLayer!: Phaser.GameObjects.Container;
  private player!: Phaser.GameObjects.Sprite;
  private carriedCore!: Phaser.GameObjects.Polygon;
  private playerX = 72;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyE?: Phaser.Input.Keyboard.Key;
  private coreViews = new Map<MassCoreId, Phaser.GameObjects.Container>();
  private socketLights: Phaser.GameObjects.Arc[] = [];
  private centralBody!: Phaser.GameObjects.Sprite;
  private centralGlow!: Phaser.GameObjects.Arc;
  private massLabel!: Phaser.GameObjects.Text;
  private speedScreen!: Phaser.GameObjects.Text;
  private driveLamp!: Phaser.GameObjects.Arc;
  private launchLamp!: Phaser.GameObjects.Arc;
  private exitDoor!: Phaser.GameObjects.Sprite;
  private bridgeSegments: Phaser.GameObjects.Rectangle[] = [];
  private satellite!: Phaser.GameObjects.Sprite;
  private orbitGraphics!: Phaser.GameObjects.Graphics;
  private trailGraphics!: Phaser.GameObjects.Graphics;
  private orbitHeadline!: Phaser.GameObjects.Text;
  private orbitDetail!: Phaser.GameObjects.Text;
  private objectiveText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private interactionText!: Phaser.GameObjects.Text;
  private flight: FlightAnimation | null = null;
  private trailPoints: Phaser.Math.Vector2[] = [];
  private completionShown = false;

  constructor() {
    super({ key: 'SystemDesignerScene' });
  }

  create(): void {
    this.controller = new SystemBalanceController();
    this.phase = 'growth';
    this.playerX = 72;
    this.coreViews.clear();
    this.socketLights = [];
    this.bridgeSegments = [];
    this.flight = null;
    this.trailPoints = [];
    this.completionShown = false;

    this.createAnimations();
    this.createBackdrop();
    this.facilityLayer = this.add.container(0, 0);
    this.orbitLayer = this.add.container(0, 0).setVisible(false);
    this.configurationLayer = this.add.container(0, 0).setVisible(false);
    this.exitLayer = this.add.container(0, 0).setVisible(false);
    this.createFacility();
    this.createOrbitStage();
    this.createHud();
    this.createPlayer();
    this.bindInput();
    this.syncFacility();
    this.setStatus('把三枚质量芯块逐个送入中央核心。');
    this.publishDebugState();
  }

  update(_time: number, delta: number): void {
    if (this.completionShown) return;
    const dt = Math.min(delta, 34) / 1_000;
    if (this.phase === 'growth' || this.phase === 'configure' || this.phase === 'exit') {
      this.updatePlayer(dt);
      this.updateInteractionHint();
      if (this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE)) this.tryInteract();
      if (this.phase === 'exit' && this.playerX >= EXIT_X - 15) this.completeLevel();
    } else if (this.phase === 'demonstration' || this.phase === 'flight') {
      this.updateFlight(dt);
    }
    this.publishDebugState();
  }

  private createAnimations(): void {
    const animations = [
      { key: 'system-astronaut-idle', texture: 'astronaut-actions', start: 0, end: 3, rate: 6 },
      { key: 'system-astronaut-walk', texture: 'astronaut-actions', start: 4, end: 11, rate: 10 },
      { key: 'system-satellite-idle', texture: 'l06-satellites', start: 0, end: 3, rate: 8 },
      { key: 'system-vfx-inward', texture: 'l06-outcome-vfx', start: 0, end: 5, rate: 13 },
      { key: 'system-vfx-escape', texture: 'l06-outcome-vfx', start: 6, end: 11, rate: 13 },
      { key: 'system-vfx-stable', texture: 'l06-outcome-vfx', start: 12, end: 17, rate: 13 },
      { key: 'system-exit-open', texture: 'l02-exit-door', start: 0, end: 8, rate: 12 },
    ];
    animations.forEach(({ key, texture, start, end, rate }) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: rate,
        repeat: key.includes('idle') ? -1 : 0,
      });
    });
  }

  private createBackdrop(): void {
    ['far', 'mid', 'near', 'fx-mask'].forEach((layer, index) => {
      const image = this.add.image(640, 360, `l06-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-30 + index)
        .setAlpha(layer === 'fx-mask' ? 0.45 : 1);
      if (layer !== 'far') {
        this.tweens.add({
          targets: image,
          x: image.x + (index % 2 ? -5 : 5),
          y: image.y + (index % 2 ? 2 : -2),
          duration: 11_000 + index * 1_000,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut',
        });
      }
    });
    this.add.rectangle(0, 0, 1_280, 720, 0x020812, 0.18).setOrigin(0).setDepth(-10);
  }

  private createFacility(): void {
    const roomShade = this.add.rectangle(0, 95, 1_280, 525, 0x03101d, 0.35).setOrigin(0);
    const floor = this.add.rectangle(0, FLOOR_Y, 1_090, 100, 0x091724).setOrigin(0);
    const floorEdge = this.add.rectangle(0, FLOOR_Y, 1_090, 7, 0x4a8299).setOrigin(0);
    this.facilityLayer.add([roomShade, floor, floorEdge]);

    const chamberBack = this.add.circle(CORE_DOCK_X, 340, 176, 0x061625, 0.9)
      .setStrokeStyle(5, 0x345f72, 0.95);
    const innerRing = this.add.circle(CORE_DOCK_X, 340, 125, 0x071321, 1)
      .setStrokeStyle(4, 0x5d8b9d, 0.68);
    this.centralGlow = this.add.circle(CORE_DOCK_X, 340, 86, 0x51cfff, 0.12)
      .setStrokeStyle(3, 0x62d9ff, 0.42);
    this.centralBody = this.add.sprite(CORE_DOCK_X, 340, 'l06-central-core-growth', 0)
      .setScale(0.95);
    this.massLabel = this.add.text(CORE_DOCK_X, 190, 'M', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '31px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const chamberLabel = this.add.text(CORE_DOCK_X, 500, '引力核心', {
      color: '#b7d8e4',
      fontFamily: 'monospace',
      fontSize: '15px',
      letterSpacing: 3,
    }).setOrigin(0.5);
    this.facilityLayer.add([
      chamberBack,
      innerRing,
      this.centralGlow,
      this.centralBody,
      this.massLabel,
      chamberLabel,
    ]);

    for (let index = 0; index < 3; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / 3;
      const socket = this.add.circle(
        CORE_DOCK_X + Math.cos(angle) * 112,
        340 + Math.sin(angle) * 112,
        11,
        0x132d3e,
      ).setStrokeStyle(2, 0x6b8895, 0.85);
      this.socketLights.push(socket);
      this.facilityLayer.add(socket);
    }

    MASS_CORE_IDS.forEach((coreId) => {
      const definition = CORE_POSITIONS[coreId];
      const pedestal = this.add.rectangle(0, 14, 86, 42, 0x10283a, 1)
        .setStrokeStyle(3, 0x446d80);
      const gem = this.add.polygon(
        0,
        -22,
        [0, -17, 16, -6, 12, 14, -12, 14, -16, -6],
        definition.color,
        1,
      ).setStrokeStyle(2, 0xf2fbff, 0.8);
      const label = this.add.text(0, 48, `芯块 ${definition.label}`, {
        color: '#b9d9e5',
        fontFamily: 'monospace',
        fontSize: '13px',
      }).setOrigin(0.5);
      const root = this.add.container(definition.x, 560, [pedestal, gem, label]);
      root.setSize(100, 100).setInteractive({ useHandCursor: true });
      root.on('pointerdown', () => this.collectCore(coreId));
      this.tweens.add({
        targets: gem,
        y: -27,
        duration: 850 + definition.x,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
      this.coreViews.set(coreId, root);
      this.facilityLayer.add(root);
    });

    const dockHalo = this.add.circle(CORE_DOCK_X, 560, 45, 0xe7b94a, 0.08)
      .setStrokeStyle(3, 0xe7c25d, 0.8);
    const dockIcon = this.add.image(CORE_DOCK_X, 557, 'l06-experiment-instruments').setScale(0.42);
    const dockText = this.add.text(CORE_DOCK_X, 607, '装入核心', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '13px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.facilityLayer.add([dockHalo, dockIcon, dockText]);

    this.createConfigurationStation();
    this.createBridgeAndExit();
  }

  private createConfigurationStation(): void {
    const cable = this.add.rectangle(760, 586, 245, 5, 0x28556a).setOrigin(0, 0.5);
    const body = this.add.rectangle(0, 0, 150, 116, 0x0d2838, 1)
      .setStrokeStyle(4, 0x4d8298, 1);
    const screen = this.add.rectangle(0, -14, 112, 53, 0x03101b, 1)
      .setStrokeStyle(2, 0x4bb9d9, 0.8);
    this.speedScreen = this.add.text(0, -14, 'v', {
      color: '#67d9f3',
      fontFamily: 'monospace',
      fontSize: '26px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.driveLamp = this.add.circle(56, -45, 7, 0x3d6676);
    const label = this.add.text(0, 56, '切向推进器', {
      color: '#c8e5ed',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const root = this.add.container(DRIVE_CONSOLE_X, 552, [
      cable,
      body,
      screen,
      this.speedScreen,
      this.driveLamp,
      label,
    ]).setSize(170, 140).setInteractive({ useHandCursor: true });
    root.on('pointerdown', () => this.cycleDrive());

    const launchBody = this.add.rectangle(0, 0, 96, 116, 0x142d39, 1)
      .setStrokeStyle(4, 0xe4b953, 0.9);
    const launchRing = this.add.circle(0, -14, 27, 0x07141c)
      .setStrokeStyle(3, 0xffd364, 1);
    const lever = this.add.rectangle(0, -21, 12, 50, 0xe7ad45)
      .setStrokeStyle(2, 0xffe29a).setAngle(-25);
    this.launchLamp = this.add.circle(34, -46, 7, 0x5c3e28);
    const launchLabel = this.add.text(0, 56, '点火', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const launchRoot = this.add.container(LAUNCH_X, 552, [
      launchBody,
      launchRing,
      lever,
      this.launchLamp,
      launchLabel,
    ]).setSize(115, 140).setInteractive({ useHandCursor: true });
    launchRoot.on('pointerdown', () => this.launchConfiguredSatellite());
    this.configurationLayer.add([root, launchRoot]);
  }

  private createBridgeAndExit(): void {
    [1_100, 1_145, 1_190].forEach((x, index) => {
      const segment = this.add.rectangle(x, FLOOR_Y + [16, -10, 13][index], 42, 16, 0x263d4c)
        .setStrokeStyle(2, 0x658295, 0.8)
        .setAngle(index === 1 ? -8 : 8);
      this.bridgeSegments.push(segment);
      this.exitLayer.add(segment);
    });
    this.exitDoor = this.add.sprite(1_238, 548, 'l02-exit-door', 0).setScale(0.72);
    const exitLabel = this.add.text(1_240, 482, '出口', {
      color: '#e8b4ad',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(0.5);
    this.exitLayer.add([this.exitDoor, exitLabel]);
  }

  private createOrbitStage(): void {
    const shade = this.add.rectangle(0, 88, 1_280, 632, 0x010713, 0.74).setOrigin(0);
    this.orbitGraphics = this.add.graphics();
    this.trailGraphics = this.add.graphics();
    const coreGlow = this.add.circle(ORBIT_CENTER.x, ORBIT_CENTER.y, 118, 0x53cbff, 0.11)
      .setStrokeStyle(3, 0x58d5ff, 0.42);
    const core = this.add.sprite(ORBIT_CENTER.x, ORBIT_CENTER.y, 'l06-central-core-growth', 3)
      .setScale(1.35);
    this.satellite = this.add.sprite(
      ORBIT_CENTER.x + ORBIT_RADIUS.x,
      ORBIT_CENTER.y,
      'l06-satellites',
      0,
    ).setScale(1.55).play('system-satellite-idle');
    this.orbitHeadline = this.add.text(640, 116, '', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5, 0);
    this.orbitDetail = this.add.text(640, 652, '', {
      color: '#b7dbe8',
      fontFamily: 'monospace',
      fontSize: '17px',
      align: 'center',
      wordWrap: { width: 1_000 },
    }).setOrigin(0.5);
    this.orbitLayer.add([
      shade,
      this.orbitGraphics,
      this.trailGraphics,
      coreGlow,
      core,
      this.satellite,
      this.orbitHeadline,
      this.orbitDetail,
    ]);
  }

  private createHud(): void {
    this.add.rectangle(0, 0, 1_280, 88, 0x030914, 0.96).setOrigin(0).setDepth(30);
    this.add.text(30, 12, '3-1 · 失衡的轨道桥', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
    }).setDepth(31);
    this.objectiveText = this.add.text(30, 49, '让中央核心从 M 增长到 4M', {
      color: '#d3eaf2',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(31);
    addButton(this, 1_192, 41, '返回地图', () => this.scene.start('MenuScene'), 138, 44)
      .setDepth(32);
    this.statusText = this.add.text(640, 104, '', {
      color: '#cde8f2',
      fontFamily: 'monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 980 },
    }).setOrigin(0.5, 0).setDepth(31);
    this.interactionText = this.add.text(640, 694, 'A / D 移动 · E 互动', {
      color: '#8fbac9',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(31);
  }

  private createPlayer(): void {
    this.player = this.add.sprite(this.playerX, PLAYER_Y, 'astronaut-actions', 0)
      .setScale(1.5).setDepth(20).play('system-astronaut-idle');
    this.carriedCore = this.add.polygon(
      this.playerX,
      PLAYER_Y - 48,
      [0, -10, 9, -3, 7, 9, -7, 9, -9, -3],
      0xffffff,
    ).setStrokeStyle(2, 0xffffff, 0.9).setDepth(21).setVisible(false);
  }

  private bindInput(): void {
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyE = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
  }

  private updatePlayer(dt: number): void {
    const left = Boolean(this.cursors?.left.isDown || this.keyA?.isDown);
    const right = Boolean(this.cursors?.right.isDown || this.keyD?.isDown);
    const direction = Number(right) - Number(left);
    const maxX = this.phase === 'exit' ? 1_255 : this.phase === 'configure' ? 1_090 : 1_050;
    this.playerX = Phaser.Math.Clamp(this.playerX + direction * PLAYER_SPEED * dt, 28, maxX);
    this.player.setPosition(this.playerX, PLAYER_Y);
    if (direction !== 0) this.player.setFlipX(direction < 0);
    const animation = direction === 0 ? 'system-astronaut-idle' : 'system-astronaut-walk';
    if (this.player.anims.currentAnim?.key !== animation) this.player.play(animation);
    const carried = this.controller.snapshot().carriedCoreId;
    this.carriedCore.setVisible(carried !== null).setPosition(this.playerX, PLAYER_Y - 48);
    if (carried) this.carriedCore.setFillStyle(CORE_POSITIONS[carried].color);
  }

  private tryInteract(): void {
    const carried = this.controller.snapshot().carriedCoreId;
    if (this.phase === 'growth') {
      if (carried && this.isNear(CORE_DOCK_X, 72)) {
        this.installCore();
        return;
      }
      for (const coreId of MASS_CORE_IDS) {
        if (this.isNear(CORE_POSITIONS[coreId].x, 55)) {
          this.collectCore(coreId);
          return;
        }
      }
    }
    if (this.phase === 'configure') {
      if (this.isNear(DRIVE_CONSOLE_X, 85)) {
        this.cycleDrive();
        return;
      }
      if (this.isNear(LAUNCH_X, 65)) {
        this.launchConfiguredSatellite();
        return;
      }
    }
    if (this.phase === 'exit' && this.isNear(EXIT_X, 55)) this.completeLevel();
  }

  private collectCore(coreId: MassCoreId): void {
    if (this.phase !== 'growth') return;
    const result = this.controller.collectCore(coreId);
    if (result.status === 'failure') {
      this.setStatus(
        result.reason === 'already_carrying_core'
          ? '一次只能搬一枚芯块，先送到中央核心。'
          : '这枚芯块已经装好了。',
        '#ffbd8c',
      );
      return;
    }
    this.coreViews.get(coreId)?.setVisible(false);
    this.setStatus(`拿到芯块 ${CORE_POSITIONS[coreId].label}，把它送进中央核心。`, '#ffe39a');
    this.syncFacility();
  }

  private installCore(): void {
    const result = this.controller.installCarriedCore();
    if (result.status === 'failure') return;
    const count = result.state.installedCoreIds.length;
    const installedId = result.state.installedCoreIds[count - 1];
    this.socketLights[count - 1]?.setFillStyle(CORE_POSITIONS[installedId].color);
    this.tweens.add({
      targets: [this.centralBody, this.centralGlow],
      scaleX: '+=0.09',
      scaleY: '+=0.09',
      duration: 180,
      yoyo: true,
      ease: 'Back.Out',
    });
    this.syncFacility();
    if (result.event === 'mass_upgrade_completed') {
      this.objectiveText.setText('观察：原来的速度 v 还能维持同一轨道吗？');
      this.setStatus('核心变成 4M。旧卫星仍以 v 前进——轨迹会发生什么？', '#ffce79');
      this.time.delayedCall(650, () => this.startDemonstration());
    } else {
      this.setStatus(`核心增长为 ${result.state.massMultiplier}M。继续装入芯块。`, '#8fe9b2');
    }
  }

  private startDemonstration(): void {
    this.phase = 'demonstration';
    this.showOrbitStage();
    this.orbitHeadline.setText('4M 核心 · 旧速度 v');
    this.orbitDetail.setText('先观察，不需要操作');
    this.startFlight('demonstration');
  }

  private enterConfiguration(): void {
    this.phase = 'configure';
    this.facilityLayer.setVisible(true);
    this.configurationLayer.setVisible(true);
    this.orbitLayer.setVisible(false);
    this.player.setVisible(true);
    this.carriedCore.setVisible(false);
    this.playerX = 760;
    this.player.setX(this.playerX);
    this.objectiveText.setText('为 4M 核心重新选择切向速度');
    this.setStatus('旧速度 v 被更强引力拉向内部。到推进器处按 E 切换速度，再点火验证。', '#ffe08b');
    this.syncFacility();
  }

  private cycleDrive(): void {
    if (this.phase !== 'configure') return;
    const selected = this.controller.snapshot().selectedDrive;
    const next = DRIVE_ORDER[(selected ? DRIVE_ORDER.indexOf(selected) + 1 : 0) % DRIVE_ORDER.length];
    this.controller.selectDrive(next);
    const info = DRIVE_INFO[next];
    this.speedScreen.setText(info.speed).setColor(`#${info.color.toString(16).padStart(6, '0')}`);
    this.driveLamp.setFillStyle(info.color);
    this.setStatus(`${info.label} ${info.speed} 已装入。现在去点火，看轨迹是否闭合。`, '#9be6fa');
  }

  private launchConfiguredSatellite(): void {
    if (this.phase !== 'configure') return;
    const result = this.controller.launch();
    if (result.status === 'failure') {
      this.setStatus('先在推进器上按 E 选择一个速度。', '#ffb589');
      return;
    }
    this.phase = 'flight';
    this.launchLamp.setFillStyle(0xffd65f);
    this.showOrbitStage();
    const drive = result.state.selectedDrive!;
    this.orbitHeadline.setText(`4M 核心 · 切向速度 ${DRIVE_INFO[drive].speed}`);
    if (result.state.flightStatus === 'stable') {
      this.orbitDetail.setText('轨道闭合。每完整绕行一圈，锁平一段断桥。');
    } else {
      this.orbitDetail.setText('观察轨迹，然后返回设施调整速度。');
    }
    this.startFlight(result.state.flightStatus as Exclude<SystemFlightStatus, 'original'>);
  }

  private showOrbitStage(): void {
    this.facilityLayer.setVisible(false);
    this.configurationLayer.setVisible(false);
    this.orbitLayer.setVisible(true);
    this.player.setVisible(false);
    this.carriedCore.setVisible(false);
    this.statusText.setText('');
    this.interactionText.setText('');
    this.orbitGraphics.clear();
    this.orbitGraphics.lineStyle(2, 0x4f97b5, 0.35)
      .strokeEllipse(ORBIT_CENTER.x, ORBIT_CENTER.y, ORBIT_RADIUS.x * 2, ORBIT_RADIUS.y * 2);
  }

  private startFlight(kind: FlightAnimation['kind']): void {
    this.flight = { kind, elapsed: 0, angle: 0, orbitAccumulator: 0 };
    this.trailPoints = [];
    this.trailGraphics.clear();
    this.satellite
      .setPosition(ORBIT_CENTER.x + ORBIT_RADIUS.x, ORBIT_CENTER.y)
      .setVisible(true)
      .setAlpha(1)
      .setScale(1.55);
  }

  private updateFlight(dt: number): void {
    if (!this.flight) return;
    this.flight.elapsed += dt;
    if (this.flight.kind === 'stable') {
      const step = dt * 3.55;
      this.flight.angle += step;
      this.flight.orbitAccumulator += step;
      this.placeSatellite(this.flight.angle, 1);
      this.pushTrail(0x69efa6);
      while (this.flight.orbitAccumulator >= Math.PI * 2) {
        this.flight.orbitAccumulator -= Math.PI * 2;
        const result = this.controller.recordStableOrbit();
        if (result.status === 'success') this.animateOrbitLock(result.state.bridgeLocks);
        if (!this.flight) break;
      }
      return;
    }

    const escaping = this.flight.kind === 'escape';
    const duration = escaping ? 2.45 : 2.1;
    const progress = Phaser.Math.Clamp(this.flight.elapsed / duration, 0, 1);
    this.flight.angle = progress * (escaping ? 1.25 : 4.2);
    const radiusScale = escaping ? 1 + progress * 1.65 : 1 - progress * 0.68;
    this.placeSatellite(this.flight.angle, radiusScale);
    this.satellite.setAlpha(escaping ? 1 - Math.max(0, progress - 0.76) / 0.24 : 1);
    this.pushTrail(escaping ? 0xffb75f : 0xff735f);
    if (progress >= 1) this.finishNonStableFlight();
  }

  private finishNonStableFlight(): void {
    const kind = this.flight?.kind;
    const effectKey = kind === 'escape' ? 'system-vfx-escape' : 'system-vfx-inward';
    const effect = this.add.sprite(this.satellite.x, this.satellite.y, 'l06-outcome-vfx', 0)
      .setScale(1.35).setDepth(18).play(effectKey);
    effect.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => effect.destroy());
    this.flight = null;
    if (kind === 'demonstration') {
      this.orbitHeadline.setText('结论：原速度 v 不够');
      this.orbitDetail.setText('中心质量变成 4 倍后，引力更强，原轨道向内弯。');
    } else if (kind === 'escape') {
      this.orbitHeadline.setText('速度过大：轨迹打开');
      this.orbitDetail.setText('3v 已超过这个系统的逃逸速度，卫星离开了核心。');
    } else {
      this.orbitHeadline.setText('速度过小：轨迹内坠');
      this.orbitDetail.setText('v 仍只适合原来的 M 核心，无法支撑 4M 核心的同半径轨道。');
    }
    this.time.delayedCall(1_500, () => this.enterConfiguration());
  }

  private placeSatellite(angle: number, radiusScale: number): void {
    this.satellite.setPosition(
      ORBIT_CENTER.x + Math.cos(angle) * ORBIT_RADIUS.x * radiusScale,
      ORBIT_CENTER.y + Math.sin(angle) * ORBIT_RADIUS.y * radiusScale,
    );
    this.satellite.setRotation(angle + Math.PI / 2);
  }

  private pushTrail(color: number): void {
    this.trailPoints.push(new Phaser.Math.Vector2(this.satellite.x, this.satellite.y));
    if (this.trailPoints.length > 200) this.trailPoints.shift();
    this.trailGraphics.clear().lineStyle(4, color, 0.76);
    if (this.trailPoints.length < 2) return;
    this.trailGraphics.beginPath();
    this.trailGraphics.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);
    this.trailPoints.slice(1).forEach((point) => this.trailGraphics.lineTo(point.x, point.y));
    this.trailGraphics.strokePath();
  }

  private animateOrbitLock(lockCount: number): void {
    this.orbitDetail.setText(`稳定绕行 ${lockCount}/3 圈 · 断桥正在同步锁平`);
    const pulse = this.add.sprite(640, 568, 'l06-outcome-vfx', 12)
      .setScale(1.25).setDepth(18).play('system-vfx-stable');
    pulse.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => pulse.destroy());
    if (lockCount < 3) return;
    this.flight = null;
    this.orbitHeadline.setText('轨道稳定');
    this.orbitDetail.setText('4M 与 2v 在同一半径重新平衡。断桥已全部锁平。');
    this.time.delayedCall(1_400, () => this.enterExitPhase());
  }

  private enterExitPhase(): void {
    this.phase = 'exit';
    this.facilityLayer.setVisible(true);
    this.configurationLayer.setVisible(false);
    this.exitLayer.setVisible(true);
    this.orbitLayer.setVisible(false);
    this.player.setVisible(true);
    this.playerX = 900;
    this.player.setX(this.playerX);
    this.bridgeSegments.forEach((segment, index) => {
      segment.setStrokeStyle(2, 0x7bf0a2, 1);
      this.tweens.add({
        targets: segment,
        y: FLOOR_Y,
        angle: 0,
        duration: 380,
        delay: index * 130,
        ease: 'Back.Out',
      });
    });
    this.exitDoor.play('system-exit-open');
    this.objectiveText.setText('穿过锁平的轨道桥，进入出口');
    this.setStatus('不是“引力越强越稳定”：质量改变后，速度也必须重新匹配。', '#8ff0b0');
  }

  private updateInteractionHint(): void {
    let hint = 'A / D 或方向键移动 · E 互动';
    const state = this.controller.snapshot();
    if (this.phase === 'growth') {
      if (state.carriedCoreId && this.isNear(CORE_DOCK_X, 75)) {
        hint = '[E] 把芯块装入中央核心';
      } else {
        for (const coreId of MASS_CORE_IDS) {
          if (this.isNear(CORE_POSITIONS[coreId].x, 58) && this.coreViews.get(coreId)?.visible) {
            hint = `[E] 搬起芯块 ${CORE_POSITIONS[coreId].label}`;
          }
        }
      }
    } else if (this.phase === 'configure') {
      if (this.isNear(DRIVE_CONSOLE_X, 90)) hint = '[E] 切换切向速度：v / 2v / 3v';
      if (this.isNear(LAUNCH_X, 70)) hint = '[E] 点火验证轨道';
    } else if (this.phase === 'exit') {
      hint = '向右穿过已锁平的桥';
    }
    this.interactionText.setText(hint);
  }

  private syncFacility(): void {
    const state = this.controller.snapshot();
    this.massLabel.setText(`${state.massMultiplier}M`);
    this.centralBody.setFrame(Math.min(3, state.installedCoreIds.length)).setScale(0.95);
    this.centralGlow.setRadius(86 + state.installedCoreIds.length * 10);
    this.configurationLayer.setVisible(this.phase === 'configure');
  }

  private completeLevel(): void {
    if (this.completionShown) return;
    const result = this.controller.reachExit();
    if (result.status === 'failure') return;
    this.phase = 'complete';
    this.completionShown = true;
    const stars = this.controller.earnedStars();
    new StarManager(new SaveManager(window.localStorage)).awardStars('3-1', stars);
    this.add.rectangle(640, 360, 1_280, 720, 0x010713, 0.82).setDepth(40);
    this.add.rectangle(640, 350, 790, 440, 0x081c2e, 0.99)
      .setStrokeStyle(3, 0xf0cf6c).setDepth(41);
    addCelebrationBurst(this, 640, 190, 46);
    this.add.text(640, 215, '轨道桥重新锁定', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 270, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, {
      color: '#ffd75e',
      fontFamily: 'monospace',
      fontSize: '42px',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 340, '我通过轨迹发现：中心质量变成 4 倍，\n同一半径的圆轨道速度要变成 2 倍。', {
      color: '#eaf7fb',
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 420, 'v新 = √(4GM / r) = 2v', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '20px',
    }).setOrigin(0.5).setDepth(45);
    const nextLevel = getNextMapNodeDefinition('3-1');
    addButton(this, 430, 520, '再来一次', () => this.scene.restart(), 170, 48).setDepth(46);
    addButton(this, 640, 520, '返回地图', () => this.scene.start('MenuScene'), 170, 48).setDepth(46);
    addButton(this, 850, 520, nextLevel ? '下一关' : '完成旅程', () => {
      if (nextLevel?.sceneKey) this.scene.start(nextLevel.sceneKey, { levelId: nextLevel.id });
      else this.scene.start('MenuScene', { journeyCompleted: true });
    }, 170, 48).setDepth(46);
    this.publishDebugState();
  }

  private setStatus(message: string, color = '#cde8f2'): void {
    this.statusText.setText(message).setColor(color);
  }

  private isNear(x: number, distance: number): boolean {
    return Math.abs(this.playerX - x) <= distance;
  }

  private publishDebugState(): void {
    const buildMeta = import.meta as ImportMeta & { env?: { DEV?: boolean } };
    if (!buildMeta.env?.DEV) return;
    (globalThis as typeof globalThis & { __systemDesignerDebugState?: SystemDesignerDebugState })
      .__systemDesignerDebugState = {
        phase: this.phase,
        playerX: this.playerX,
        animation: this.flight?.kind ?? null,
        state: this.controller.snapshot(),
      };
  }
}
