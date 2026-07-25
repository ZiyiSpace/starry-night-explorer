import * as Phaser from 'phaser';
import {
  GravityFacilityController,
  type GravityMode,
} from '../game/gravityFacility/GravityFacilityController';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { getNextMapNodeDefinition } from '../map/MapNode';
import { addCelebrationBurst } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

const FLOOR_Y = 610;
const PLAYER_HALF_WIDTH = 14;
const PLAYER_HALF_HEIGHT = 24;
const MOVE_SPEED = 230;
const JUMP_SPEED = 400;
const GATE_X = 900;
const UPPER_FUSE = { x: 420, y: 292 };
const LOWER_FUSE = { x: 1_035, y: 566 };
const CONSOLE_X = 660;
const EXIT_X = 1_190;

const GRAVITY: Record<GravityMode, number> = {
  earth: 980,
  mars: 370,
  moon: 162,
};

const MODE_LABEL: Record<GravityMode, string> = {
  earth: '地球 1.00g',
  mars: '火星 0.38g',
  moon: '月球 0.16g',
};

interface GravityButtonView {
  root: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
}

export class GravityLabScene extends Phaser.Scene {
  private controller = new GravityFacilityController();
  private player!: Phaser.GameObjects.Sprite;
  private playerX = 150;
  private playerY = FLOOR_Y - PLAYER_HALF_HEIGHT;
  private verticalSpeed = 0;
  private onGround = true;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyE?: Phaser.Input.Keyboard.Key;
  private upperFuse!: Phaser.GameObjects.Sprite;
  private lowerFuse!: Phaser.GameObjects.Sprite;
  private gate!: Phaser.GameObjects.Container;
  private gatePanel!: Phaser.GameObjects.Rectangle;
  private plate!: Phaser.GameObjects.Rectangle;
  private counterweight!: Phaser.GameObjects.Container;
  private pressurePlateArt!: Phaser.GameObjects.Sprite;
  private counterweightArt!: Phaser.GameObjects.Image;
  private gateArt!: Phaser.GameObjects.Sprite;
  private gravityConsoleArt!: Phaser.GameObjects.Sprite;
  private fuseConsoleArt!: Phaser.GameObjects.Sprite;
  private exitDoorArt!: Phaser.GameObjects.Sprite;
  private exitCore!: Phaser.GameObjects.Rectangle;
  private consoleCore!: Phaser.GameObjects.Rectangle;
  private objectiveText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private modeText!: Phaser.GameObjects.Text;
  private switchText!: Phaser.GameObjects.Text;
  private gravityButtons = {} as Record<GravityMode, GravityButtonView>;
  private completionShown = false;

  constructor() {
    super({ key: 'GravityLabScene' });
  }

  create(): void {
    this.controller = new GravityFacilityController();
    this.playerX = 150;
    this.playerY = FLOOR_Y - PLAYER_HALF_HEIGHT;
    this.verticalSpeed = 0;
    this.onGround = true;
    this.completionShown = false;

    this.createFacility();
    this.createHud();
    this.player = this.createAstronaut(this.playerX, this.playerY);
    this.bindInput();
    this.syncFacilityViews();
    this.setStatus('设施断电。先观察房间里的两枚保险丝和被封锁的出口。', '#dcecff');
  }

  update(_time: number, delta: number): void {
    const state = this.controller.snapshot();
    if (state.completed || !this.player?.active) return;

    const dt = Math.min(delta, 34) / 1_000;
    const moveLeft = Boolean(this.cursors?.left.isDown || this.keyA?.isDown);
    const moveRight = Boolean(this.cursors?.right.isDown || this.keyD?.isDown);
    const direction = Number(moveRight) - Number(moveLeft);
    const previousX = this.playerX;

    this.playerX += direction * MOVE_SPEED * dt;
    this.playerX = Phaser.Math.Clamp(this.playerX, 28, 1_252);
    this.resolveGateCollision(previousX);

    if (direction !== 0) {
      this.player.setFlipX(direction < 0);
    }

    if (this.cursors?.space && Phaser.Input.Keyboard.JustDown(this.cursors.space) && this.onGround) {
      this.verticalSpeed = -JUMP_SPEED;
      this.onGround = false;
      this.setStatus(this.jumpObservation(state.gravityMode), '#8fe8ff');
    }

    this.verticalSpeed += GRAVITY[state.gravityMode] * dt;
    this.playerY += this.verticalSpeed * dt;
    if (this.playerY >= FLOOR_Y - PLAYER_HALF_HEIGHT) {
      this.playerY = FLOOR_Y - PLAYER_HALF_HEIGHT;
      this.verticalSpeed = 0;
      this.onGround = true;
    }
    this.player.setPosition(this.playerX, this.playerY);
    const playerAnimation = !this.onGround
      ? this.verticalSpeed < -70 ? 'astronaut-actions-rise' : 'astronaut-actions-float'
      : direction !== 0 ? 'astronaut-actions-walk' : 'astronaut-actions-idle';
    if (this.player.anims.currentAnim?.key !== playerAnimation) {
      this.player.play(playerAnimation);
    }

    this.tryCollectFuses();
    if (this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.tryInteract();
    }
    this.tryReachExit();
  }

