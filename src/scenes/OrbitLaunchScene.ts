import * as Phaser from 'phaser';
import {
  OrbitInsertionController,
  predictCoastPath,
  type OrbitControlInput,
  type OrbitFlightStatus,
  type OrbitInsertionConfig,
  type OrbitInsertionSnapshot,
  type OrbitVector,
} from '../game/orbit/OrbitInsertionController';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const WORLD_CENTER = { x: 425, y: 384 };
const WORLD_SCALE = 138;

const ORBIT_CONFIG: OrbitInsertionConfig = {
  gravitationalParameter: 1,
  planetRadius: 1,
  atmosphereRadius: 1.16,
  escapeRadius: 4,
  startPosition: { x: 0, y: -1.16 },
  startVelocity: { x: 0, y: 0 },
  initialOrientationRadians: -Math.PI / 2,
  thrustAcceleration: 1.15,
  turnRateRadiansPerSecond: Phaser.Math.DegToRad(120),
  fuelCapacity: 1,
  fuelBurnRate: 0.12,
  launchGraceSeconds: 0.9,
  stableHoldSeconds: 0.75,
  maximumFlightSeconds: 42,
};

type ScenePhase = 'ready' | 'flight' | 'failure' | 'docking' | 'walk' | 'complete';

interface HoldControl {
  container: Phaser.GameObjects.Container;
  setLabel(label: string): void;
  setActive(active: boolean): void;
}

interface OrbitDebugState {
  phase: ScenePhase;
  snapshot: OrbitInsertionSnapshot;
}

const percentage = (value: number): string => `${Math.round(Phaser.Math.Clamp(value, 0, 1) * 100)}%`;

export class OrbitLaunchScene extends Phaser.Scene {
  private controller = new OrbitInsertionController(ORBIT_CONFIG);
  private phase: ScenePhase = 'ready';
  private attempts = 0;
  private attemptStarted = false;
  private fuelAtSuccess = 0;

  private craft!: Phaser.GameObjects.Sprite;
  private astronaut!: Phaser.GameObjects.Sprite;
  private atmosphere!: Phaser.GameObjects.Image;
  private clouds!: Phaser.GameObjects.Image;
  private station!: Phaser.GameObjects.Container;
  private stationDoor!: Phaser.GameObjects.Rectangle;
  private corridorGraphics!: Phaser.GameObjects.Graphics;

  private currentTrailGraphics!: Phaser.GameObjects.Graphics;
  private historyTrailGraphics!: Phaser.GameObjects.Graphics;
  private predictionGraphics!: Phaser.GameObjects.Graphics;
  private vectorGraphics!: Phaser.GameObjects.Graphics;
  private trail: OrbitVector[] = [];
  private previousTrail: OrbitVector[] = [];
  private trailSampleElapsed = 0;
  private predictionElapsed = 0;

  private altitudeText!: Phaser.GameObjects.Text;
  private verticalSpeedText!: Phaser.GameObjects.Text;
  private tangentialSpeedText!: Phaser.GameObjects.Text;
  private gravityText!: Phaser.GameObjects.Text;
  private periapsisText!: Phaser.GameObjects.Text;
  private fuelText!: Phaser.GameObjects.Text;
  private stateText!: Phaser.GameObjects.Text;
  private taskText!: Phaser.GameObjects.Text;
  private attemptsText!: Phaser.GameObjects.Text;
  private fuelBar!: Phaser.GameObjects.Rectangle;
  private stableBar!: Phaser.GameObjects.Rectangle;

