import * as Phaser from 'phaser';
import {
  OrbitTransferMissionController,
  pointOnTransferOrbit,
  sampleTransferOrbit,
  type InteractionResult,
  type TransferMissionSnapshot,
  type TransferOrbitKind,
} from '../game/orbit/OrbitTransferMissionController';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const WORLD_CENTER = { x: 550, y: 306 };
const ORBIT_SCALE = 124;
const DECK_Y = 630;
const STATION_ANGLE = 4.58;

type AssemblyStationKind = 'tank-a' | 'tank-b' | 'tug' | 'launch';

interface AssemblyStation {
  kind: AssemblyStationKind;
  x: number;
  container: Phaser.GameObjects.Container;
  lamp: Phaser.GameObjects.Arc;
}

interface OrbitAltitudeDebugState {
  snapshot: TransferMissionSnapshot;
  bridgeActive: boolean;
  completed: boolean;
}

const orbitColor = (kind: TransferOrbitKind): number => {
  if (kind === 'high-circle') return 0x6ee39f;
  if (kind === 'early-eccentric' || kind === 'late-eccentric') return 0xff7966;
  return 0x60d9ef;
};

export class OrbitAltitudeScene extends Phaser.Scene {
  private controller = new OrbitTransferMissionController();
  private astronaut!: Phaser.GameObjects.Sprite;
  private craft!: Phaser.GameObjects.Sprite;
  private targetStation!: Phaser.GameObjects.Container;
  private orbitGraphics!: Phaser.GameObjects.Graphics;
  private transferProgressGraphics!: Phaser.GameObjects.Graphics;
  private apogeeWindow!: Phaser.GameObjects.Sprite;
  private taskText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private inventoryText!: Phaser.GameObjects.Text;
  private attemptText!: Phaser.GameObjects.Text;
  private phaseTag!: Phaser.GameObjects.Text;
  private retryButton!: Phaser.GameObjects.Container;
  private stations: AssemblyStation[] = [];
  private activeStation: AssemblyStation | null = null;
  private collectedStations = new Set<AssemblyStationKind>();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private bridgeActive = false;
  private completed = false;
  private previousPhase = '';

  constructor() {
    super({ key: 'OrbitAltitudeScene' });
  }

  create(): void {
    this.controller = new OrbitTransferMissionController();
    this.stations = [];
    this.collectedStations.clear();
    this.bridgeActive = false;
    this.completed = false;
    this.previousPhase = '';

    this.createAnimations();
    this.createBackground();
    this.createOrbitWorld();
    this.createHeader();
    this.createAssemblyDeck();
    this.createInput();
    this.refreshUi(this.controller.snapshot());
    this.publishDebugState();
  }

  update(_: number, deltaMilliseconds: number): void {
    if (this.completed) return;
    const deltaSeconds = Math.min(deltaMilliseconds / 1_000, 0.08);
    const before = this.controller.snapshot();

    if (before.phase === 'assembly') {
      this.updateAssemblyWalk(deltaSeconds);
      this.updateNearestStation();
    } else if (this.bridgeActive) {
      this.updateBridgeWalk(deltaSeconds);
    } else {
      const snapshot = this.controller.step(deltaSeconds);
      this.updateOrbitCraft(snapshot);
      this.refreshUi(snapshot);
      if (snapshot.phase === 'docked') this.enterDockingBridge();
    }
    this.publishDebugState();
  }