  private createFacility(): void {
    this.createFacilityBackground();
    this.add.rectangle(0, 0, 1_280, 720, 0x07111f, 0.12).setOrigin(0);
    this.add.rectangle(0, 84, 1_280, 536, 0x0b1d30, 0.2).setOrigin(0);

    for (let index = 0; index < 13; index += 1) {
      const x = index * 104;
      this.add.rectangle(x, 91, 2, 514, 0x17364b, 0.5).setOrigin(0);
    }
    for (let index = 0; index < 6; index += 1) {
      const y = 130 + index * 88;
      this.add.rectangle(0, y, 1_280, 2, 0x17364b, 0.42).setOrigin(0);
    }

    this.add.rectangle(0, FLOOR_Y, 1_280, 110, 0x101a27).setOrigin(0);
    this.add.rectangle(0, FLOOR_Y, 1_280, 7, 0x47758a).setOrigin(0);
    for (let x = 0; x < 1_280; x += 64) {
      this.add.rectangle(x + 3, 628, 56, 7, 0x1f3342).setOrigin(0);
      this.add.rectangle(x + 3, 655, 38, 5, 0x192a37).setOrigin(0);
    }

    this.createUpperChamber();
    this.createPowerConsole();
    this.createPressureGate();
    this.createExit();
    this.upperFuse = this.createFuse(UPPER_FUSE.x, UPPER_FUSE.y, 'A');
    this.lowerFuse = this.createFuse(LOWER_FUSE.x, LOWER_FUSE.y, 'B');
  }

  private createFacilityBackground(): void {
    ['far', 'mid', 'near', 'fx-mask'].forEach((layer, index) => {
      const image = this.add.image(640, 360, `l02-background-${layer}`)
        .setDisplaySize(1_280, 720)
        .setDepth(-10 + index)
        .setAlpha(layer === 'fx-mask' ? 0.5 : 1);
      if (layer !== 'far') {
        this.tweens.add({
          targets: image,
          x: 640 + (index % 2 === 0 ? 3 : -3),
          duration: 13_000 + index * 900,
          ease: 'Sine.InOut',
          yoyo: true,
          repeat: -1,
        });
      }
    });
  }

  private createUpperChamber(): void {
    const platformFrames = [0, 1, 1, 1, 1, 2];
    platformFrames.forEach((frame, index) => {
      this.add.sprite(346 + index * 32, 350, 'l02-facility-tiles', frame).setDepth(5);
    });
  }