  private rotateLeft = false;
  private rotateRight = false;
  private thrust = false;
  private leftControl!: HoldControl;
  private thrustControl!: HoldControl;
  private rightControl!: HoldControl;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'OrbitLaunchScene' });
  }

  create(): void {
    this.controller = new OrbitInsertionController(ORBIT_CONFIG);
    this.phase = 'ready';
    this.attempts = 0;
    this.attemptStarted = false;
    this.trail = [];
    this.previousTrail = [];

    this.createBackground();
    this.createWorld();
    this.createTelemetryPanel();
    this.createControls();
    this.createAnimations();
    this.createInput();
    this.applySnapshot(this.controller.snapshot());
    this.publishDebugState();

    this.input.on('pointerup', () => this.releasePointerControls());
    this.input.keyboard?.on('keydown-R', () => {
      if (this.phase === 'failure') this.resetFlight();
    });

    console.info('[OrbitLaunch] phase=ready');
  }

  update(_: number, deltaMilliseconds: number): void {
    if (this.phase === 'walk') {
      this.updateWalk(deltaMilliseconds / 1_000);
      return;
    }
    if (this.phase !== 'ready' && this.phase !== 'flight') return;

    const keyboardLeft = this.cursors.left.isDown || this.keyA.isDown;
    const keyboardRight = this.cursors.right.isDown || this.keyD.isDown;
    const input: OrbitControlInput = {
      turn: (keyboardRight || this.rotateRight) && !(keyboardLeft || this.rotateLeft)
        ? 1
        : (keyboardLeft || this.rotateLeft) && !(keyboardRight || this.rotateRight) ? -1 : 0,
      thrust: this.keySpace.isDown || this.thrust,
    };

    let remaining = Math.min(deltaMilliseconds / 1_000, 0.08);
    let snapshot = this.controller.snapshot();
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      snapshot = this.controller.step(step, input);
      remaining -= step;
    }

    if (!this.attemptStarted && snapshot.status === 'flight') {
      this.attemptStarted = true;
      this.attempts += 1;
      this.attemptsText.setText(`发射次数 ${this.attempts}`);
      this.phase = 'flight';
      console.info(`[OrbitLaunch] attempt=${this.attempts} status=flight`);
    }

    this.recordTrail(snapshot, deltaMilliseconds / 1_000);
    this.applySnapshot(snapshot);
    this.publishDebugState(snapshot);
    this.handleFlightStatus(snapshot.status, snapshot);
  }

  private createBackground(): void {
    this.cameras.main.setBackgroundColor(0x030b18);
    ['far', 'mid'].forEach((layer, index) => {
      this.add.image(640, 360, `l03-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-20 + index);
    });
    this.add.image(640, 360, 'l03-background-near')
      .setDisplaySize(1_280, 720)
      .setAlpha(0.82)
      .setDepth(14);

    this.add.rectangle(0, 0, 1_280, 78, 0x030914, 0.94)
      .setOrigin(0)
      .setDepth(20);
    this.add.text(34, 15, 'L03 · 轨道插入', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '28px',
      fontStyle: 'bold',
    }).setDepth(21);
    this.taskText = this.add.text(34, 49, '有限燃料：先离开地面，再积累足够的绕行速度', {
      color: '#bfe5f2',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
    }).setDepth(21);
    addButton(this, 1_187, 38, '返回地图', () => this.scene.start('MenuScene'), 145, 42)
      .setDepth(22);
  }

  private createWorld(): void {
    const orbitGuides = this.add.graphics().setDepth(-1);
    orbitGuides.lineStyle(2, 0xff735f, 0.4);
    orbitGuides.strokeCircle(
      WORLD_CENTER.x,
      WORLD_CENTER.y,
      ORBIT_CONFIG.atmosphereRadius * WORLD_SCALE,
    );
    orbitGuides.lineStyle(2, 0x63d8ee, 0.22);
    orbitGuides.strokeCircle(WORLD_CENTER.x, WORLD_CENTER.y, 1.5 * WORLD_SCALE);

    ['body', 'clouds', 'highlight'].forEach((layer, index) => {
      const image = this.add.image(WORLD_CENTER.x, WORLD_CENTER.y, `l03-earth-${layer}`)
        .setDisplaySize(WORLD_SCALE * 2, WORLD_SCALE * 2)
        .setDepth(index);
      if (layer === 'clouds') this.clouds = image;
    });
    this.atmosphere = this.add.image(
      WORLD_CENTER.x,
      WORLD_CENTER.y,
      'l03-earth-atmosphere-danger',
    )
      .setDisplaySize(
        ORBIT_CONFIG.atmosphereRadius * WORLD_SCALE * 2,
        ORBIT_CONFIG.atmosphereRadius * WORLD_SCALE * 2,
      )
      .setAlpha(0.32)
      .setDepth(-1);
    this.tweens.add({
      targets: this.clouds,
      angle: 360,
      duration: 80_000,
      repeat: -1,
    });

    this.historyTrailGraphics = this.add.graphics().setDepth(5);
    this.currentTrailGraphics = this.add.graphics().setDepth(6);
    this.predictionGraphics = this.add.graphics().setDepth(5);
    this.vectorGraphics = this.add.graphics().setDepth(9);
    this.corridorGraphics = this.add.graphics().setDepth(11).setVisible(false);

    this.station = this.createStation(1.54);
    this.craft = this.add.sprite(0, 0, 'l03-communication-satellite', 0)
      .setScale(0.88)
      .setDepth(8);
    this.astronaut = this.add.sprite(0, 0, 'astronaut-idle', 0)
      .setScale(1.05)
      .setDepth(13)
      .setVisible(false);
  }

  private createStation(radius: number): Phaser.GameObjects.Container {
    const position = this.toScreen({ x: radius, y: 0 });
    const body = this.add.rectangle(0, 0, 114, 42, 0x102c47, 1)
      .setStrokeStyle(3, 0x5fd4ea, 0.9);
    const dockingRing = this.add.circle(-68, 0, 24, 0x0a1727, 0.95)
      .setStrokeStyle(4, 0xffd66b, 0.9);
    const windowA = this.add.rectangle(4, 0, 25, 13, 0x74e8ff, 0.85);
    const windowB = this.add.rectangle(38, 0, 15, 13, 0xff7e69, 0.78);
    const label = this.add.text(0, -41, '目标空间站', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(position.x, position.y, [
      dockingRing,
      body,
      windowA,
      windowB,
      label,
    ]).setDepth(7);
  }

  private createTelemetryPanel(): void {
    this.add.rectangle(1_050, 357, 392, 514, 0x061426, 0.96)
      .setStrokeStyle(3, 0x317a96, 0.92)
      .setDepth(20);
    this.add.text(882, 112, '飞行控制台', {
      color: '#8fe8ff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
    }).setDepth(21);
    this.attemptsText = this.add.text(1_194, 116, '发射次数 0', {
      color: '#9db9c7',
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
    }).setOrigin(1, 0).setDepth(21);

    const labels = [
      ['高度', 166],
      ['向上速度', 213],
      ['绕行速度', 260],
      ['引力加速度', 307],
      ['轨道最低点', 354],
      ['燃料', 417],
    ] as const;
    labels.forEach(([label, y]) => {
      this.add.text(884, y, label, {
        color: '#7fa5b8',
        fontFamily: 'Arial, sans-serif',
        fontSize: '15px',
      }).setDepth(21);
    });

    const valueStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      color: '#eaf8ff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
    };
    this.altitudeText = this.add.text(1_185, 160, '0 km', valueStyle).setOrigin(1, 0).setDepth(21);
    this.verticalSpeedText = this.add.text(1_185, 207, '0 m/s', valueStyle).setOrigin(1, 0).setDepth(21);
    this.tangentialSpeedText = this.add.text(1_185, 254, '0 km/s', valueStyle).setOrigin(1, 0).setDepth(21);
    this.gravityText = this.add.text(1_185, 301, '9.8 m/s²', valueStyle).setOrigin(1, 0).setDepth(21);
    this.periapsisText = this.add.text(1_185, 348, '尚未形成', valueStyle).setOrigin(1, 0).setDepth(21);
    this.fuelText = this.add.text(1_185, 411, '100%', valueStyle).setOrigin(1, 0).setDepth(21);

    this.add.rectangle(1_033, 455, 302, 18, 0x132b3d, 1)
      .setStrokeStyle(2, 0x315b70, 0.9)
      .setDepth(21);
    this.fuelBar = this.add.rectangle(883, 455, 300, 14, 0x62dce8, 1)
      .setOrigin(0, 0.5)
      .setDepth(22);
    this.add.text(884, 483, '安全轨道确认', {
      color: '#7fa5b8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
    }).setDepth(21);
    this.add.rectangle(1_033, 516, 302, 12, 0x132b3d, 1)
      .setStrokeStyle(1, 0x315b70, 0.8)
      .setDepth(21);
    this.stableBar = this.add.rectangle(883, 516, 300, 8, 0x6ee39f, 1)
      .setOrigin(0, 0.5)
      .setDepth(22);
    this.stateText = this.add.text(1_050, 555, '按住点火离开发射台', {
      color: '#ffe8a1',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 330 },
    }).setOrigin(0.5, 0).setDepth(21);
  }

  private createControls(): void {
    this.leftControl = this.createHoldControl(905, 652, 'A / ← 左转', (active) => {
      this.rotateLeft = active;
    }, 142);
    this.thrustControl = this.createHoldControl(1_050, 652, 'SPACE 点火', (active) => {
      this.thrust = active;
    }, 142);
    this.rightControl = this.createHoldControl(1_195, 652, '右转 → / D', (active) => {
      this.rotateRight = active;
    }, 142);
  }

  private createHoldControl(
    x: number,
    y: number,
    label: string,
    onChange: (active: boolean) => void,
    width: number,
  ): HoldControl {
    const background = this.add.rectangle(0, 0, width, 48, 0x12334b, 0.98)
      .setStrokeStyle(2, 0x68cfe7, 0.9);
    const text = this.add.text(0, 0, label, {
      color: '#eaf8ff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const container = this.add.container(x, y, [background, text])
      .setSize(width, 48)
      .setInteractive({ useHandCursor: true })
      .setDepth(24);
    let enabled = true;
    const setPressed = (pressed: boolean): void => {
      if (!enabled) return;
      background.setFillStyle(pressed ? 0x2e728a : 0x12334b, 0.98);
      container.setScale(pressed ? 0.97 : 1);
      onChange(pressed);
    };
    container.on('pointerdown', () => setPressed(true));
    container.on('pointerup', () => setPressed(false));
    container.on('pointerout', () => setPressed(false));

    return {
      container,
      setLabel(nextLabel: string) {
        text.setText(nextLabel);
      },
      setActive(active: boolean) {
        enabled = active;
        background.setAlpha(active ? 1 : 0.45);
        text.setAlpha(active ? 1 : 0.55);
        if (!active) {
          onChange(false);
          container.disableInteractive();
        } else {
          container.setInteractive({ useHandCursor: true });
        }
      },
    };
  }

  private createAnimations(): void {
    if (!this.anims.exists('l03-craft-idle')) {
      this.anims.create({
        key: 'l03-craft-idle',
        frames: this.anims.generateFrameNumbers('l03-communication-satellite', { start: 0, end: 3 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!this.anims.exists('l03-craft-thrust')) {
      this.anims.create({
        key: 'l03-craft-thrust',
        frames: this.anims.generateFrameNumbers('l03-communication-satellite', { start: 4, end: 7 }),
        frameRate: 11,
        repeat: -1,
      });
    }
    if (!this.anims.exists('l03-craft-damaged')) {
      this.anims.create({
        key: 'l03-craft-damaged',
        frames: this.anims.generateFrameNumbers('l03-communication-satellite', { start: 8, end: 11 }),
        frameRate: 8,
        repeat: -1,
      });
    }
    if (!this.anims.exists('astronaut-orbit-idle')) {
      this.anims.create({
        key: 'astronaut-orbit-idle',
        frames: this.anims.generateFrameNumbers('astronaut-idle', { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      });
    }
    this.craft.play('l03-craft-idle');
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error('OrbitLaunchScene requires keyboard input');
    }
    this.cursors = keyboard.createCursorKeys();
    this.keyA = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keySpace = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
  }

  private recordTrail(snapshot: OrbitInsertionSnapshot, deltaSeconds: number): void {
    if (snapshot.status === 'ready') return;
    this.trailSampleElapsed += deltaSeconds;
    if (this.trailSampleElapsed < 0.035) return;
    this.trailSampleElapsed = 0;
    this.trail.push({ ...snapshot.position });
    if (this.trail.length > 900) this.trail.shift();
    this.drawTrail(this.currentTrailGraphics, this.trail, 0x6ee5f5, 0.9, 2);
  }

  private applySnapshot(snapshot: OrbitInsertionSnapshot): void {
    const screenPosition = this.toScreen(snapshot.position);
    this.craft.setPosition(screenPosition.x, screenPosition.y);
    this.craft.setRotation(snapshot.orientationRadians);
    this.craft.setVisible(this.phase !== 'walk' && this.phase !== 'complete');

    const desiredAnimation = snapshot.thrusting
      ? 'l03-craft-thrust'
      : snapshot.status === 'impact' ? 'l03-craft-damaged' : 'l03-craft-idle';
    if (this.craft.anims.currentAnim?.key !== desiredAnimation) this.craft.play(desiredAnimation);

    const telemetry = snapshot.telemetry;
    const altitudeKilometres = Math.max(-20, telemetry.altitude * 160);
    const radialMetresPerSecond = telemetry.radialSpeed * 1_000;
    const tangentialKilometresPerSecond = telemetry.tangentialSpeed * 7.9;
    const gravity = telemetry.gravityAcceleration * 9.8;
    this.altitudeText.setText(`${altitudeKilometres.toFixed(0)} km`);
    this.verticalSpeedText
      .setText(`${radialMetresPerSecond >= 0 ? '↑' : '↓'} ${Math.abs(radialMetresPerSecond).toFixed(0)} m/s`)
      .setColor(radialMetresPerSecond >= 0 ? '#9be7ff' : '#ffaf91');
    this.tangentialSpeedText.setText(`${tangentialKilometresPerSecond.toFixed(1)} km/s`);
    this.gravityText.setText(`${gravity.toFixed(1)} m/s²`);

    if (telemetry.periapsisRadius === null) {
      this.periapsisText.setText(telemetry.specificEnergy >= 0 ? '开放轨迹' : '尚未形成')
        .setColor(telemetry.specificEnergy >= 0 ? '#ffaf91' : '#eaf8ff');
    } else {
      const periapsisAltitude = (telemetry.periapsisRadius - ORBIT_CONFIG.planetRadius) * 160;
      this.periapsisText
        .setText(`${periapsisAltitude.toFixed(0)} km`)
        .setColor(telemetry.safeOrbit ? '#82e6a3' : '#ffaf91');
    }

    const fuelRatio = snapshot.fuel / ORBIT_CONFIG.fuelCapacity;
    this.fuelText.setText(percentage(fuelRatio));
    this.fuelBar.setDisplaySize(300 * fuelRatio, 14)
      .setFillStyle(fuelRatio > 0.25 ? 0x62dce8 : 0xff826b, 1);
    const stableRatio = snapshot.telemetry.safeOrbit
      ? snapshot.stableSeconds / ORBIT_CONFIG.stableHoldSeconds
      : 0;
    this.stableBar.setDisplaySize(300 * Phaser.Math.Clamp(stableRatio, 0, 1), 8);

    this.drawVectors(snapshot);
    this.predictionElapsed += 1 / 60;
    if (this.predictionElapsed >= 0.08 || snapshot.status === 'ready') {
      this.predictionElapsed = 0;
      this.drawPrediction(snapshot);
    }
    this.updateStatusText(snapshot);
  }

  private drawVectors(snapshot: OrbitInsertionSnapshot): void {
    this.vectorGraphics.clear();
    if (this.phase !== 'ready' && this.phase !== 'flight') return;
    const position = this.toScreen(snapshot.position);
    const radius = Math.max(0.000_001, Math.hypot(snapshot.position.x, snapshot.position.y));
    const gravityDirection = {
      x: -snapshot.position.x / radius,
      y: -snapshot.position.y / radius,
    };
    this.vectorGraphics.lineStyle(4, 0xff7566, 0.9);
    this.vectorGraphics.lineBetween(
      position.x,
      position.y,
      position.x + gravityDirection.x * 44,
      position.y + gravityDirection.y * 44,
    );
    this.vectorGraphics.fillStyle(0xff7566, 1);
    this.vectorGraphics.fillCircle(
      position.x + gravityDirection.x * 44,
      position.y + gravityDirection.y * 44,
      4,
    );

    const speed = Math.hypot(snapshot.velocity.x, snapshot.velocity.y);
    if (speed > 0.02) {
      const speedScale = Math.min(78, 34 + speed * 34);
      this.vectorGraphics.lineStyle(4, 0x6fe8ff, 0.95);
      this.vectorGraphics.lineBetween(
        position.x,
        position.y,
        position.x + (snapshot.velocity.x / speed) * speedScale,
        position.y + (snapshot.velocity.y / speed) * speedScale,
      );
      this.vectorGraphics.fillStyle(0x6fe8ff, 1);
      this.vectorGraphics.fillCircle(
        position.x + (snapshot.velocity.x / speed) * speedScale,
        position.y + (snapshot.velocity.y / speed) * speedScale,
        4,
      );
    }
  }

  private drawPrediction(snapshot: OrbitInsertionSnapshot): void {
    this.predictionGraphics.clear();
    if (snapshot.status === 'ready' || this.phase !== 'flight') return;
    const path = predictCoastPath(snapshot, ORBIT_CONFIG, 680, 0.016);
    const safe = snapshot.telemetry.safeOrbit;
    this.drawTrail(
      this.predictionGraphics,
      path,
      safe ? 0x6ee39f : 0xffc960,
      0.52,
      2,
      true,
    );
  }

  private drawTrail(
    graphics: Phaser.GameObjects.Graphics,
    points: readonly OrbitVector[],
    color: number,
    alpha: number,
    width: number,
    dashed = false,
  ): void {
    graphics.clear();
    if (points.length < 2) return;
    graphics.lineStyle(width, color, alpha);
    let drawing = true;
    points.forEach((point, index) => {
      const screen = this.toScreen(point);
      if (index === 0 || (dashed && index % 8 === 0)) {
        graphics.moveTo(screen.x, screen.y);
        drawing = true;
      } else if (!dashed || drawing) {
        graphics.lineTo(screen.x, screen.y);
      }
      if (dashed && index % 8 === 4) drawing = false;
    });
    graphics.strokePath();
  }

  private updateStatusText(snapshot: OrbitInsertionSnapshot): void {
    if (this.phase === 'failure' || this.phase === 'docking' || this.phase === 'walk') return;
    if (snapshot.status === 'ready') {
      this.stateText.setText('按住点火起飞\n随后逐渐向右转，增加绕行速度').setColor('#ffe8a1');
      return;
    }
    if (snapshot.telemetry.safeOrbit) {
      this.stateText
        .setText(snapshot.thrusting ? '轨道已经安全\n松开点火，让轨迹稳定下来' : '安全轨道确认中…')
        .setColor('#82e6a3');
      return;
    }
    if (snapshot.telemetry.altitude < 0.18) {
      this.stateText.setText('仍在红色危险层\n保持向外推力').setColor('#ffbd87');
      return;
    }
    if (snapshot.telemetry.tangentialSpeed < 0.52) {
      this.stateText.setText('高度正在增加\n但绕行速度仍然不足').setColor('#ffe8a1');
      return;
    }
    if (snapshot.telemetry.periapsisRadius !== null) {
      this.stateText.setText('轨道最低点仍穿过危险层\n继续改变速度方向').setColor('#ffbd87');
      return;
    }
    this.stateText.setText('轨迹尚未闭合\n注意燃料和蓝色速度箭头').setColor('#ffe8a1');
  }

  private handleFlightStatus(
    status: OrbitFlightStatus,
    snapshot: OrbitInsertionSnapshot,
  ): void {
    if (status === 'stable' && this.phase === 'flight') {
      this.fuelAtSuccess = snapshot.fuel;
      this.startDocking(snapshot);
      return;
    }
    if (
      (status === 'impact' || status === 'escape' || status === 'stranded')
      && this.phase === 'flight'
    ) {
      this.failFlight(status);
    }
  }

  private failFlight(status: Extract<OrbitFlightStatus, 'impact' | 'escape' | 'stranded'>): void {
    this.phase = 'failure';
    this.previousTrail = this.trail.map((point) => ({ ...point }));
    this.drawTrail(this.historyTrailGraphics, this.previousTrail, 0xff735f, 0.55, 2);
    this.predictionGraphics.clear();
    this.vectorGraphics.clear();
    this.leftControl.setActive(false);
    this.thrustControl.setActive(false);
    this.rightControl.setActive(false);
    this.craft.play(status === 'impact' ? 'l03-craft-damaged' : 'l03-craft-idle');

    const message = status === 'impact'
      ? '轨道最低点进入地面：飞得高不等于能绕行。'
      : status === 'escape'
        ? '速度过高，轨迹已经打开并离开星球。'
        : '燃料与时间已经耗尽，当前轨道仍不安全。';
    this.stateText.setText(`${message}\n按 R 或点击下方按钮重试`).setColor('#ff9f88');
    this.taskText.setText('失败轨迹已保留：下一次只改变转向时机或点火时间');
    addButton(this, 1_050, 606, '重新发射  R', () => this.resetFlight(), 210, 46)
      .setName('orbit-retry-button')
      .setDepth(25);
    const snapshot = this.controller.snapshot();
    console.info(
      `[OrbitLaunch] attempt=${this.attempts} status=${status}`
      + ` elapsed=${snapshot.elapsedSeconds.toFixed(2)}`
      + ` fuel=${snapshot.fuel.toFixed(3)}`
      + ` periapsis=${snapshot.telemetry.periapsisRadius?.toFixed(3) ?? 'open'}`,
    );
  }

  private resetFlight(): void {
    this.children.getByName('orbit-retry-button')?.destroy();
    this.controller.reset();
    this.phase = 'ready';
    this.attemptStarted = false;
    this.trail = [];
    this.currentTrailGraphics.clear();
    this.predictionGraphics.clear();
    this.vectorGraphics.clear();
    this.leftControl.setActive(true);
    this.thrustControl.setActive(true);
    this.rightControl.setActive(true);
    this.releasePointerControls();
    this.taskText.setText('有限燃料：先离开地面，再积累足够的绕行速度');
    this.applySnapshot(this.controller.snapshot());
    this.publishDebugState();
    console.info('[OrbitLaunch] phase=ready');
  }

  private startDocking(snapshot: OrbitInsertionSnapshot): void {
    this.phase = 'docking';
    this.releasePointerControls();
    this.leftControl.setActive(false);
    this.thrustControl.setActive(false);
    this.rightControl.setActive(false);
    this.predictionGraphics.clear();
    this.vectorGraphics.clear();
    this.currentTrailGraphics.clear();
    const completedOrbit = predictCoastPath(snapshot, ORBIT_CONFIG, 1_100, 0.012);
    this.drawTrail(this.historyTrailGraphics, completedOrbit, 0x6ee39f, 0.92, 3);
    this.stateText.setText('轨道闭合 · 最低点安全\n空间站正在捕获轨道舱').setColor('#82e6a3');
    this.taskText.setText('你没有逃离引力，而是利用引力持续绕行');

    const dockPosition = { x: this.station.x - 66, y: this.station.y };
    this.tweens.add({
      targets: this.craft,
      x: dockPosition.x,
      y: dockPosition.y,
      rotation: 0,
      duration: 1_150,
      ease: 'Sine.InOut',
      onComplete: () => this.enterStation(),
    });
    console.info(`[OrbitLaunch] attempt=${this.attempts} status=stable fuel=${this.fuelAtSuccess.toFixed(3)}`);
    this.publishDebugState();
  }

  private enterStation(): void {
    this.phase = 'walk';
    this.craft.setVisible(false);
    this.station.setVisible(false);
    this.atmosphere.setAlpha(0.14);
    this.corridorGraphics.setVisible(true);
    this.corridorGraphics.fillStyle(0x071525, 0.96);
    this.corridorGraphics.fillRect(130, 510, 690, 120);
    this.corridorGraphics.fillStyle(0x203b51, 1);
    this.corridorGraphics.fillRect(130, 606, 690, 24);
    this.corridorGraphics.lineStyle(3, 0x64d6e8, 0.8);
    this.corridorGraphics.strokeRect(130, 510, 690, 120);
    for (let x = 160; x < 780; x += 72) {
      this.corridorGraphics.fillStyle(0x18344c, 1);
      this.corridorGraphics.fillRect(x, 525, 42, 10);
    }
    this.stationDoor = this.add.rectangle(775, 548, 72, 116, 0x12314a, 1)
      .setStrokeStyle(4, 0xffd66b, 0.95)
      .setDepth(12);
    this.add.rectangle(775, 548, 38, 80, 0x071a2d, 1).setDepth(12);
    this.add.text(775, 485, '出口气闸', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(13);

    this.astronaut.setPosition(210, 572).setVisible(true).play('astronaut-orbit-idle');
    this.taskText.setText('对接完成：离开轨道舱，亲自走进出口气闸');
    this.stateText.setText('轨道是抵达空间站的道路\n使用 A/D 或方向键走进气闸').setColor('#82e6a3');
    this.leftControl.setActive(true);
    this.rightControl.setActive(true);
    this.leftControl.setLabel('A / ← 向左');
    this.rightControl.setLabel('向右 → / D');
    this.thrustControl.setLabel('已经对接');
    console.info('[OrbitLaunch] phase=walk');
    this.publishDebugState();
  }

  private updateWalk(deltaSeconds: number): void {
    const goLeft = this.cursors.left.isDown || this.keyA.isDown || this.rotateLeft;
    const goRight = this.cursors.right.isDown || this.keyD.isDown || this.rotateRight;
    const direction = goRight && !goLeft ? 1 : goLeft && !goRight ? -1 : 0;
    this.astronaut.x = Phaser.Math.Clamp(
      this.astronaut.x + direction * 180 * deltaSeconds,
      175,
      748,
    );
    this.astronaut.setFlipX(direction < 0);
    if (direction !== 0) {
      this.astronaut.y = 572 + Math.sin(this.time.now / 90) * 2;
    }
    if (this.astronaut.x >= 735) this.completeLevel();
  }

  private completeLevel(): void {
    if (this.phase === 'complete') return;
    this.phase = 'complete';
    this.releasePointerControls();
    this.leftControl.setActive(false);
    this.thrustControl.setActive(false);
    this.rightControl.setActive(false);
    this.stationDoor.setFillStyle(0x1f795e, 1);

    const earnedStars = this.attempts <= 1 && this.fuelAtSuccess >= 0.72
      ? 3
      : this.attempts <= 3 ? 2 : 1;
    new StarManager(new SaveManager(window.localStorage)).awardStars('2-1', earnedStars);

    this.add.rectangle(640, 360, 1_280, 720, 0x010712, 0.72).setDepth(39);
    this.add.rectangle(640, 340, 760, 430, 0x0a1c30, 0.99)
      .setStrokeStyle(3, 0xf1cf68)
      .setDepth(40);
    addCelebrationBurst(this, 640, 190, 44);
    this.add.text(640, 255, '轨道插入完成', {
      color: '#ffe39a',
      fontFamily: 'Arial, sans-serif',
      fontSize: '31px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 305, `${'★'.repeat(earnedStars)}${'☆'.repeat(3 - earnedStars)}`, {
      color: '#ffd75e',
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 370, '我发现：进入轨道不是一直向上飞，而是向前快到不断错过地面。', {
      color: '#e8f5fa',
      fontFamily: 'Arial, sans-serif',
      fontSize: '21px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 650 },
    }).setOrigin(0.5).setDepth(45);
    this.add.text(640, 430, '蓝色箭头代表速度，红色箭头代表始终指向星球的引力。你刚才积累的“绕行速度”，正式名称叫切向速度。', {
      color: '#a9d8e8',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: 640 },
    }).setOrigin(0.5).setDepth(45);
    const nextLevel = getNextMapNodeDefinition('2-1');
    addButton(this, 435, 515, '再来一次', () => this.scene.restart(), 170, 48).setDepth(46);
    addButton(this, 640, 515, '返回地图', () => this.scene.start('MenuScene'), 170, 48).setDepth(46);
    addButton(this, 845, 515, '下一关', () => {
      if (nextLevel?.sceneKey) {
        this.scene.start(nextLevel.sceneKey, { levelId: nextLevel.id });
      } else {
        this.scene.start('MenuScene');
      }
    }, 170, 48).setDepth(46);
    console.info(`[OrbitLaunch] status=complete stars=${earnedStars}`);
    this.publishDebugState();
  }

  private releasePointerControls(): void {
    this.rotateLeft = false;
    this.rotateRight = false;
    this.thrust = false;
  }

  private toScreen(vector: OrbitVector): OrbitVector {
    return {
      x: WORLD_CENTER.x + vector.x * WORLD_SCALE,
      y: WORLD_CENTER.y + vector.y * WORLD_SCALE,
    };
  }

  private publishDebugState(snapshot = this.controller.snapshot()): void {
    const buildMeta = import.meta as ImportMeta & { env?: { DEV?: boolean } };
    if (!buildMeta.env?.DEV) return;
    const debugGlobal = globalThis as typeof globalThis & {
      __orbitDebugState?: OrbitDebugState;
    };
    debugGlobal.__orbitDebugState = {
      phase: this.phase,
      snapshot,
    };
  }
}