  private createAnimations(): void {
    const loops = [
      { key: 'altitude-astronaut-idle', texture: 'astronaut-actions', start: 0, end: 3, rate: 6 },
      { key: 'altitude-astronaut-walk', texture: 'astronaut-actions', start: 4, end: 11, rate: 10 },
      { key: 'altitude-craft-coast', texture: 'l04-transfer-satellite', start: 0, end: 3, rate: 8 },
      { key: 'altitude-craft-burn', texture: 'l04-transfer-satellite', start: 4, end: 7, rate: 12 },
      { key: 'altitude-craft-dock', texture: 'l04-transfer-satellite', start: 8, end: 11, rate: 8 },
      { key: 'altitude-thruster', texture: 'vfx-thruster-flame', start: 0, end: 5, rate: 18 },
    ];
    loops.forEach(({ key, texture, start, end, rate }) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: rate,
        repeat: -1,
      });
    });
  }

  private createBackground(): void {
    this.cameras.main.setBackgroundColor(0x030916);
    ['far', 'mid', 'near'].forEach((layer, index) => {
      this.add.image(640, 360, `l04-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-30 + index * 2);
    });
    this.add.image(640, 360, 'l04-background-fx-mask')
      .setDisplaySize(1_280, 720)
      .setAlpha(0.34)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(18);
  }

  private createHeader(): void {
    this.add.rectangle(0, 0, 1_280, 82, 0x030914, 0.94)
      .setOrigin(0)
      .setDepth(30);
    this.add.text(32, 13, 'L04 · 轨道高度', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '28px',
      fontStyle: 'bold',
    }).setDepth(31);
    this.taskText = this.add.text(32, 48, '装好两枚推进剂和轨道拖船', {
      color: '#c7e8f4',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
    }).setDepth(31);
    addButton(this, 1_190, 39, '返回地图', () => this.scene.start('MenuScene'), 145, 42)
      .setDepth(32);
  }

  private createOrbitWorld(): void {
    const guides = this.add.graphics().setDepth(-2);
    guides.lineStyle(2, 0x4c91ad, 0.32);
    guides.strokeCircle(WORLD_CENTER.x, WORLD_CENTER.y, ORBIT_SCALE);
    guides.lineStyle(2, 0xffcf63, 0.26);
    guides.strokeCircle(WORLD_CENTER.x, WORLD_CENTER.y, ORBIT_SCALE * 1.6);

    ['body', 'clouds', 'highlight'].forEach((layer, index) => {
      this.add.image(WORLD_CENTER.x, WORLD_CENTER.y, `l03-earth-${layer}`)
        .setDisplaySize(158, 158)
        .setDepth(index);
    });
    this.add.image(WORLD_CENTER.x, WORLD_CENTER.y, 'l03-earth-atmosphere-danger')
      .setDisplaySize(174, 174)
      .setAlpha(0.15)
      .setDepth(-1);

    this.orbitGraphics = this.add.graphics().setDepth(8);
    this.transferProgressGraphics = this.add.graphics().setDepth(33);
    this.drawOrbit('low-circle', 0x4c91ad, 0.45);
    this.drawOrbit('high-circle', 0xffcf63, 0.34);

    this.apogeeWindow = this.add.sprite(
      WORLD_CENTER.x - ORBIT_SCALE * 1.6,
      WORLD_CENTER.y,
      'l04-apogee-window',
      0,
    ).setScale(0.92).setDepth(10);
    this.add.text(this.apogeeWindow.x, this.apogeeWindow.y - 55, '远地点窗口', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    const stationPoint = this.toScreen(pointOnTransferOrbit('high-circle', STATION_ANGLE));
    this.targetStation = this.createTargetStation(stationPoint.x, stationPoint.y);

    this.craft = this.add.sprite(0, 0, 'l04-transfer-satellite', 0)
      .setScale(1.08)
      .setDepth(12)
      .setVisible(false)
      .play('altitude-craft-coast');

    this.createTelemetryPanel();
  }

  private createTargetStation(x: number, y: number): Phaser.GameObjects.Container {
    const body = this.add.rectangle(0, 0, 96, 36, 0x102b48, 1)
      .setStrokeStyle(3, 0x64d7eb, 0.9);
    const ring = this.add.circle(-59, 0, 20, 0x071526, 1)
      .setStrokeStyle(4, 0xffd369, 0.95);
    const solarA = this.add.rectangle(70, 0, 42, 20, 0x1f4f78, 1)
      .setStrokeStyle(2, 0x67cde3, 0.7);
    const label = this.add.text(8, -36, '高轨空间站', {
      color: '#d9f5ff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(x, y, [ring, body, solarA, label]).setDepth(9);
  }

  private createTelemetryPanel(): void {
    this.add.rectangle(1_025, 285, 410, 340, 0x07182a, 0.9)
      .setStrokeStyle(3, 0x397b9a, 0.9)
      .setDepth(20);
    this.phaseTag = this.add.text(842, 132, '装配阶段', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '19px',
      fontStyle: 'bold',
    }).setDepth(21);
    this.inventoryText = this.add.text(842, 172, '', {
      color: '#9fe5f4',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      lineSpacing: 8,
    }).setDepth(21);
    this.attemptText = this.add.text(1_190, 132, '尝试 0', {
      color: '#9fb9cd',
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
    }).setOrigin(1, 0).setDepth(21);
    this.statusText = this.add.text(842, 242, '', {
      color: '#dcecf4',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      lineSpacing: 7,
      wordWrap: { width: 360 },
    }).setDepth(21);
    this.add.text(842, 416, '转移轨道进程', {
      color: '#8ebdd0',
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
    }).setDepth(21);
    this.promptText = this.add.text(1_025, 478, '', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 360 },
    }).setOrigin(0.5).setDepth(21);

    this.retryButton = addButton(this, 1_025, 520, 'R · 重新装填', () => this.retryTransfer(), 210, 48)
      .setDepth(23)
      .setVisible(false);
    this.retryButton.disableInteractive();
  }

  private createAssemblyDeck(): void {
    this.add.rectangle(0, 536, 1_280, 184, 0x061321, 0.96)
      .setOrigin(0)
      .setDepth(19);
    this.add.rectangle(0, DECK_Y + 26, 1_280, 64, 0x172f43, 1)
      .setOrigin(0)
      .setDepth(20);
    this.add.rectangle(0, DECK_Y + 20, 1_280, 8, 0x62cadc, 0.55)
      .setOrigin(0)
      .setDepth(21);
    for (let x = 24; x < 1_280; x += 78) {
      this.add.rectangle(x, DECK_Y + 52, 44, 6, 0x274963, 1).setDepth(21);
    }

    this.createFuelStation('tank-a', 170, '推进剂 A', 0);
    this.createFuelStation('tank-b', 330, '推进剂 B', 1);
    this.createTugStation(500);
    this.createLaunchConsole(700);
    this.astronaut = this.add.sprite(70, DECK_Y, 'astronaut-actions', 0)
      .setOrigin(0.5, 1)
      .setScale(0.9)
      .setDepth(25)
      .play('altitude-astronaut-idle');
  }

  private createFuelStation(kind: 'tank-a' | 'tank-b', x: number, label: string, frame: number): void {
    const base = this.add.rectangle(0, 0, 112, 82, 0x0e263b, 1)
      .setStrokeStyle(3, 0x3d7896, 0.9);
    const cartridge = this.add.sprite(0, -6, 'l04-propellant-cells', frame)
      .setScale(1.1);
    const text = this.add.text(0, 56, label, {
      color: '#d8edf5',
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const lamp = this.add.circle(39, -29, 7, 0x31536a, 1)
      .setStrokeStyle(2, 0x7ca1b7, 0.7);
    const container = this.add.container(x, 594, [base, cartridge, text, lamp])
      .setSize(118, 126)
      .setInteractive({ useHandCursor: true })
      .setDepth(23);
    container.on('pointerdown', () => this.activateStation(kind));
    this.stations.push({ kind, x, container, lamp });
  }

  private createTugStation(x: number): void {
    const base = this.add.rectangle(0, 0, 126, 82, 0x0e263b, 1)
      .setStrokeStyle(3, 0x3d7896, 0.9);
    const body = this.add.rectangle(0, -6, 64, 30, 0x5c82a1, 1)
      .setStrokeStyle(3, 0xaeeaf5, 0.9);
    const nozzle = this.add.triangle(44, -6, 0, -14, 25, 0, 0, 14, 0xffa34f, 1);
    const text = this.add.text(0, 56, '轨道拖船', {
      color: '#d8edf5',
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const lamp = this.add.circle(45, -29, 7, 0x31536a, 1)
      .setStrokeStyle(2, 0x7ca1b7, 0.7);
    const container = this.add.container(x, 594, [base, body, nozzle, text, lamp])
      .setSize(132, 126)
      .setInteractive({ useHandCursor: true })
      .setDepth(23);
    container.on('pointerdown', () => this.activateStation('tug'));
    this.stations.push({ kind: 'tug', x, container, lamp });
  }

  private createLaunchConsole(x: number): void {
    const base = this.add.rectangle(0, 0, 142, 82, 0x132d43, 1)
      .setStrokeStyle(3, 0xffcf63, 0.8);
    const screen = this.add.rectangle(0, -10, 86, 38, 0x061522, 1)
      .setStrokeStyle(2, 0x5cd3e8, 0.85);
    const icon = this.add.text(0, -11, '↗  ●', {
      color: '#75e2ef',
      fontFamily: 'monospace',
      fontSize: '22px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const text = this.add.text(0, 56, '送入低轨', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const lamp = this.add.circle(52, -30, 7, 0x31536a, 1)
      .setStrokeStyle(2, 0x7ca1b7, 0.7);
    const container = this.add.container(x, 594, [base, screen, icon, text, lamp])
      .setSize(150, 126)
      .setInteractive({ useHandCursor: true })
      .setDepth(23);
    container.on('pointerdown', () => this.activateStation('launch'));
    this.stations.push({ kind: 'launch', x, container, lamp });
  }

  private createInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.input.keyboard?.on('keydown-E', () => {
      if (this.controller.snapshot().phase === 'assembly' && this.activeStation) {
        this.activateStation(this.activeStation.kind);
      }
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.handleIgnition());
    this.input.keyboard?.on('keydown-R', () => this.retryTransfer());
  }

  private updateAssemblyWalk(deltaSeconds: number): void {
    const direction = (this.cursors.right.isDown || this.keyD.isDown ? 1 : 0)
      - (this.cursors.left.isDown || this.keyA.isDown ? 1 : 0);
    this.astronaut.x = Phaser.Math.Clamp(
      this.astronaut.x + direction * 210 * deltaSeconds,
      44,
      780,
    );
    this.astronaut.setFlipX(direction < 0);
    const animation = direction === 0 ? 'altitude-astronaut-idle' : 'altitude-astronaut-walk';
    if (this.astronaut.anims.currentAnim?.key !== animation) this.astronaut.play(animation);
  }

  private updateNearestStation(): void {
    this.activeStation = this.stations.reduce<AssemblyStation | null>((nearest, station) => {
      const distance = Math.abs(station.x - this.astronaut.x);
      if (distance > 78) return nearest;
      if (!nearest || distance < Math.abs(nearest.x - this.astronaut.x)) return station;
      return nearest;
    }, null);
    this.stations.forEach((station) => {
      station.container.setScale(station === this.activeStation ? 1.045 : 1);
    });
    if (this.activeStation) {
      const labels: Record<AssemblyStationKind, string> = {
        'tank-a': '[E] 装入推进剂 A',
        'tank-b': '[E] 装入推进剂 B',
        tug: '[E] 安装轨道拖船',
        launch: '[E] 把组装体送入低轨',
      };
      this.promptText.setText(labels[this.activeStation.kind]);
    } else {
      this.promptText.setText('A / D 移动 · E 操作');
    }
  }

  private activateStation(kind: AssemblyStationKind): void {
    const snapshot = this.controller.snapshot();
    if (snapshot.phase !== 'assembly') return;
    let result: InteractionResult;
    if (kind === 'tank-a' || kind === 'tank-b') {
      if (this.collectedStations.has(kind)) {
        result = 'already-full';
      } else {
        result = this.controller.collectPropellant();
        if (result === 'collected') this.collectedStations.add(kind);
      }
    } else if (kind === 'tug') {
      result = this.controller.installTug();
    } else {
      result = this.controller.launch();
    }

    if (result === 'launched') {
      this.astronaut.setVisible(false);
      this.stations.forEach((station) => station.container.setAlpha(0.28));
      this.craft.setVisible(true);
      this.taskText.setText('SPACE 点火：先把远地点抬到高轨，再在远地点圆化');
      this.statusText.setText('拖船已进入低圆轨道。\n第一次顺行点火会抬高轨道另一端。');
    } else if (result === 'not-ready') {
      this.statusText.setText('还不能出发：需要两枚推进剂和轨道拖船。').setColor('#ff9b87');
    } else if (result === 'collected' || result === 'tug-installed') {
      this.statusText.setText(
        result === 'collected' ? '推进剂已锁入拖船。' : '轨道拖船已与卫星连接。',
      ).setColor('#9ce9bb');
      this.flashStation(kind);
    }
    this.refreshUi(this.controller.snapshot());
  }

  private flashStation(kind: AssemblyStationKind): void {
    const station = this.stations.find((entry) => entry.kind === kind);
    if (!station) return;
    station.lamp.setFillStyle(0x66e8a7, 1);
    this.tweens.add({ targets: station.container, scale: 1.1, duration: 120, yoyo: true });
  }

  private handleIgnition(): void {
    if (this.bridgeActive || this.completed) return;
    const result = this.controller.ignite();
    if (result === 'unavailable') return;
    this.playBurnEffect();

    if (result === 'first-burn') {
      this.statusText.setText(
        '第一次点火完成：当前位置仍是近地点，另一端被抬高。\n现在滑行，观察远地点窗口。',
      ).setColor('#dcecf4');
      this.taskText.setText('不要连续点火：等卫星进入金色远地点窗口');
    } else if (result === 'second-burn-success') {
      this.statusText.setText(
        '第二次点火命中远地点！\n速度增加消除了回落趋势，轨道正在圆化。',
      ).setColor('#84e8a8');
      this.taskText.setText('高圆轨道建立，正在追赶空间站');
      this.drawOrbit('high-circle', 0x6ee39f, 0.95);
    } else {
      this.handleBurnFailure(result);
    }
    this.refreshUi(this.controller.snapshot());
  }

  private handleBurnFailure(result: InteractionResult): void {
    if (result === 'second-burn-early') {
      this.statusText.setText(
        '点火过早：这里还不是远地点。\n新轨道仍然偏心，无法与高轨站保持同高。',
      );
    } else {
      this.statusText.setText(
        '点火过晚：卫星已经开始回落。\n加速位置偏离远地点，轨道无法圆化。',
      );
    }
    this.statusText.setColor('#ff9b87');
    this.taskText.setText('观察红色失败轨迹，然后重新装填');
    this.showRetryButton(true);
    this.drawOrbit(this.controller.snapshot().orbitKind, 0xff7966, 0.92);
  }

  private retryTransfer(): void {
    if (!this.controller.retryFromLowOrbit()) return;
    this.showRetryButton(false);
    this.craft.setVisible(true).play('altitude-craft-coast');
    this.statusText.setText('已回到低轨并重新装填两枚推进剂。\nSPACE 执行第一次点火。')
      .setColor('#dcecf4');
    this.taskText.setText('第一次点火抬高远地点；第二次只能在远地点窗口点火');
    this.refreshUi(this.controller.snapshot());
  }

  private updateOrbitCraft(snapshot: TransferMissionSnapshot): void {
    if (!this.craft.visible || snapshot.phase === 'docked' || snapshot.phase === 'complete') return;
    const point = pointOnTransferOrbit(snapshot.orbitKind, snapshot.orbitAngle);
    const screen = this.toScreen(point);
    this.craft.setPosition(screen.x, screen.y);
    this.craft.setRotation(snapshot.orbitAngle + Math.PI / 2);

    if (snapshot.phase === 'transfer' || snapshot.phase === 'failure') {
      this.drawOrbit(snapshot.orbitKind, orbitColor(snapshot.orbitKind), 0.86);
    }

    if (snapshot.phase === 'transfer') {
      const frame = snapshot.inApogeeWindow
        ? 5
        : snapshot.transferProgress > 0.32 && snapshot.transferProgress < 0.68 ? 3 : 0;
      this.apogeeWindow.setFrame(frame);
    } else {
      this.apogeeWindow.setFrame(snapshot.phase === 'high-orbit' ? 5 : 0);
    }

    if (
      snapshot.phase === 'failure'
      && snapshot.failure === 'one-burn'
      && this.previousPhase !== 'failure'
    ) {
      this.statusText.setText(
        '只点火一次：远地点虽然升高，但轨道仍是椭圆。\n卫星沿原轨道回落，不能停在高轨。',
      ).setColor('#ff9b87');
      this.taskText.setText('一次点火只负责抬高；还需要在远地点第二次点火');
      this.showRetryButton(true);
      this.drawOrbit('transfer-ellipse', 0xff7966, 0.92);
    }
    this.previousPhase = snapshot.phase;
  }

  private refreshUi(snapshot: TransferMissionSnapshot): void {
    const tug = snapshot.tugInstalled ? '已安装' : '未安装';
    this.inventoryText.setText(`推进剂  ${'▮'.repeat(snapshot.propellant)}${'▯'.repeat(2 - snapshot.propellant)}  ${snapshot.propellant}/2\n轨道拖船  ${tug}`);
    this.attemptText.setText(`尝试 ${snapshot.attempts}`);
    const phaseLabels: Record<TransferMissionSnapshot['phase'], string> = {
      assembly: '装配阶段',
      'low-orbit': '低圆轨道',
      transfer: snapshot.inApogeeWindow ? '远地点窗口！' : '椭圆转移轨道',
      failure: '轨道未圆化',
      'high-orbit': '高圆轨道',
      docked: '对接完成',
      complete: '任务完成',
    };
    this.phaseTag.setText(phaseLabels[snapshot.phase]);
    this.phaseTag.setColor(snapshot.inApogeeWindow || snapshot.phase === 'high-orbit' ? '#7be8aa' : '#ffe39a');

    this.transferProgressGraphics.clear();
    this.transferProgressGraphics.fillStyle(0x17334a, 1);
    this.transferProgressGraphics.fillRoundedRect(842, 444, 360, 16, 5);
    const progress = snapshot.phase === 'transfer'
      ? Phaser.Math.Clamp(snapshot.transferProgress, 0, 1)
      : snapshot.phase === 'high-orbit' || snapshot.phase === 'docked' ? 1 : 0;
    this.transferProgressGraphics.fillStyle(snapshot.inApogeeWindow ? 0x69e5a4 : 0x63d9ed, 1);
    this.transferProgressGraphics.fillRoundedRect(842, 444, 360 * progress, 16, 5);
    this.transferProgressGraphics.fillStyle(0xffd369, 0.8);
    this.transferProgressGraphics.fillRect(842 + 360 * 0.43, 440, 360 * 0.14, 24);

    if (snapshot.phase === 'low-orbit') {
      this.promptText.setText('SPACE · 第一次顺行点火');
    } else if (snapshot.phase === 'transfer') {
      this.promptText.setText(snapshot.inApogeeWindow
        ? '现在！SPACE · 第二次点火'
        : '滑行中 · 等待进入金色窗口');
    } else if (snapshot.phase === 'high-orbit') {
      this.promptText.setText('轨道已圆化 · 正在接近空间站');
    }
  }

  private enterDockingBridge(): void {
    if (this.bridgeActive) return;
    this.bridgeActive = true;
    this.craft.setVisible(false);
    this.targetStation.setVisible(false);
    this.showRetryButton(false);
    this.taskText.setText('对接完成：穿过廊桥，亲自走进出口气闸');
    this.statusText.setText(
      '两次点火完成了不同工作：\n① 抬高另一端　② 在远地点把轨道变圆',
    ).setColor('#87e9ad');
    this.promptText.setText('A / D 或方向键 · 走向右侧出口');

    this.add.rectangle(95, 548, 1_080, 108, 0x071725, 0.98)
      .setStrokeStyle(3, 0x62d3e6, 0.85)
      .setOrigin(0)
      .setDepth(26);
    this.add.rectangle(95, 634, 1_080, 22, 0x24445b, 1)
      .setOrigin(0)
      .setDepth(27);
    for (let x = 125; x < 1_120; x += 84) {
      this.add.rectangle(x, 562, 48, 9, 0x1b3c55, 1).setDepth(27);
    }
    this.add.rectangle(1_105, 596, 88, 120, 0x16344b, 1)
      .setStrokeStyle(4, 0x6ce2ae, 0.95)
      .setDepth(28);
    this.add.rectangle(1_105, 596, 48, 84, 0x071b2a, 1).setDepth(28);
    this.add.text(1_105, 524, '出口气闸', {
      color: '#9ef0bf',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(29);

    this.astronaut.setPosition(150, 634)
      .setVisible(true)
      .setDepth(30)
      .play('altitude-astronaut-idle');
    this.refreshUi(this.controller.snapshot());
  }

  private updateBridgeWalk(deltaSeconds: number): void {
    const direction = (this.cursors.right.isDown || this.keyD.isDown ? 1 : 0)
      - (this.cursors.left.isDown || this.keyA.isDown ? 1 : 0);
    this.astronaut.x = Phaser.Math.Clamp(
      this.astronaut.x + direction * 220 * deltaSeconds,
      130,
      1_115,
    );
    this.astronaut.setFlipX(direction < 0);
    const animation = direction === 0 ? 'altitude-astronaut-idle' : 'altitude-astronaut-walk';
    if (this.astronaut.anims.currentAnim?.key !== animation) this.astronaut.play(animation);
    if (this.astronaut.x >= 1_075) this.completeLevel();
  }

  private completeLevel(): void {
    if (this.completed || !this.controller.completeMission()) return;
    this.completed = true;
    const attempts = this.controller.snapshot().attempts;
    const stars = attempts <= 1 ? 3 : attempts <= 3 ? 2 : 1;
    new StarManager(new SaveManager(window.localStorage)).awardStars('2-2', stars);

    this.add.rectangle(640, 360, 1_280, 720, 0x010712, 0.78).setDepth(60);
    this.add.rectangle(640, 346, 770, 440, 0x091b2e, 0.99)
      .setStrokeStyle(4, 0xf0cd67)
      .setDepth(61);
    addCelebrationBurst(this, 640, 180, 64);
    this.add.text(640, 248, '高轨转移完成', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(66);
    this.add.text(640, 300, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, {
      color: '#ffd75e',
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
    }).setOrigin(0.5).setDepth(66);
    this.add.text(640, 365, '我发现：第一次点火抬高远地点，第二次在远地点把轨道变圆。', {
      color: '#e6f5fa',
      fontFamily: 'Arial, sans-serif',
      fontSize: '21px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 660 },
    }).setOrigin(0.5).setDepth(66);
    this.add.text(640, 427, '点火不是越多越好，位置决定它改变哪一段轨道。只点一次会沿椭圆回落；过早或过晚都会留下偏心轨道。', {
      color: '#acd8e7',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: 650 },
    }).setOrigin(0.5).setDepth(66);

    const nextLevel = getNextMapNodeDefinition('2-2');
    addButton(this, 438, 520, '再来一次', () => this.scene.restart(), 170, 48).setDepth(67);
    addButton(this, 640, 520, '返回地图', () => this.scene.start('MenuScene'), 170, 48).setDepth(67);
    addButton(this, 842, 520, '下一关', () => {
      if (nextLevel?.sceneKey) this.scene.start(nextLevel.sceneKey, { levelId: nextLevel.id });
      else this.scene.start('MenuScene');
    }, 170, 48).setDepth(67);
    this.publishDebugState();
  }

  private playBurnEffect(): void {
    this.craft.play('altitude-craft-burn');
    const flame = this.add.sprite(this.craft.x, this.craft.y, 'vfx-thruster-flame', 0)
      .setScale(1.2)
      .setRotation(this.craft.rotation + Math.PI)
      .setDepth(11)
      .play('altitude-thruster');
    this.tweens.add({
      targets: flame,
      alpha: 0,
      scale: 1.7,
      duration: 480,
      onComplete: () => flame.destroy(),
    });
    this.time.delayedCall(430, () => {
      if (this.craft.active) this.craft.play('altitude-craft-coast');
    });
  }

  private showRetryButton(visible: boolean): void {
    this.retryButton.setVisible(visible);
    if (visible) this.retryButton.setInteractive({ useHandCursor: true });
    else this.retryButton.disableInteractive();
  }

  private drawOrbit(kind: TransferOrbitKind, color: number, alpha: number): void {
    this.orbitGraphics.clear();
    const points = sampleTransferOrbit(kind, 120).map((point) => this.toScreen(point));
    this.orbitGraphics.lineStyle(3, color, alpha);
    this.orbitGraphics.beginPath();
    this.orbitGraphics.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => this.orbitGraphics.lineTo(point.x, point.y));
    this.orbitGraphics.strokePath();
  }

  private toScreen(point: { x: number; y: number }): { x: number; y: number } {
    return {
      x: WORLD_CENTER.x + point.x * ORBIT_SCALE,
      y: WORLD_CENTER.y + point.y * ORBIT_SCALE,
    };
  }

  private publishDebugState(): void {
    const buildMeta = import.meta as ImportMeta & { env?: { DEV?: boolean } };
    if (!buildMeta.env?.DEV) return;
    const debugGlobal = globalThis as typeof globalThis & {
      __orbitAltitudeDebugState?: OrbitAltitudeDebugState;
    };
    debugGlobal.__orbitAltitudeDebugState = {
      snapshot: this.controller.snapshot(),
      bridgeActive: this.bridgeActive,
      completed: this.completed,
    };
  }
}