  private createPowerConsole(): void {
    this.add.rectangle(CONSOLE_X, 558, 92, 104, 0x142e40, 0);
    this.consoleCore = this.add.rectangle(CONSOLE_X, 540, 62, 42, 0x1c3342)
      .setVisible(false);
    this.add.text(CONSOLE_X, 511, '主配电台', {
      color: '#89acbe',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5);
    this.fuseConsoleArt = this.add.sprite(CONSOLE_X, 550, 'l02-fuse-console', 0)
      .setScale(1.05)
      .setDepth(7);
    this.gravityConsoleArt = this.add.sprite(230, 540, 'l02-gravity-console', 2)
      .setScale(1.05)
      .setDepth(7);
  }

  private createPressureGate(): void {
    this.plate = this.add.rectangle(800, 602, 104, 10, 0xd98536)
      .setVisible(false);
    const weightBody = this.add.rectangle(0, 0, 62, 58, 0x53677a)
      .setStrokeStyle(4, 0x91a5b4);
    const weightMark = this.add.text(0, 0, 'm', {
      color: '#d8e5ea',
      fontFamily: 'monospace',
      fontSize: '22px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.counterweight = this.add.container(800, 564, [weightBody, weightMark]).setVisible(false);
    this.pressurePlateArt = this.add.sprite(800, 597, 'l02-pressure-plate', 0)
      .setScale(1.05)
      .setDepth(7);
    this.counterweightArt = this.add.image(800, 564, 'l02-counterweight')
      .setDepth(7);

    this.gatePanel = this.add.rectangle(0, 0, 44, 274, 0x274e67, 0.96)
      .setStrokeStyle(4, 0x79a6b8);
    const bars: Phaser.GameObjects.Rectangle[] = [];
    for (let y = -112; y <= 112; y += 32) {
      bars.push(this.add.rectangle(0, y, 37, 5, 0x0c2030));
    }
    const warning = this.add.text(0, 0, '隔\n离\n门', {
      align: 'center',
      color: '#f0b765',
      fontFamily: 'monospace',
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.gate = this.add.container(GATE_X, 469, [this.gatePanel, ...bars, warning])
      .setDepth(8)
      .setVisible(false);
    this.gateArt = this.add.sprite(GATE_X, 532, 'l02-isolation-gate', 0)
      .setDepth(9);
    this.add.text(800, 505, '重量感应板', {
      color: '#d29a59',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(0.5);
  }

  private createExit(): void {
    const frame = this.add.rectangle(0, 0, 112, 170, 0x162c3d)
      .setStrokeStyle(6, 0x567184);
    this.exitCore = this.add.rectangle(0, 5, 78, 132, 0x231d2e)
      .setStrokeStyle(3, 0x6d5678);
    const seam = this.add.rectangle(0, 5, 4, 122, 0x0a1019);
    const label = this.add.text(0, -102, 'EXIT', {
      color: '#875c70',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.add.container(EXIT_X, 523, [frame, this.exitCore, seam, label]).setVisible(false);
    this.exitDoorArt = this.add.sprite(EXIT_X, 530, 'l02-exit-door', 0)
      .setDepth(7);
  }

  private createFuse(x: number, y: number, _label: string): Phaser.GameObjects.Sprite {
    if (!this.anims.exists('l02-fuse-hover')) {
      this.anims.create({
        key: 'l02-fuse-hover',
        frames: this.anims.generateFrameNumbers('l02-fuse-pickup', { start: 0, end: 3 }),
        frameRate: 8,
        repeat: -1,
      });
    }
    return this.add.sprite(x, y, 'l02-fuse-pickup', 0)
      .setScale(1.6)
      .setDepth(10)
      .play('l02-fuse-hover');
  }

  private createAstronaut(x: number, y: number): Phaser.GameObjects.Sprite {
    const clips = [
      { key: 'astronaut-actions-idle', start: 0, end: 3, frameRate: 6 },
      { key: 'astronaut-actions-walk', start: 4, end: 11, frameRate: 10 },
      { key: 'astronaut-actions-rise', start: 15, end: 17, frameRate: 9 },
      { key: 'astronaut-actions-float', start: 18, end: 21, frameRate: 7 },
    ] as const;
    clips.forEach((clip) => {
      if (this.anims.exists(clip.key)) return;
      this.anims.create({
        key: clip.key,
        frames: this.anims.generateFrameNumbers('astronaut-actions', {
          start: clip.start,
          end: clip.end,
        }),
        frameRate: clip.frameRate,
        repeat: -1,
      });
    });

    return this.add.sprite(x, y, 'astronaut-actions', 0)
      .setDepth(12)
      .play('astronaut-actions-idle');
  }

  private createHud(): void {
    this.add.rectangle(0, 0, 1_280, 86, 0x050b15, 0.97).setOrigin(0).setDepth(20);
    this.add.text(28, 15, 'L02 · 重力设施', {
      color: '#ffe49a',
      fontFamily: 'monospace',
      fontSize: '25px',
      fontStyle: 'bold',
    }).setDepth(21);
    this.objectiveText = this.add.text(28, 50, '', {
      color: '#cde6f1',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(21);

    this.gravityButtons.earth = this.createGravityButton(665, '1  地球', 'earth');
    this.gravityButtons.mars = this.createGravityButton(810, '2  火星', 'mars');
    this.gravityButtons.moon = this.createGravityButton(955, '3  月球', 'moon');
    addButton(this, 1_198, 42, '返回地图', () => this.scene.start('MenuScene'), 130, 46)
      .setDepth(21);

    this.modeText = this.add.text(28, 102, '', {
      color: '#8fe8ff',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
    }).setDepth(21);
    this.switchText = this.add.text(1_245, 105, '', {
      color: '#e9d798',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(1, 0).setDepth(21);

    this.add.rectangle(0, 672, 1_280, 48, 0x050b15, 0.96).setOrigin(0).setDepth(20);
    this.statusText = this.add.text(24, 683, '', {
      color: '#dcecff',
      fontFamily: 'monospace',
      fontSize: '16px',
    }).setDepth(21);
    this.add.text(1_254, 683, 'A/D 或 ←/→ 移动　SPACE 跳跃　E 安装', {
      color: '#7695a8',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(1, 0).setDepth(21);
  }

  private createGravityButton(x: number, label: string, mode: GravityMode): GravityButtonView {
    const background = this.add.sprite(0, 0, 'ui-primary-button', 0)
      .setDisplaySize(128, 46);
    const text = this.add.text(0, 0, label, {
      color: '#b9d2df',
      fontFamily: 'monospace',
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const root = this.add.container(x, 42, [background, text])
      .setSize(128, 46)
      .setInteractive({ useHandCursor: true })
      .setDepth(21);
    root.on('pointerover', () => background.setFrame(1));
    root.on('pointerout', () => this.syncFacilityViews());
    root.on('pointerdown', () => {
      background.setFrame(2);
      this.selectGravity(mode);
    });
    return { root, background, label: text };
  }

  private bindInput(): void {
    this.cursors = this.input.keyboard?.createCursorKeys();
    this.keyA = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyE = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.input.keyboard?.on('keydown-ONE', () => this.selectGravity('earth'));
    this.input.keyboard?.on('keydown-TWO', () => this.selectGravity('mars'));
    this.input.keyboard?.on('keydown-THREE', () => this.selectGravity('moon'));
  }

  private selectGravity(mode: GravityMode): void {
    if (this.controller.snapshot().completed) return;
    const before = this.controller.snapshot();
    const result = this.controller.selectGravity(mode);
    if (result.status === 'failure') return;
    this.cameras.main.flash(150, 65, 126, 160, false);
    this.syncFacilityViews();

    if (before.gravityMode === mode) {
      this.setStatus(`${MODE_LABEL[mode]} 已经启用。`, '#a9c4d0');
    } else if (mode === 'moon') {
      this.setStatus('低重力启动：同样的起跳速度会获得更高、更久的跳跃。', '#8fe8ff');
    } else if (mode === 'earth') {
      this.setStatus('高重力启动：配重质量没变，但重量 W = mg 增大，压力板被压下。', '#ffd67e');
    } else {
      this.setStatus('火星重力是中间状态：比地球跳得高，但还够不到维护层。', '#e7a07d');
    }
  }

  private resolveGateCollision(previousX: number): void {
    if (this.controller.snapshot().gateOpen) return;
    const leftEdge = GATE_X - 31;
    const rightEdge = GATE_X + 31;

    if (previousX <= leftEdge && this.playerX + PLAYER_HALF_WIDTH > leftEdge) {
      this.playerX = leftEdge - PLAYER_HALF_WIDTH;
      this.setStatus('隔离门锁死了。右边的配重还没有把压力板压到底。', '#ffb18e');
    } else if (previousX >= rightEdge && this.playerX - PLAYER_HALF_WIDTH < rightEdge) {
      this.playerX = rightEdge + PLAYER_HALF_WIDTH;
    }
  }

  private tryCollectFuses(): void {
    const state = this.controller.snapshot();
    if (
      !state.upperFuseCollected
      && Math.abs(this.playerX - UPPER_FUSE.x) < 34
      && Math.abs(this.playerY - UPPER_FUSE.y) < 45
    ) {
      const result = this.controller.collectUpperFuse();
      if (result.status === 'success') {
        this.collectEffect(UPPER_FUSE.x, UPPER_FUSE.y);
        this.setStatus('取得保险丝 A！低重力把“够不到的高度”变成了可走的路线。', '#8fffd0');
        this.syncFacilityViews();
      }
    }

    if (
      !state.lowerFuseCollected
      && Math.abs(this.playerX - LOWER_FUSE.x) < 38
      && Math.abs(this.playerY - LOWER_FUSE.y) < 54
    ) {
      const result = this.controller.collectLowerFuse();
      if (result.status === 'success') {
        this.collectEffect(LOWER_FUSE.x, LOWER_FUSE.y);
        this.setStatus('取得保险丝 B！高重力让同一配重压开了隔离门。', '#8fffd0');
        this.syncFacilityViews();
      }
    }
  }

  private tryInteract(): void {
    if (Math.abs(this.playerX - CONSOLE_X) > 70 || !this.onGround) {
      this.setStatus('这里没有可以安装的设备。把两枚保险丝带回主配电台。', '#a9c4d0');
      return;
    }

    const result = this.controller.installFuses();
    if (result.status === 'failure') {
      if (result.reason === 'both_fuses_required') {
        const count = Number(result.state.upperFuseCollected) + Number(result.state.lowerFuseCollected);
        this.setStatus(`保险丝槽位 ${count}/2：必须找齐两枚保险丝才能恢复出口供电。`, '#ffca80');
      }
      return;
    }

    this.cameras.main.flash(250, 70, 255, 190, false);
    this.setStatus('主电路接通！出口已经亮起——现在亲自走进门才算通关。', '#8fffd0');
    this.syncFacilityViews();
  }

  private tryReachExit(): void {
    if (this.playerX < EXIT_X - 43 || !this.onGround) return;
    const state = this.controller.snapshot();
    if (!state.exitPowered) {
      this.setStatus('出口没有电。找齐两枚保险丝，回到主配电台安装。', '#ffb18e');
      this.playerX = EXIT_X - 44;
      return;
    }

    const result = this.controller.reachExit();
    if (result.status === 'success') {
      this.showCompletion(result.state.stars);
    }
  }

  private syncFacilityViews(): void {
    const state = this.controller.snapshot();
    this.upperFuse?.setVisible(!state.upperFuseCollected);
    this.lowerFuse?.setVisible(!state.lowerFuseCollected);
    this.gatePanel?.setFillStyle(state.gateOpen ? 0x244153 : 0x274e67, state.gateOpen ? 0.22 : 0.96);
    this.gate?.setY(state.gateOpen ? 310 : 469).setAlpha(state.gateOpen ? 0.34 : 1);
    this.plate?.setY(state.pressurePlateDepressed ? 607 : 602);
    this.counterweight?.setY(state.pressurePlateDepressed ? 575 : 564);
    this.pressurePlateArt?.setFrame(state.pressurePlateDepressed ? 4 : 0)
      .setY(state.pressurePlateDepressed ? 602 : 597);
    this.counterweightArt?.setY(state.pressurePlateDepressed ? 575 : 564);
    this.gateArt?.setFrame(state.gateOpen ? 8 : 0).setAlpha(state.gateOpen ? 0.7 : 1);
    const gravityFrame = state.gravityMode === 'earth' ? 0 : state.gravityMode === 'mars' ? 2 : 4;
    this.gravityConsoleArt?.setFrame(gravityFrame);
    if (state.fusesInstalled) {
      if (!this.anims.exists('l02-fuse-console-powered')) {
        this.anims.create({
          key: 'l02-fuse-console-powered',
          frames: this.anims.generateFrameNumbers('l02-fuse-console', { start: 3, end: 6 }),
          frameRate: 8,
          repeat: -1,
        });
      }
      if (this.fuseConsoleArt.anims.currentAnim?.key !== 'l02-fuse-console-powered') {
        this.fuseConsoleArt.play('l02-fuse-console-powered');
      }
    } else {
      this.fuseConsoleArt?.stop().setFrame(0);
    }
    this.exitDoorArt?.setFrame(state.completed ? 8 : state.exitPowered ? 1 : 0);
    this.consoleCore?.setFillStyle(state.exitPowered ? 0x42c7a0 : 0x1c3342);
    this.exitCore?.setFillStyle(state.exitPowered ? 0x2c9b7c : 0x231d2e);
    if (state.exitPowered) {
      this.exitCore?.setStrokeStyle(3, 0x8fffd0);
    }

    (Object.keys(this.gravityButtons) as GravityMode[]).forEach((mode) => {
      const view = this.gravityButtons[mode];
      const active = mode === state.gravityMode;
      view.background.setFrame(active ? 1 : 0);
      view.label.setColor(active ? '#f3feff' : '#b9d2df');
      view.root.setScale(active ? 1.04 : 1);
    });

    this.modeText?.setText(`当前重力：${MODE_LABEL[state.gravityMode]}`);
    this.switchText?.setText(`重力切换 ${state.gravitySwitchCount} 次 · 当前 ${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}`);
    this.objectiveText?.setText(this.objectiveLine());
  }

  private objectiveLine(): string {
    const state = this.controller.snapshot();
    const fuseA = state.upperFuseCollected ? '✓ A' : '□ A';
    const fuseB = state.lowerFuseCollected ? '✓ B' : '□ B';
    const power = state.exitPowered ? '✓ 出口通电' : '□ 安装保险丝';
    const exit = state.completed ? '✓ 已离开设施' : '□ 走到出口';
    return `${fuseA} 高处保险丝　${fuseB} 隔离区保险丝　${power}　${exit}`;
  }

  private jumpObservation(mode: GravityMode): string {
    if (mode === 'earth') return '地球重力：向下加速度最大，这一跳很快被拉回地面。';
    if (mode === 'moon') return '月球重力：向下加速度只有地球约 1/6，这一跳会更高、更久。';
    return '火星重力：同样的起跳速度，比地球高，但仍低于月球。';
  }

  private collectEffect(x: number, y: number): void {
    const ring = this.add.circle(x, y, 18, 0x8fffd0, 0)
      .setStrokeStyle(4, 0x8fffd0)
      .setDepth(15);
    this.tweens.add({
      targets: ring,
      scale: 2.6,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
  }

  private setStatus(message: string, color: string): void {
    this.statusText?.setText(message).setColor(color);
  }

  private showCompletion(stars: 1 | 2 | 3): void {
    if (this.completionShown) return;
    this.completionShown = true;
    new StarManager(new SaveManager(window.localStorage)).awardStars('1-2', stars);
    this.syncFacilityViews();
    addCelebrationBurst(this, 420, 246, 45);

    this.add.rectangle(640, 372, 690, 370, 0x06111f, 0.97)
      .setStrokeStyle(5, 0x80e8c3)
      .setDepth(40);
    this.add.text(640, 235, '设施恢复 · 出口开放', {
      color: '#a2ffda',
      fontFamily: 'monospace',
      fontSize: '31px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(46);
    this.add.text(640, 289, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, {
      color: '#ffe27d',
      fontFamily: 'monospace',
      fontSize: '42px',
    }).setOrigin(0.5).setDepth(46);
    this.add.text(640, 348, '我发现：重力不仅改变跳跃高度，也改变同一物体的重量。', {
      color: '#f2fbff',
      fontFamily: 'monospace',
      fontSize: '20px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(46);
    this.add.text(640, 396, '低重力让我够到高处；高重力让配重压下压力板。\n质量没有改变，改变的是重量 W = mg。', {
      align: 'center',
      color: '#b9d7e4',
      fontFamily: 'monospace',
      fontSize: '17px',
      lineSpacing: 10,
    }).setOrigin(0.5).setDepth(46);
    this.add.text(640, 458, `重力切换 ${this.controller.snapshot().gravitySwitchCount} 次`, {
      color: '#8fa9b5',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(46);
    const nextLevel = getNextMapNodeDefinition('1-2');
    addButton(this, 435, 515, '再来一次', () => this.scene.restart(), 160, 48).setDepth(46);
    addButton(this, 640, 515, '返回地图', () => this.scene.start('MenuScene'), 160, 48).setDepth(46);
    addButton(this, 845, 515, '下一关', () => {
      if (nextLevel?.sceneKey) {
        this.scene.start(nextLevel.sceneKey, { levelId: nextLevel.id });
      } else {
        this.scene.start('MenuScene');
      }
    }, 160, 48).setDepth(46);
  }
}
