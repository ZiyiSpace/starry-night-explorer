import * as Phaser from 'phaser';
import {
  createRelayLaunchPlan,
  RELAY_SPEEDS,
  type RelayDirection,
  type RelayLaunchPlan,
  type RelayOutcome,
  type RelaySpeed,
} from '../game/orbit/OrbitRelayController';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const FACILITY_FLOOR_Y = 626;
const ORBIT_CENTER = { x: 640, y: 365 };
const ORBIT_SCALE = 150;

type RelayPhase =
  | 'facility'
  | 'launch'
  | 'orbit'
  | 'orbit-result'
  | 'orbit-stable'
  | 'restored'
  | 'complete';
type CarriedModule = 'core' | 'payload' | null;
type StationKind =
  | 'core-rack'
  | 'payload-rack'
  | 'assembly'
  | 'direction'
  | 'speed'
  | 'launch'
  | 'airlock';

interface FacilityStation {
  kind: StationKind;
  x: number;
  container: Phaser.GameObjects.Container;
  lamp: Phaser.GameObjects.Rectangle;
}

interface OrbitRelayDebug {
  phase: RelayPhase;
  carriedModule: CarriedModule;
  coreInstalled: boolean;
  payloadInstalled: boolean;
  direction: RelayDirection | null;
  speed: RelaySpeed | null;
  attempts: number;
  outcome: RelayOutcome | null;
  airlockOpen: boolean;
}

const directionLabel = (direction: RelayDirection | null): string => {
  if (direction === 'radial') return '↑ 向上';
  if (direction === 'tangential') return '→ 横向';
  return '未设定';
};

const speedLabel = (speed: RelaySpeed | null): string => (
  speed ? RELAY_SPEEDS[speed].label : '未装载'
);

export class OrbitRelayScene extends Phaser.Scene {
  private phase: RelayPhase = 'facility';
  private carriedModule: CarriedModule = null;
  private coreInstalled = false;
  private payloadInstalled = false;
  private direction: RelayDirection | null = null;
  private speed: RelaySpeed | null = null;
  private attempts = 0;
  private currentOutcome: RelayOutcome | null = null;
  private airlockOpen = false;

  private facilityLayer!: Phaser.GameObjects.Container;
  private orbitLayer!: Phaser.GameObjects.Container;
  private stations: FacilityStation[] = [];
  private activeStation: FacilityStation | null = null;

  private astronaut!: Phaser.GameObjects.Sprite;
  private carriedIcon!: Phaser.GameObjects.Image;
  private coreRackItem!: Phaser.GameObjects.Image;
  private payloadRackItem!: Phaser.GameObjects.Image;
  private assemblySatellite!: Phaser.GameObjects.Sprite;
  private installedCore!: Phaser.GameObjects.Image;
  private installedPayload!: Phaser.GameObjects.Image;
  private directionReadout!: Phaser.GameObjects.Text;
  private speedReadout!: Phaser.GameObjects.Text;
  private facilitySignalLamps: Phaser.GameObjects.Rectangle[] = [];
  private doorLeft!: Phaser.GameObjects.Rectangle;
  private doorRight!: Phaser.GameObjects.Rectangle;
  private doorLight!: Phaser.GameObjects.Rectangle;
  private doorLabel!: Phaser.GameObjects.Text;

  private orbitEarthClouds!: Phaser.GameObjects.Image;
  private orbitSatellite!: Phaser.GameObjects.Sprite;
  private orbitTrail!: Phaser.GameObjects.Graphics;
  private orbitGlow!: Phaser.GameObjects.Graphics;
  private orbitDirection!: Phaser.GameObjects.Graphics;
  private orbitCaption!: Phaser.GameObjects.Text;
  private orbitSignalLamps: Phaser.GameObjects.Rectangle[] = [];
  private flightPlan: RelayLaunchPlan | null = null;
  private flightElapsed = 0;
  private flightDuration = 4;
  private stableLoopElapsed = 0;

