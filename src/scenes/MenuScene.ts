import * as Phaser from 'phaser';
import { LevelRouter } from '../map/LevelRouter';
import {
  type LevelId,
  type MapNode,
} from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { playUiConfirm, playUiHover } from '../services/UiSound';
import { addButton } from '../ui/SceneUi';

interface ScreenPosition {
  x: number;
  y: number;
}

const MAP_AREA = {
  left: 210,
  right: 1_060,
  top: 250,
  bottom: 455,
} as const;

const MAP_NODE_REFERENCE_BOUNDS = {
  left: 188,
  right: 1_113,
  top: 392,
  bottom: 747,
} as const;

const NODE_FRAME_INDEX: Record<LevelId, number> = {
  '1-1': 0,
  '1-2': 1,
  '2-1': 2,
  '2-2': 3,
  '2-3': 4,
  '3-1': 5,
  '3-2': 6,
};

export class MenuScene extends Phaser.Scene {
  private router!: LevelRouter;
  private statusText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    this.createLayeredMapBackground();
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x020a17, 0.34)
      .setOrigin(0)
      .setDepth(-5);
    this.createMapAnimations();

    const starManager = new StarManager(new SaveManager(window.localStorage));
    this.router = new LevelRouter(this.scene, starManager);
    const nodes = this.router.getNodes();

    this.createHeader(starManager.getTotalStars());
    this.drawRoute(nodes);
    nodes.forEach((node) => this.createMapNode(node));

    this.add.rectangle(640, 658, 420, 46, 0x031326, 0.82)
      .setStrokeStyle(1, 0x4bb6d5, 0.56);
    this.statusText = this.add.text(640, 658, '选择已解锁的任务节点开始实验', {
      color: '#b8d9ee',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
    }).setOrigin(0.5);

    this.input.keyboard?.once('keydown-ENTER', () => {
      const nextNode = nodes.find((node) => node.unlocked && !node.completed)
        ?? nodes.find((node) => node.unlocked);
      if (nextNode) this.openLevel(nextNode.id);
    });
  }

  private createLayeredMapBackground(): void {
    const addLayer = (
      texture: string,
      depth: number,
      alpha = 1,
    ): Phaser.GameObjects.Image => (
      this.add.image(this.scale.width / 2, this.scale.height / 2, texture)
        .setDisplaySize(this.scale.width, this.scale.height)
        .setAlpha(alpha)
        .setDepth(depth)
    );

    addLayer('map-background-far', -10);
    const mid = addLayer('map-background-mid', -9, 0.9);
    const near = addLayer('map-background-near', -8);
    const fx = addLayer('map-background-fx-mask', -7, 0.72);

    this.tweens.add({
      targets: mid,
      x: mid.x + 8,
      y: mid.y - 3,
      duration: 13_000,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
    this.tweens.add({
      targets: near,
      x: near.x - 4,
      y: near.y + 2,
      duration: 16_000,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
    this.tweens.add({
      targets: fx,
      alpha: 0.28,
      scaleX: 1.015,
      scaleY: 1.015,
      duration: 1_450,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private createMapAnimations(): void {
    if (!this.anims.exists('map-star-light-up')) {
      this.anims.create({
        key: 'map-star-light-up',
        frames: this.anims.generateFrameNumbers('map-star-slot', { start: 0, end: 5 }),
        frameRate: 10,
        repeat: 0,
      });
    }
  }

  private createHeader(totalStars: number): void {
    this.add.rectangle(0, 0, this.scale.width, 92, 0x040d1b, 0.88).setOrigin(0);
    this.add.text(54, 20, '星空探索家', {
      color: '#ffe7a0',
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      fontStyle: 'bold',
    });
    this.add.text(54, 58, '任务航图 · 全部七项探索任务', {
      color: '#8fd7ee',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
    });
    this.add.text(1_015, 45, `总星数  ${totalStars} / 21`, {
      color: '#ffe38b',
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
    }).setOrigin(1, 0.5);
    addButton(this, 1_177, 45, '返回主菜单', () => this.scene.start('MainMenuScene'), 170, 44);
  }

  private drawRoute(nodes: readonly MapNode[]): void {
    const points = nodes.map((node) => {
      const position = this.toScreenPosition(node);
      return new Phaser.Math.Vector2(position.x, position.y);
    });

    for (let segment = 0; segment < points.length - 1; segment += 1) {
      const from = points[segment];
      const to = points[segment + 1];
      const waypoints = segment === 3
        ? [
          from,
          new Phaser.Math.Vector2(1_130, from.y),
          new Phaser.Math.Vector2(1_130, to.y),
          to,
        ]
        : [from, to];
      const alpha = nodes[segment + 1].unlocked ? 0.92 : 0.54;

      for (let leg = 0; leg < waypoints.length - 1; leg += 1) {
        this.drawRouteLeg(waypoints[leg], waypoints[leg + 1], alpha);
      }

      const checkpointPosition = segment === 3
        ? new Phaser.Math.Vector2(1_130, Phaser.Math.Linear(from.y, to.y, 0.5))
        : new Phaser.Math.Vector2(
          Phaser.Math.Linear(from.x, to.x, 0.5),
          Phaser.Math.Linear(from.y, to.y, 0.5),
        );
      const checkpoint = this.add.sprite(
        checkpointPosition.x,
        checkpointPosition.y,
        'map-route-tiles',
        6,
      ).setDepth(-1).setAlpha(alpha);
      this.tweens.add({
        targets: checkpoint,
        alpha: Math.max(0.2, alpha * 0.45),
        scale: 1.12,
        duration: 950,
        delay: segment * 120,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private drawRouteLeg(
    from: Phaser.Math.Vector2,
    to: Phaser.Math.Vector2,
    alpha: number,
  ): void {
    const delta = to.clone().subtract(from);
    const distance = delta.length();
    if (distance < 1) return;

    const angle = delta.angle();
    const padding = Math.min(62, distance * 0.2);
    const usableDistance = Math.max(0, distance - padding * 2);
    const count = Math.max(1, Math.floor(usableDistance / 23));

    for (let step = 0; step <= count; step += 1) {
      const t = count === 0 ? 0.5 : (padding + (usableDistance * step) / count) / distance;
      this.add.sprite(
        Phaser.Math.Linear(from.x, to.x, t),
        Phaser.Math.Linear(from.y, to.y, t),
        'map-route-tiles',
        0,
      ).setRotation(angle).setAlpha(alpha).setDepth(-1);
    }
  }

  private createMapNode(node: MapNode): void {
    const position = this.toScreenPosition(node);
    const glowColor = node.completed ? 0x55dc8a : node.unlocked ? 0x48c7ee : 0x17314b;
    const strokeColor = node.completed ? 0x8af0aa : node.unlocked ? 0xffdc6b : 0x59748b;
    const textColor = node.unlocked ? '#fff0b4' : '#93a8b7';

    const glow = this.add.circle(0, 0, 58, glowColor, node.unlocked ? 0.18 : 0.5)
      .setStrokeStyle(node.unlocked ? 3 : 2, strokeColor, 0.82);
    const completionGlow = node.completed
      ? this.add.image(0, 0, 'map-completion-glow').setAlpha(0.76)
      : null;
    const nodeArt = this.add.sprite(0, 0, 'map-level-nodes', NODE_FRAME_INDEX[node.id]);
    if (!node.unlocked) {
      nodeArt.setTint(0x68859a).setAlpha(0.68);
    }
    const numberTag = this.add.image(0, -68, 'map-number-tag');
    const code = this.add.text(0, -68, node.id, {
      color: node.unlocked ? '#162336' : '#9db4c3',
      fontFamily: 'Arial, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    const title = this.add.text(0, 60, node.title, {
      color: textColor,
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 180 },
    }).setOrigin(0.5, 0);
    const starSprites = Array.from({ length: node.maxStars }, (_, index) => {
      const filled = index < node.stars;
      const star = this.add.sprite((index - 1) * 30, 0, 'map-star-slot', filled ? 5 : 0);
      if (filled) {
        this.time.delayedCall(240 + index * 130, () => {
          if (star.active) star.play('map-star-light-up');
        });
      }
      return star;
    });
    const stars = this.add.container(0, 88, starSprites);

    const children: Phaser.GameObjects.GameObject[] = [glow];
    if (completionGlow) children.push(completionGlow);
    children.push(nodeArt);
    if (node.completed) {
      children.push(
        this.add.image(44, -40, 'map-completion-stamp').setScale(0.3),
      );
    }
    children.push(numberTag, code, title, stars);

    if (!node.unlocked) {
      children.push(this.add.sprite(0, 2, 'map-lock', 0));
    }

    const container = this.add.container(position.x, position.y, children)
      .setSize(190, 180)
      .setInteractive({ useHandCursor: true });

    this.tweens.add({
      targets: container,
      y: position.y - (node.unlocked ? 6 : 3),
      duration: 1_700 + position.x,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });

    if (node.unlocked) {
      this.tweens.add({
        targets: glow,
        scale: 1.13,
        alpha: node.completed ? 0.33 : 0.27,
        duration: 1_050,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      });
    }

    container.on('pointerover', () => {
      playUiHover(this);
      this.tweens.add({
        targets: container,
        scale: node.unlocked ? 1.06 : 1.02,
        duration: 130,
        ease: 'Sine.Out',
      });
    });
    container.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1, duration: 130, ease: 'Sine.Out' });
    });
    container.on('pointerdown', () => {
      playUiConfirm(this);
      this.openLevel(node.id);
    });
  }

  private openLevel(levelId: LevelId): void {
    if (this.router.openLevel(levelId)) return;

    const node = this.router.getNodes().find((candidate) => candidate.id === levelId);
    const prerequisite = node?.prerequisites[node.prerequisites.length - 1];
    this.statusText
      .setText(prerequisite ? `先完成 ${prerequisite}，才能解锁 ${levelId}` : '这个任务暂时无法进入')
      .setColor('#ffb391');
    this.tweens.add({
      targets: this.statusText,
      alpha: 0.35,
      duration: 180,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: 1,
    });
  }

  private toScreenPosition(node: MapNode): ScreenPosition {
    const normalizedX = (
      node.position.x - MAP_NODE_REFERENCE_BOUNDS.left
    ) / (
      MAP_NODE_REFERENCE_BOUNDS.right - MAP_NODE_REFERENCE_BOUNDS.left
    );
    const normalizedY = (
      node.position.y - MAP_NODE_REFERENCE_BOUNDS.top
    ) / (
      MAP_NODE_REFERENCE_BOUNDS.bottom - MAP_NODE_REFERENCE_BOUNDS.top
    );
    return {
      x: Phaser.Math.Linear(MAP_AREA.left, MAP_AREA.right, normalizedX),
      y: normalizedY < 0.5 ? MAP_AREA.top : MAP_AREA.bottom,
    };
  }
}