  private objectiveText!: Phaser.GameObjects.Text;
  private attemptsText!: Phaser.GameObjects.Text;
  private promptPanel!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private feedbackVersion = 0;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'OrbitRelayScene' });
  }

  create(): void {
    this.resetMissionState();
    this.createAnimations();
    this.createFacility();
    this.createOrbitView();
    this.createHud();
    this.createInput();
    this.showFacility();
    this.refreshFacilityState();
    this.publishDebugState();
  }

  update(_: number, deltaMilliseconds: number): void {
    const deltaSeconds = Math.min(deltaMilliseconds / 1_000, 0.05);

    if (this.phase === 'facility' || this.phase === 'restored') {
      this.updatePlayer(deltaSeconds);
      this.updateNearbyStation();
      this.updateCarriedIcon();
      if (Phaser.Input.Keyboard.JustDown(this.keyE) && this.activeStation) {
        this.activateStation(this.activeStation.kind);
      }
      return;
    }

    if (this.phase === 'orbit') this.updateOrbitFlight(deltaSeconds);
    if (this.phase === 'orbit-stable') this.updateStableOrbit(deltaSeconds);
  }

  private resetMissionState(): void {
    this.phase = 'facility';
    this.carriedModule = null;
    this.coreInstalled = false;
    this.payloadInstalled = false;
    this.direction = null;
    this.speed = null;
    this.attempts = 0;
    this.currentOutcome = null;
    this.airlockOpen = false;
    this.stations = [];
    this.facilitySignalLamps = [];
    this.orbitSignalLamps = [];
    this.flightPlan = null;
    this.feedbackVersion = 0;
  }

  private createAnimations(): void {
    const animations = [
      { key: 'relay-astronaut-idle', texture: 'astronaut-actions', start: 0, end: 3, rate: 6 },
      { key: 'relay-astronaut-walk', texture: 'astronaut-actions', start: 4, end: 11, rate: 10 },
      { key: 'relay-satellite-idle', texture: 'l03-communication-satellite', start: 0, end: 3, rate: 8 },
      { key: 'relay-satellite-damaged', texture: 'l03-communication-satellite', start: 8, end: 11, rate: 10 },
      { key: 'relay-communication-wave', texture: 'vfx-communication-wave', start: 0, end: 5, rate: 12 },
      { key: 'relay-impact', texture: 'vfx-impact-coral', start: 0, end: 5, rate: 14 },
    ];
    animations.forEach(({ key, texture, start, end, rate }) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: rate,
        repeat: key.includes('astronaut') || key.includes('satellite') ? -1 : 0,
      });
    });
  }

  private createFacility(): void {
    this.facilityLayer = this.add.container(0, 0);
    this.addToFacility(
      this.add.image(640, 360, 'l03-background-far').setDisplaySize(1_280, 720),
      this.add.image(640, 360, 'l03-background-mid').setDisplaySize(1_280, 720).setAlpha(0.88),
    );

    const earthGlow = this.add.image(887, 245, 'l03-earth-atmosphere-danger')
      .setDisplaySize(184, 184)
      .setAlpha(0.24);
    const earthBody = this.add.image(887, 245, 'l03-earth-body').setDisplaySize(164, 164);
    const earthClouds = this.add.image(887, 245, 'l03-earth-clouds').setDisplaySize(164, 164);
    const earthHighlight = this.add.image(887, 245, 'l03-earth-highlight').setDisplaySize(164, 164);
    this.addToFacility(earthGlow, earthBody, earthClouds, earthHighlight);
    this.tweens.add({ targets: earthClouds, angle: 360, duration: 92_000, repeat: -1 });
    this.tweens.add({
      targets: earthGlow,
      alpha: 0.38,
      duration: 1_800,
      yoyo: true,
      repeat: -1,
    });

    const room = this.add.graphics();
    room.fillStyle(0x081521, 0.98);
    room.fillRect(0, 80, 1_280, 42);
    room.fillRect(0, 410, 1_280, 262);
    room.fillStyle(0x102b3a, 1);
    room.fillRect(0, 112, 28, 298);
    room.fillRect(1_252, 112, 28, 298);
    room.fillRect(0, 398, 1_280, 18);
    room.lineStyle(5, 0x355f70, 1);
    room.strokeRoundedRect(24, 112, 1_232, 302, 10);
    room.lineStyle(2, 0x78d3e5, 0.22);
    room.strokeRoundedRect(35, 123, 1_210, 280, 7);
    room.fillStyle(0x122d3a, 1);
    room.fillRect(0, FACILITY_FLOOR_Y + 22, 1_280, 46);
    room.fillStyle(0x2f5969, 0.8);
    for (let x = 0; x < 1_280; x += 80) room.fillRect(x, FACILITY_FLOOR_Y + 22, 3, 46);
    this.addToFacility(room);

    const rail = this.add.graphics();
    rail.lineStyle(5, 0x7895a0, 1);
    rail.lineBetween(570, 392, 1_055, 392);
    rail.lineBetween(1_055, 392, 1_055, 132);
    rail.lineStyle(2, 0x4bd5ee, 0.48);
    rail.lineBetween(570, 384, 1_047, 384);
    rail.lineBetween(1_047, 384, 1_047, 132);
    for (let index = 0; index < 9; index += 1) {
      const t = index / 8;
      const x = Phaser.Math.Linear(570, 1_055, t);
      const y = 388;
      rail.fillStyle(0x345d6c, 1);
      rail.fillRect(x - 5, y - 8, 10, 16);
    }
    for (let index = 0; index < 6; index += 1) {
      rail.fillRect(1_041, 356 - index * 42, 20, 8);
    }
    this.addToFacility(rail);

    this.createFacilityLabels();
    this.createCoreRack(145);
    this.createAssemblyCradle(385);
    this.createPayloadRack(610);
    this.createFlightConsole(790);
    this.createLaunchLever(990);
    this.createAirlock(1_160);
    this.createFacilitySignals();

    this.astronaut = this.add.sprite(70, FACILITY_FLOOR_Y - 18, 'astronaut-actions', 0)
      .setScale(1.36)
      .play('relay-astronaut-idle');
    this.carriedIcon = this.add.image(0, 0, 'l01-guidance-core')
      .setDisplaySize(52, 52)
      .setVisible(false);
    this.addToFacility(this.astronaut, this.carriedIcon);
  }

  private createFacilityLabels(): void {
    const facilityName = this.add.text(50, 138, 'ORBITAL RELAY BAY', {
      color: '#437286',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      letterSpacing: 2,
    });
    const windowNote = this.add.text(50, 166, '舱外观测窗', {
      color: '#7194a1',
      fontFamily: 'monospace',
      fontSize: '13px',
    });
    this.addToFacility(facilityName, windowNote);
  }

  private createCoreRack(x: number): void {
    const base = this.add.rectangle(0, 23, 122, 80, 0x102c3a, 1)
      .setStrokeStyle(3, 0x3d6879, 1);
    const pad = this.add.ellipse(0, 20, 92, 28, 0x07141f, 1)
      .setStrokeStyle(2, 0x4dc9df, 0.7);
    this.coreRackItem = this.add.image(0, -10, 'l01-guidance-core').setDisplaySize(94, 94);
    const lamp = this.add.rectangle(45, -23, 11, 11, 0x8d3e47, 1);
    const container = this.add.container(x, 546, [base, pad, this.coreRackItem, lamp])
      .setSize(150, 136)
      .setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => this.activateStation('core-rack'));
    this.facilityLayer.add(container);
    this.stations.push({ kind: 'core-rack', x, container, lamp });
  }

  private createPayloadRack(x: number): void {
    const base = this.add.rectangle(0, 23, 122, 80, 0x102c3a, 1)
      .setStrokeStyle(3, 0x3d6879, 1);
    const pad = this.add.ellipse(0, 20, 92, 28, 0x07141f, 1)
      .setStrokeStyle(2, 0xd2a84a, 0.7);
    this.payloadRackItem = this.add.image(0, -5, 'l01-communication-payload')
      .setDisplaySize(68, 82);
    const lamp = this.add.rectangle(45, -23, 11, 11, 0x8d3e47, 1);
    const container = this.add.container(x, 546, [base, pad, this.payloadRackItem, lamp])
      .setSize(150, 136)
      .setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => this.activateStation('payload-rack'));
    this.facilityLayer.add(container);
    this.stations.push({ kind: 'payload-rack', x, container, lamp });
  }

  private createAssemblyCradle(x: number): void {
    const shell = this.add.graphics();
    shell.fillStyle(0x102c3a, 1);
    shell.fillRoundedRect(-132, -57, 264, 120, 9);
    shell.lineStyle(3, 0x3d6879, 1);
    shell.strokeRoundedRect(-132, -57, 264, 120, 9);
    shell.lineStyle(2, 0x4c8799, 0.45);
    shell.strokeRoundedRect(-119, -45, 238, 94, 6);
    shell.fillStyle(0x06131d, 1);
    shell.fillCircle(-84, 4, 35);
    shell.fillCircle(84, 4, 35);
    shell.lineStyle(2, 0x49788a, 0.8);
    shell.strokeCircle(-84, 4, 35);
    shell.strokeCircle(84, 4, 35);
    shell.lineStyle(4, 0x7895a0, 0.85);
    shell.lineBetween(-36, 34, 36, 34);

    this.assemblySatellite = this.add.sprite(0, 3, 'l03-communication-satellite', 0)
      .setScale(1.05)
      .setAlpha(0.33)
      .setTint(0x6592a0);
    this.installedCore = this.add.image(-84, 4, 'l01-guidance-core')
      .setDisplaySize(61, 61)
      .setVisible(false);
    this.installedPayload = this.add.image(84, 3, 'l01-communication-payload')
      .setDisplaySize(47, 58)
      .setVisible(false);
    const lamp = this.add.rectangle(111, -39, 12, 12, 0x8d3e47, 1);
    const container = this.add.container(
      x,
      544,
      [shell, this.assemblySatellite, this.installedCore, this.installedPayload, lamp],
    )
      .setSize(286, 142)
      .setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => this.activateStation('assembly'));
    this.facilityLayer.add(container);
    this.stations.push({ kind: 'assembly', x, container, lamp });
  }

  private createFlightConsole(x: number): void {
    const shell = this.add.graphics();
    shell.fillStyle(0x102c3a, 1);
    shell.fillRoundedRect(-136, -61, 272, 126, 9);
    shell.lineStyle(3, 0x3d6879, 1);
    shell.strokeRoundedRect(-136, -61, 272, 126, 9);
    shell.fillStyle(0x06131d, 1);
    shell.fillRoundedRect(-118, -46, 236, 30, 4);
    shell.lineStyle(2, 0x2f6f82, 0.8);
    shell.strokeRoundedRect(-118, -46, 236, 30, 4);
    this.facilityLayer.add(shell);
    shell.setPosition(x, 545);

    const directionArt = this.add.image(0, 3, 'l01-direction-console').setDisplaySize(114, 114);
    const directionLamp = this.add.rectangle(45, -34, 10, 10, 0x8d3e47, 1);
    const directionControl = this.add.container(
      x - 66,
      565,
      [directionArt, directionLamp],
    )
      .setSize(128, 116)
      .setInteractive({ useHandCursor: true });
    directionControl.on('pointerdown', () => this.activateStation('direction'));

    const speedArt = this.add.image(0, 3, 'l01-speed-console').setDisplaySize(114, 114);
    const speedLamp = this.add.rectangle(45, -34, 10, 10, 0x8d3e47, 1);
    const speedControl = this.add.container(x + 66, 565, [speedArt, speedLamp])
      .setSize(128, 116)
      .setInteractive({ useHandCursor: true });
    speedControl.on('pointerdown', () => this.activateStation('speed'));

    this.directionReadout = this.add.text(x - 66, 505, '方向 --', {
      color: '#577987',
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.speedReadout = this.add.text(x + 66, 505, '速度 --', {
      color: '#577987',
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.addToFacility(directionControl, speedControl, this.directionReadout, this.speedReadout);
    this.stations.push(
      { kind: 'direction', x: x - 66, container: directionControl, lamp: directionLamp },
      { kind: 'speed', x: x + 66, container: speedControl, lamp: speedLamp },
    );
  }

  private createLaunchLever(x: number): void {
    const back = this.add.rectangle(0, 14, 130, 104, 0x102c3a, 1)
      .setStrokeStyle(3, 0x3d6879, 1);
    const art = this.add.image(0, 3, 'l01-launch-lever').setDisplaySize(124, 124);
    const lamp = this.add.rectangle(49, -31, 11, 11, 0x8d3e47, 1);
    const container = this.add.container(x, 554, [back, art, lamp])
      .setSize(150, 136)
      .setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => this.activateStation('launch'));
    this.facilityLayer.add(container);
    this.stations.push({ kind: 'launch', x, container, lamp });
  }

  private createAirlock(x: number): void {
    const frame = this.add.rectangle(0, -10, 172, 188, 0x173744, 1)
      .setStrokeStyle(5, 0x66818c, 1);
    const interior = this.add.rectangle(0, -10, 132, 148, 0x02080d, 1);
    this.doorLeft = this.add.rectangle(x - 33, 546, 64, 148, 0x294552, 1)
      .setStrokeStyle(2, 0x78909a, 1);
    this.doorRight = this.add.rectangle(x + 33, 546, 64, 148, 0x294552, 1)
      .setStrokeStyle(2, 0x78909a, 1);
    this.doorLight = this.add.rectangle(0, -94, 82, 18, 0x7d3540, 1)
      .setStrokeStyle(2, 0xf07373, 0.8);
    this.doorLabel = this.add.text(0, -94, 'LOCK', {
      color: '#ffd5d5',
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const lamp = this.add.rectangle(69, -94, 11, 11, 0x8d3e47, 1);
    const container = this.add.container(
      x,
      555,
      [frame, interior, this.doorLight, this.doorLabel, lamp],
    )
      .setSize(196, 214)
      .setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => this.activateStation('airlock'));
    this.addToFacility(container, this.doorLeft, this.doorRight);
    this.stations.push({ kind: 'airlock', x, container, lamp });
  }

  private createFacilitySignals(): void {
    const housing = this.add.rectangle(1_160, 335, 184, 54, 0x0b1e2a, 0.96)
      .setStrokeStyle(2, 0x385e6e, 1);
    const label = this.add.text(1_160, 312, 'COMM AUTH', {
      color: '#4f7382',
      fontFamily: 'monospace',
      fontSize: '11px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.addToFacility(housing, label);
    for (let index = 0; index < 3; index += 1) {
      const lamp = this.add.rectangle(1_112 + index * 48, 335, 28, 18, 0x203846, 1)
        .setStrokeStyle(2, 0x4d6670, 0.9);
      this.facilitySignalLamps.push(lamp);
      this.facilityLayer.add(lamp);
    }
  }

  private createOrbitView(): void {
    this.orbitLayer = this.add.container(0, 0).setVisible(false);
    this.addToOrbit(
      this.add.image(640, 360, 'l03-background-far').setDisplaySize(1_280, 720),
      this.add.image(640, 360, 'l03-background-mid').setDisplaySize(1_280, 720),
      this.add.image(640, 360, 'l03-background-near').setDisplaySize(1_280, 720).setAlpha(0.58),
    );

    const atmosphere = this.add.image(
      ORBIT_CENTER.x,
      ORBIT_CENTER.y,
      'l03-earth-atmosphere-danger',
    ).setDisplaySize(ORBIT_SCALE * 2.24, ORBIT_SCALE * 2.24).setAlpha(0.26);
    const earthBody = this.add.image(ORBIT_CENTER.x, ORBIT_CENTER.y, 'l03-earth-body')
      .setDisplaySize(ORBIT_SCALE * 2, ORBIT_SCALE * 2);
    this.orbitEarthClouds = this.add.image(ORBIT_CENTER.x, ORBIT_CENTER.y, 'l03-earth-clouds')
      .setDisplaySize(ORBIT_SCALE * 2, ORBIT_SCALE * 2);
    const earthHighlight = this.add.image(ORBIT_CENTER.x, ORBIT_CENTER.y, 'l03-earth-highlight')
      .setDisplaySize(ORBIT_SCALE * 2, ORBIT_SCALE * 2);
    this.addToOrbit(atmosphere, earthBody, this.orbitEarthClouds, earthHighlight);
    this.tweens.add({ targets: this.orbitEarthClouds, angle: 360, duration: 84_000, repeat: -1 });

    this.orbitGlow = this.add.graphics();
    this.orbitTrail = this.add.graphics();
    this.orbitDirection = this.add.graphics();
    this.orbitSatellite = this.add.sprite(0, 0, 'l03-communication-satellite', 0)
      .setScale(0.92)
      .play('relay-satellite-idle');
    this.addToOrbit(this.orbitGlow, this.orbitTrail, this.orbitDirection, this.orbitSatellite);

    const captionPanel = this.add.rectangle(640, 651, 940, 76, 0x030a12, 0.9)
      .setStrokeStyle(2, 0x31596b, 0.9);
    this.orbitCaption = this.add.text(640, 651, '', {
      color: '#d8edf4',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      align: 'center',
    }).setOrigin(0.5);
    this.addToOrbit(captionPanel, this.orbitCaption);

    const signalLabel = this.add.text(1_056, 126, '地面站握手', {
      color: '#76a2b2',
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.orbitLayer.add(signalLabel);
    for (let index = 0; index < 3; index += 1) {
      const lamp = this.add.rectangle(996 + index * 60, 161, 42, 24, 0x193442, 1)
        .setStrokeStyle(2, 0x486772, 0.9);
      this.orbitSignalLamps.push(lamp);
      this.orbitLayer.add(lamp);
    }
  }

  private createHud(): void {
    this.add.rectangle(0, 0, 1_280, 80, 0x030914, 0.98)
      .setOrigin(0)
      .setDepth(100);
    this.add.text(28, 11, '1-1 · 轨道通信钥匙', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
    }).setDepth(101);
    this.objectiveText = this.add.text(28, 47, '', {
      color: '#cde6f1',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(101);
    this.attemptsText = this.add.text(975, 49, '试飞 0', {
      color: '#7797a4',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setDepth(101);
    addButton(this, 1_195, 39, '返回地图', () => this.scene.start('MenuScene'), 132, 44)
      .setDepth(102);

    this.promptPanel = this.add.rectangle(640, 696, 1_240, 40, 0x020810, 0.96)
      .setStrokeStyle(2, 0x2c5060, 0.9)
      .setDepth(100);
    this.promptText = this.add.text(640, 696, '', {
      color: '#a8cbd6',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(101);
    this.feedbackText = this.add.text(640, 435, '', {
      color: '#ffe39a',
      fontFamily: 'monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      align: 'center',
      backgroundColor: '#06121cdd',
      padding: { x: 14, y: 8 },
    }).setOrigin(0.5).setDepth(105).setVisible(false);
  }

  private createInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyE = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E);
  }

  private addToFacility(...objects: Phaser.GameObjects.GameObject[]): void {
    this.facilityLayer.add(objects);
  }

  private addToOrbit(...objects: Phaser.GameObjects.GameObject[]): void {
    this.orbitLayer.add(objects);
  }

  private showFacility(): void {
    this.facilityLayer.setVisible(true).setAlpha(1);
    this.orbitLayer.setVisible(false).setAlpha(1);
    this.promptPanel.setVisible(true);
    this.promptText.setVisible(true);
    this.phase = this.airlockOpen ? 'restored' : 'facility';
    this.objectiveText.setText(
      this.airlockOpen
        ? '通信认证恢复：进入右侧气闸'
        : this.nextFacilityObjective(),
    );
  }

  private showOrbit(): void {
    this.facilityLayer.setVisible(false).setAlpha(1);
    this.orbitLayer.setVisible(true).setAlpha(1);
    this.promptPanel.setVisible(false);
    this.promptText.setVisible(false);
    this.feedbackText.setVisible(false);
  }

  private nextFacilityObjective(): string {
    if (!this.coreInstalled) {
      return this.carriedModule === 'core'
        ? '把轨控核心装入中央卫星组装台'
        : '从左侧机架取下轨控核心';
    }
    if (!this.payloadInstalled) {
      return this.carriedModule === 'payload'
        ? '把通信载荷装入中央卫星组装台'
        : '从组装台右侧取下通信载荷';
    }
    if (!this.direction) return '在飞控台设置发射方向';
    if (!this.speed) return '在飞控台装载速度模块';
    return '所有系统就绪：拉下发射杆';
  }

  private updatePlayer(deltaSeconds: number): void {
    const left = this.cursors.left.isDown || this.keyA.isDown;
    const right = this.cursors.right.isDown || this.keyD.isDown;
    const movement = Number(right) - Number(left);
    if (movement !== 0) {
      this.astronaut.x = Phaser.Math.Clamp(
        this.astronaut.x + movement * 250 * deltaSeconds,
        44,
        this.airlockOpen ? 1_250 : 1_085,
      );
      this.astronaut.setFlipX(movement < 0);
      if (this.astronaut.anims.currentAnim?.key !== 'relay-astronaut-walk') {
        this.astronaut.play('relay-astronaut-walk');
      }
    } else if (this.astronaut.anims.currentAnim?.key !== 'relay-astronaut-idle') {
      this.astronaut.play('relay-astronaut-idle');
    }

    if (this.airlockOpen && this.astronaut.x >= 1_225) this.completeLevel();
  }

  private updateCarriedIcon(): void {
    if (!this.carriedModule) {
      this.carriedIcon.setVisible(false);
      return;
    }
    const texture = this.carriedModule === 'core'
      ? 'l01-guidance-core'
      : 'l01-communication-payload';
    this.carriedIcon
      .setTexture(texture)
      .setDisplaySize(this.carriedModule === 'core' ? 50 : 36, this.carriedModule === 'core' ? 50 : 48)
      .setPosition(this.astronaut.x, this.astronaut.y - 78)
      .setVisible(true);
  }

  private updateNearbyStation(): void {
    this.activeStation = this.stations.reduce<FacilityStation | null>((nearest, station) => {
      const distance = Math.abs(station.x - this.astronaut.x);
      if (distance > 94) return nearest;
      if (!nearest || distance < Math.abs(nearest.x - this.astronaut.x)) return station;
      return nearest;
    }, null);

    this.stations.forEach((station) => {
      const active = station === this.activeStation;
      station.container.setScale(active ? 1.035 : 1);
    });

    if (!this.activeStation) {
      this.promptText.setText('A/D 或方向键移动 · 靠近装置按 E');
      return;
    }

    const prompt = this.getStationPrompt(this.activeStation.kind);
    this.promptText.setText(prompt);
  }

  private getStationPrompt(kind: StationKind): string {
    if (kind === 'core-rack') {
      if (this.coreInstalled) return '轨控核心已经安装';
      if (this.carriedModule === 'core') return '你正携带轨控核心';
      return this.carriedModule ? '手中已有模块' : '[E] 取下轨控核心';
    }
    if (kind === 'payload-rack') {
      if (this.payloadInstalled) return '通信载荷已经安装';
      if (this.carriedModule === 'payload') return '你正携带通信载荷';
      return this.carriedModule ? '手中已有模块' : '[E] 取下通信载荷';
    }
    if (kind === 'assembly') {
      if (this.carriedModule === 'core') return '[E] 把轨控核心装入卫星';
      if (this.carriedModule === 'payload') return '[E] 把通信载荷装入卫星';
      if (this.coreInstalled && this.payloadInstalled) return '中继卫星组装完成';
      return '组装台仍有空插槽';
    }
    if (kind === 'direction') {
      return `[E] 转动方向旋钮 · ${directionLabel(this.direction)}`;
    }
    if (kind === 'speed') {
      return `[E] 更换速度模块 · ${speedLabel(this.speed)}`;
    }
    if (kind === 'launch') return '[E] 拉下发射杆';
    return this.airlockOpen ? '[E] 进入气闸' : '气闸等待轨道通信认证';
  }

  private activateStation(kind: StationKind): void {
    if (this.phase !== 'facility' && this.phase !== 'restored') return;

    if (kind === 'core-rack') {
      if (!this.coreInstalled && !this.carriedModule) {
        this.carriedModule = 'core';
        this.coreRackItem.setVisible(false);
        this.showFeedback('轨控核心已取下。把它送到中央组装台。', 0x8fe8ff);
      }
    } else if (kind === 'payload-rack') {
      if (!this.payloadInstalled && !this.carriedModule) {
        this.carriedModule = 'payload';
        this.payloadRackItem.setVisible(false);
        this.showFeedback('通信载荷已取下。把它装到卫星另一侧。', 0xffdf79);
      }
    } else if (kind === 'assembly') {
      this.installCarriedModule();
    } else if (kind === 'direction') {
      if (!this.isSatelliteReady()) {
        this.showFeedback('先完成卫星组装，飞控台才会通电。', 0xff9a8f);
      } else {
        this.direction = this.direction === null
          ? 'radial'
          : this.direction === 'radial' ? 'tangential' : 'radial';
        this.showFeedback(
          this.direction === 'radial'
            ? '速度指向远离地球：没有横向绕行量。'
            : '速度沿地表方向：卫星获得横向绕行量。',
          0x8fe8ff,
        );
      }
    } else if (kind === 'speed') {
      if (!this.isSatelliteReady()) {
        this.showFeedback('先完成卫星组装，速度模块才能解锁。', 0xff9a8f);
      } else {
        const speeds: RelaySpeed[] = ['low', 'orbital', 'escape'];
        const nextIndex = this.speed === null ? 0 : (speeds.indexOf(this.speed) + 1) % speeds.length;
        this.speed = speeds[nextIndex];
        this.showFeedback(`速度模块：${speedLabel(this.speed)}`, 0x8fe8ff);
      }
    } else if (kind === 'launch') {
      this.tryLaunch();
    } else if (kind === 'airlock') {
      if (this.airlockOpen) this.completeLevel();
      else this.showFeedback('认证失败：气闸收不到轨道中继信号。', 0xff8f84);
    }

    this.refreshFacilityState();
    this.publishDebugState();
  }

  private installCarriedModule(): void {
    if (this.carriedModule === 'core') {
      this.carriedModule = null;
      this.coreInstalled = true;
      this.installedCore.setVisible(true);
      this.showFeedback('轨控核心锁定：卫星现在能执行方向指令。', 0x8fe8ff);
    } else if (this.carriedModule === 'payload') {
      this.carriedModule = null;
      this.payloadInstalled = true;
      this.installedPayload.setVisible(true);
      this.showFeedback('通信载荷锁定：卫星可以与地面站握手。', 0xffdf79);
    } else if (!this.isSatelliteReady()) {
      this.showFeedback('插槽是空的。先去机架取一个模块。', 0xffc17a);
    }

    if (this.isSatelliteReady()) {
      this.assemblySatellite
        .clearTint()
        .setAlpha(1)
        .play('relay-satellite-idle');
      this.showFeedback('中继卫星组装完成。飞控台已通电。', 0x8ff0b0, 3_000);
    }
  }

  private isSatelliteReady(): boolean {
    return this.coreInstalled && this.payloadInstalled;
  }

  private refreshFacilityState(): void {
    this.coreRackItem.setVisible(!this.coreInstalled && this.carriedModule !== 'core');
    this.payloadRackItem.setVisible(!this.payloadInstalled && this.carriedModule !== 'payload');
    this.installedCore.setVisible(this.coreInstalled);
    this.installedPayload.setVisible(this.payloadInstalled);
    this.directionReadout
      .setText(this.direction ? directionLabel(this.direction) : '方向 --')
      .setColor(this.direction ? '#8fe8ff' : '#577987');
    this.speedReadout
      .setText(this.speed ? speedLabel(this.speed) : '速度 --')
      .setColor(this.speed ? '#8fe8ff' : '#577987');

    this.stations.forEach((station) => {
      let ready = false;
      if (station.kind === 'core-rack') ready = this.coreInstalled;
      if (station.kind === 'payload-rack') ready = this.payloadInstalled;
      if (station.kind === 'assembly') ready = this.isSatelliteReady();
      if (station.kind === 'direction') ready = this.direction !== null;
      if (station.kind === 'speed') ready = this.speed !== null;
      if (station.kind === 'launch') {
        ready = this.isSatelliteReady() && !!this.direction && !!this.speed;
      }
      if (station.kind === 'airlock') ready = this.airlockOpen;
      station.lamp
        .setFillStyle(ready ? 0x36d286 : 0x8d3e47, 1)
        .setStrokeStyle(1, ready ? 0xbaffd1 : 0xff8a8a, 0.8);
    });

    if (this.phase === 'facility') this.objectiveText.setText(this.nextFacilityObjective());
  }

  private tryLaunch(): void {
    const missing: string[] = [];
    if (!this.coreInstalled) missing.push('轨控核心');
    if (!this.payloadInstalled) missing.push('通信载荷');
    if (!this.direction) missing.push('方向');
    if (!this.speed) missing.push('速度模块');
    if (missing.length > 0) {
      this.showFeedback(`还不能发射：缺少 ${missing.join('、')}`, 0xff8f84);
      return;
    }

    const direction = this.direction;
    const speed = this.speed;
    if (!direction || !speed) return;
    this.phase = 'launch';
    this.attempts += 1;
    this.attemptsText.setText(`试飞 ${this.attempts}`);
    this.currentOutcome = null;
    this.promptPanel.setVisible(false);
    this.promptText.setVisible(false);
    this.objectiveText.setText('发射轨已接管中继卫星');
    this.assemblySatellite.setAlpha(1).clearTint();
    this.installedCore.setVisible(false);
    this.installedPayload.setVisible(false);

    this.tweens.add({
      targets: this.assemblySatellite,
      x: 670,
      y: -149,
      scale: 0.72,
      duration: 650,
      ease: 'Sine.InOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.assemblySatellite,
          y: -430,
          scale: 0.48,
          angle: -90,
          duration: 720,
          ease: 'Cubic.In',
          onComplete: () => this.startOrbitView(direction, speed),
        });
      },
    });
  }

  private startOrbitView(direction: RelayDirection, speed: RelaySpeed): void {
    this.flightPlan = createRelayLaunchPlan({ direction, speed });
    this.currentOutcome = this.flightPlan.outcome;
    this.flightElapsed = 0;
    this.stableLoopElapsed = 0;
    this.orbitTrail.clear();
    this.orbitGlow.clear();
    this.orbitDirection.clear();
    this.orbitSignalLamps.forEach((lamp) => (
      lamp.setFillStyle(0x193442, 1).setStrokeStyle(2, 0x486772, 0.9)
    ));
    this.drawOrbitDirection(direction);

    const start = this.toOrbitScreen(this.flightPlan.path[0]);
    this.orbitSatellite
      .setPosition(start.x, start.y)
      .setAlpha(1)
      .setAngle(direction === 'radial' ? -90 : 0)
      .play('relay-satellite-idle');
    this.orbitCaption.setText(
      `试飞 ${this.attempts} · ${directionLabel(direction)} · ${speedLabel(speed)}`,
    );
    this.showOrbit();
    this.phase = 'orbit';
    this.objectiveText.setText('观察：速度方向、速度大小与引力如何共同改变轨迹');
    this.publishDebugState();
  }

  private updateOrbitFlight(deltaSeconds: number): void {
    if (!this.flightPlan) return;
    this.flightElapsed += deltaSeconds;
    const progress = Phaser.Math.Clamp(this.flightElapsed / this.flightDuration, 0, 1);
    const lastIndex = Math.max(1, this.flightPlan.path.length - 1);
    const index = Math.min(lastIndex, Math.floor(progress * lastIndex));
    const point = this.toOrbitScreen(this.flightPlan.path[index]);
    this.orbitSatellite.setPosition(point.x, point.y);
    this.drawOrbitTrail(index, this.flightPlan.outcome);
    if (progress >= 1) this.resolveOrbitOutcome(this.flightPlan.outcome);
  }

  private drawOrbitDirection(direction: RelayDirection): void {
    if (!this.flightPlan) return;
    const start = this.toOrbitScreen(this.flightPlan.path[0]);
    const end = direction === 'tangential'
      ? { x: start.x + 96, y: start.y }
      : { x: start.x, y: start.y - 82 };
    this.orbitDirection.lineStyle(4, 0xffdf79, 0.95);
    this.orbitDirection.lineBetween(start.x, start.y, end.x, end.y);
    this.orbitDirection.fillStyle(0xffdf79, 1);
    if (direction === 'tangential') {
      this.orbitDirection.fillTriangle(end.x, end.y, end.x - 14, end.y - 9, end.x - 14, end.y + 9);
    } else {
      this.orbitDirection.fillTriangle(end.x, end.y, end.x - 9, end.y + 14, end.x + 9, end.y + 14);
    }
  }

  private drawOrbitTrail(lastIndex: number, outcome: RelayOutcome): void {
    if (!this.flightPlan) return;
    const color = outcome === 'stable'
      ? 0x64e59a
      : outcome === 'escape' ? 0xffc25e : 0xff756b;
    this.orbitTrail.clear();
    this.orbitTrail.lineStyle(4, color, 0.92);
    const first = this.toOrbitScreen(this.flightPlan.path[0]);
    this.orbitTrail.beginPath();
    this.orbitTrail.moveTo(first.x, first.y);
    for (let index = 1; index <= lastIndex; index += 1) {
      const point = this.toOrbitScreen(this.flightPlan.path[index]);
      this.orbitTrail.lineTo(point.x, point.y);
    }
    this.orbitTrail.strokePath();
  }

  private resolveOrbitOutcome(outcome: RelayOutcome): void {
    if (this.phase !== 'orbit') return;
    if (outcome === 'stable') {
      this.beginStableOrbit();
      return;
    }

    this.phase = 'orbit-result';
    const messages: Record<Exclude<RelayOutcome, 'stable'>, string> = {
      return: '只有向上的速度，没有横向绕行量：引力把卫星沿原路拉回。',
      impact: '方向对了，但横向速度太小：轨迹弯进大气层。',
      escape: '横向速度过大：轨迹不再闭合，卫星飞离地球。',
    };
    this.orbitCaption.setText(messages[outcome]);
    this.objectiveText.setText('观察失败轨迹，返回发射舱调整一个变量');

    if (outcome === 'escape') {
      this.tweens.add({ targets: this.orbitSatellite, alpha: 0, duration: 650 });
    } else {
      this.orbitSatellite.play('relay-satellite-damaged');
      const burst = this.add.sprite(
        this.orbitSatellite.x,
        this.orbitSatellite.y,
        'vfx-impact-coral',
        0,
      ).setScale(1.3).setDepth(30).play('relay-impact');
      burst.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => burst.destroy());
    }

    this.time.delayedCall(2_700, () => this.returnToFacility(false));
    this.publishDebugState();
  }

  private beginStableOrbit(): void {
    this.phase = 'orbit-stable';
    this.stableLoopElapsed = 0;
    this.orbitGlow.lineStyle(5, 0x64e59a, 0.5);
    this.orbitGlow.strokeCircle(
      ORBIT_CENTER.x,
      ORBIT_CENTER.y,
      1.58 * ORBIT_SCALE,
    );
    this.orbitCaption.setText('横向速度让卫星持续下落，却每次都错过地面。');
    this.objectiveText.setText('稳定轨道闭合：正在恢复三段地面通信');

    for (let index = 0; index < 3; index += 1) {
      this.time.delayedCall(600 + index * 720, () => this.activateOrbitSignal(index));
    }
    this.time.delayedCall(3_050, () => this.returnToFacility(true));
    this.publishDebugState();
  }

  private updateStableOrbit(deltaSeconds: number): void {
    if (!this.flightPlan || this.flightPlan.path.length === 0) return;
    this.stableLoopElapsed += deltaSeconds;
    const progress = (this.stableLoopElapsed / 3.2) % 1;
    const index = Math.floor(progress * (this.flightPlan.path.length - 1));
    const point = this.toOrbitScreen(this.flightPlan.path[index]);
    this.orbitSatellite.setPosition(point.x, point.y);
  }

  private activateOrbitSignal(index: number): void {
    const lamp = this.orbitSignalLamps[index];
    if (!lamp) return;
    lamp.setFillStyle(0x43d98a, 1).setStrokeStyle(2, 0xc0ffd5, 1);
    const wave = this.add.sprite(
      this.orbitSatellite.x,
      this.orbitSatellite.y,
      'vfx-communication-wave',
      0,
    ).setScale(1.45).setDepth(30).play('relay-communication-wave');
    wave.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => wave.destroy());
  }

  private returnToFacility(success: boolean): void {
    this.cameras.main.fadeOut(320, 3, 9, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.resetAssemblyCraftVisual();
      if (success) {
        this.airlockOpen = true;
        this.openAirlock();
      }
      this.showFacility();
      this.astronaut.setPosition(success ? 1_000 : 790, FACILITY_FLOOR_Y - 18);
      this.refreshFacilityState();
      this.objectiveText.setText(
        success
          ? '三段通信认证恢复：进入右侧气闸'
          : '轨迹验证失败：调整方向或速度，再次发射',
      );
      if (success) {
        this.showFeedback('通信灯全部点亮，气闸锁已释放。', 0x8ff0b0, 4_000);
      } else {
        this.showFeedback('备用中继卫星已装入组装台，保留你的设置。', 0xffc17a, 3_000);
      }
      this.cameras.main.fadeIn(360, 3, 9, 20);
      this.publishDebugState();
    });
  }

  private resetAssemblyCraftVisual(): void {
    this.assemblySatellite
      .setPosition(0, 3)
      .setScale(1.05)
      .setAngle(0)
      .setAlpha(1)
      .clearTint()
      .play('relay-satellite-idle');
    this.installedCore.setVisible(true);
    this.installedPayload.setVisible(true);
  }

  private openAirlock(): void {
    this.facilitySignalLamps.forEach((lamp, index) => {
      this.time.delayedCall(index * 180, () => (
        lamp.setFillStyle(0x43d98a, 1).setStrokeStyle(2, 0xc0ffd5, 1)
      ));
    });
    this.doorLight.setFillStyle(0x32c879, 1);
    this.doorLabel.setText('OPEN').setColor('#d4ffe2');
    this.tweens.add({
      targets: this.doorLeft,
      x: this.doorLeft.x - 58,
      duration: 650,
      ease: 'Cubic.Out',
    });
    this.tweens.add({
      targets: this.doorRight,
      x: this.doorRight.x + 58,
      duration: 650,
      ease: 'Cubic.Out',
    });
  }

  private completeLevel(): void {
    if (!this.airlockOpen || this.phase === 'complete') return;
    this.phase = 'complete';
    const stars = this.attempts <= 3 ? 3 : this.attempts <= 5 ? 2 : 1;
    new StarManager(new SaveManager(window.localStorage)).awardStars('1-1', stars);
    addCelebrationBurst(this, 640, 280, 120);
    this.showCompletionPanel(stars);
    this.publishDebugState();
  }

  private showCompletionPanel(stars: number): void {
    this.add.rectangle(640, 360, 790, 470, 0x05111d, 0.98)
      .setStrokeStyle(5, 0x63d8a0, 1)
      .setDepth(150);
    this.add.text(640, 172, '轨道通信钥匙 · 已恢复', {
      color: '#a7ffd0',
      fontFamily: 'monospace',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(151);
    this.add.text(640, 224, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, {
      color: '#ffda68',
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
    }).setOrigin(0.5).setDepth(151);
    this.add.text(640, 296, '你没有把卫星“扔得足够高”，而是给了它横向速度。', {
      color: '#d8eef4',
      fontFamily: 'monospace',
      fontSize: '18px',
    }).setOrigin(0.5).setDepth(151);
    this.add.text(640, 342, '横向速度 + 引力 = 持续下落，却不断错过地面', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(151);
    this.add.text(640, 389, `试飞 ${this.attempts} 次 · 7.9 km/s 安全闭合轨道`, {
      color: '#9fbac5',
      fontFamily: 'monospace',
      fontSize: '16px',
    }).setOrigin(0.5).setDepth(151);

    addButton(this, 440, 500, '返回地图', () => this.scene.start('MenuScene'), 220, 56)
      .setDepth(152);
    addButton(this, 700, 500, '再玩一次', () => this.scene.restart(), 220, 56)
      .setDepth(152);
    const next = getNextMapNodeDefinition('1-1');
    if (next?.sceneKey) {
      addButton(
        this,
        960,
        500,
        '下一关',
        () => this.scene.start(next.sceneKey!, { levelId: next.id }),
        220,
        56,
      ).setDepth(152);
    }
  }

  private showFeedback(message: string, color: number, duration = 2_400): void {
    this.feedbackVersion += 1;
    const version = this.feedbackVersion;
    this.feedbackText
      .setText(message)
      .setColor(`#${color.toString(16).padStart(6, '0')}`)
      .setVisible(true)
      .setAlpha(1);
    this.time.delayedCall(duration, () => {
      if (version !== this.feedbackVersion || !this.feedbackText.active) return;
      this.tweens.add({
        targets: this.feedbackText,
        alpha: 0,
        duration: 260,
        onComplete: () => this.feedbackText.setVisible(false).setAlpha(1),
      });
    });
  }

  private toOrbitScreen(point: { x: number; y: number }): { x: number; y: number } {
    return {
      x: ORBIT_CENTER.x + point.x * ORBIT_SCALE,
      y: ORBIT_CENTER.y + point.y * ORBIT_SCALE,
    };
  }

  private publishDebugState(): void {
    if (typeof window === 'undefined') return;
    (window as typeof window & { __orbitRelayDebug?: OrbitRelayDebug }).__orbitRelayDebug = {
      phase: this.phase,
      carriedModule: this.carriedModule,
      coreInstalled: this.coreInstalled,
      payloadInstalled: this.payloadInstalled,
      direction: this.direction,
      speed: this.speed,
      attempts: this.attempts,
      outcome: this.currentOutcome,
      airlockOpen: this.airlockOpen,
    };
  }
}
